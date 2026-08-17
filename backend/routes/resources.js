const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const authenticate = require("../middleware/auth");

// Lazy-load io to avoid circular-require at startup (same pattern as queue.js)
function getIo() {
  return require("../server").io;
}

const ok = (res, data, message = "Success", status = 200) =>
  res
    .status(status)
    .json({
      success: true,
      data,
      message,
      timestamp: new Date().toISOString(),
    });

const fail = (res, error, code = "ERROR", status = 400) =>
  res
    .status(status)
    .json({ success: false, error, code, timestamp: new Date().toISOString() });

// ─────────────────────────────────────────────
// API 28 – Get Available Resources (BEFORE /:id routes)
// GET /api/resources/available
// ─────────────────────────────────────────────
router.get("/available", authenticate, async (req, res) => {
  try {
    const { type, zone_id } = req.query;
    let query = `SELECT r.*, z.name AS zone_name FROM resources r LEFT JOIN zones z ON z.id = r.zone_id WHERE r.status = 'available'`;
    const params = [];
    if (type) {
      params.push(type);
      query += ` AND r.type = $${params.length}`;
    }
    if (zone_id) {
      params.push(zone_id);
      query += ` AND r.zone_id = $${params.length}`;
    }
    query += " ORDER BY r.zone_id, r.name";

    const result = await pool.query(query, params);
    ok(res, result.rows, "Available resources retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 29 – Assign Resource to Visit (BEFORE /:id routes)
// POST /api/resources/assign
// ─────────────────────────────────────────────
router.post("/assign", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    const { visit_id, resource_id } = req.body;
    if (!visit_id || !resource_id)
      return fail(res, "visit_id and resource_id are required.", "VALIDATION_ERROR");

    await client.query("BEGIN");

    // 1. Close any existing active assignments for this visit and free their resources
    //    (prevents duplicates when the nurse clicks assign twice)
    const prevRows = await client.query(
      `UPDATE resource_assignments SET end_time = NOW()
       WHERE visit_id = $1 AND end_time IS NULL
       RETURNING resource_id`,
      [visit_id],
    );
    const prevIds = prevRows.rows.map((r) => r.resource_id).filter((id) => id !== parseInt(resource_id));
    if (prevIds.length > 0) {
      await client.query(
        `UPDATE resources SET status = 'available' WHERE id = ANY($1::int[])`,
        [prevIds],
      );
    }

    // 2. Create new assignment row
    const result = await client.query(
      `INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
       VALUES ($1, $2, $3, NOW())
       RETURNING *`,
      [visit_id, resource_id, req.user.id],
    );

    // 3. Mark new resource as occupied
    await client.query(
      "UPDATE resources SET status = 'occupied' WHERE id = $1",
      [resource_id],
    );

    // 4. Move the visit to in_treatment
    await client.query(
      `UPDATE emergency_visits
       SET status = 'in_treatment', zone_id = COALESCE(zone_id,
         (SELECT zone_id FROM resources WHERE id = $1))
       WHERE id = $2`,
      [resource_id, visit_id],
    );

    // 5. Mark the queue row as called (if it hasn't been already)
    await client.query(
      `UPDATE queue SET called_at = NOW()
       WHERE visit_id = $1 AND called_at IS NULL`,
      [visit_id],
    );

    await client.query("COMMIT");

    // 5. Broadcast to all connected dashboards
    getIo()?.emit("queue:updated", {
      action:      "resource_assigned",
      visit_id,
      resource_id,
    });
    getIo()?.emit("visit:status_changed", {
      visit_id,
      status: "in_treatment",
    });

    ok(res, result.rows[0], "Resource assigned and visit moved to in_treatment.", 201);
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 32 – Create Resource (POST /)
// POST /api/resources
// ─────────────────────────────────────────────
router.post("/", authenticate, async (req, res) => {
  try {
    const {
      name,
      type,
      zone_id,
      status,
      capacity,
      parent_resource_id,
      equipment,
      position_x,
      position_y,
      width,
      height,
    } = req.body;

    if (!name || !type)
      return fail(res, "name and type are required.", "VALIDATION_ERROR");

    const result = await pool.query(
      `INSERT INTO resources (
        name, type, zone_id, status, capacity, parent_resource_id, equipment,
        position_x, position_y, width, height
      )
       VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, 0), COALESCE($9, 0), COALESCE($10, 120), COALESCE($11, 80))
       RETURNING *`,
      [
        name,
        type,
        zone_id || null,
        status || "available",
        capacity || 1,
        parent_resource_id || null,
        equipment || null,
        position_x,
        position_y,
        width,
        height,
      ],
    );
    ok(res, result.rows[0], "Resource created.", 201);
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 27 – List All Resources
// GET /api/resources
// ─────────────────────────────────────────────
router.get("/", authenticate, async (req, res) => {
  try {
    const { type, zone, status } = req.query;
    let query = `SELECT r.*, z.name AS zone_name FROM resources r LEFT JOIN zones z ON z.id = r.zone_id WHERE 1=1`;
    const params = [];
    if (type) {
      params.push(type);
      query += ` AND r.type = $${params.length}`;
    }
    if (zone) {
      params.push(`%${zone}%`);
      query += ` AND z.name ILIKE $${params.length}`;
    }
    if (status) {
      params.push(status);
      query += ` AND r.status = $${params.length}`;
    }
    query += " ORDER BY r.zone_id, r.name";

    const result = await pool.query(query, params);
    ok(res, result.rows, "Resources retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// Floor plan data (2D map)
// GET /api/resources/floorplan
// ─────────────────────────────────────────────
router.get("/floorplan", authenticate, async (_req, res) => {
  try {
    // 1. Get all parent-level resources with floor plan data + occupancy
    const parentSpaces = await pool.query(
      `SELECT
         r.id, r.name, r.type, r.status, r.zone_id,
         r.parent_resource_id, r.capacity, r.position_x, r.position_y,
         r.width, r.height, r.equipment,
         z.name AS zone_name,
         (SELECT COUNT(*) FROM resources c WHERE c.parent_resource_id = r.id) AS total_beds,
         (SELECT COUNT(*) FROM resources c WHERE c.parent_resource_id = r.id AND c.status = 'occupied') AS occupied_beds,
         COALESCE(
           json_agg(
             json_build_object(
               'id', u.id,
               'first_name', u.first_name,
               'last_name', u.last_name,
               'role', rda.role,
               'assigned_at', rda.assigned_at
             )
             ORDER BY
               CASE rda.role
                 WHEN 'main_doctor' THEN 1
                 WHEN 'doctor' THEN 2
                 WHEN 'nurse' THEN 3
                 ELSE 4
               END
           ) FILTER (WHERE rda.id IS NOT NULL AND rda.unassigned_at IS NULL),
           '[]'::json
         ) AS staff,
         COALESCE(
           json_agg(
             json_build_object(
               'id', ra.id,
               'visit_id', ra.visit_id,
               'patient_name', p.first_name || ' ' || p.last_name,
               'patient_id', p.id,
               'chief_complaint', ev.chief_complaint,
               'start_time', ra.start_time,
               'priority', COALESCE(at.priority, nt.priority, 'P3')
             )
             ORDER BY ra.start_time DESC
           ) FILTER (WHERE ra.id IS NOT NULL AND ra.end_time IS NULL),
           '[]'::json
         ) AS current_patients
       FROM resources r
       LEFT JOIN zones z ON z.id = r.zone_id
       LEFT JOIN room_doctor_assignments rda ON rda.resource_id = r.id AND rda.unassigned_at IS NULL
       LEFT JOIN users u ON u.id = rda.doctor_id
       LEFT JOIN resource_assignments ra ON ra.resource_id = r.id AND ra.end_time IS NULL
       LEFT JOIN emergency_visits ev ON ev.id = ra.visit_id
       LEFT JOIN patients p ON p.id = ev.patient_id
       LEFT JOIN ai_triage at ON at.visit_id = ev.id
       LEFT JOIN nurse_triage nt ON nt.visit_id = ev.id
       WHERE r.parent_resource_id IS NULL
         AND lower(coalesce(r.type, '')) NOT IN ('bed', 'lit')
       GROUP BY r.id, z.name
       ORDER BY r.position_y, r.position_x`,
    );

    // 2. Get all beds with their status + current patient info
    const beds = await pool.query(
      `SELECT
         r.id, r.name, r.type, r.status, r.zone_id,
         r.parent_resource_id, r.position_x, r.position_y, r.width, r.height,
         z.name AS zone_name,
          CASE WHEN p.id IS NOT NULL THEN
            json_build_object(
              'id', p.id,
              'first_name', p.first_name,
              'last_name', p.last_name,
              'chief_complaint', ev.chief_complaint
            )
          ELSE NULL END AS patient
       FROM resources r
       LEFT JOIN zones z ON z.id = r.zone_id
       LEFT JOIN resource_assignments ra ON ra.resource_id = r.id AND ra.end_time IS NULL
       LEFT JOIN emergency_visits ev ON ev.id = ra.visit_id
       LEFT JOIN patients p ON p.id = ev.patient_id
       WHERE lower(coalesce(r.type, '')) IN ('bed', 'lit')
         AND r.parent_resource_id IS NOT NULL
       ORDER BY r.parent_resource_id, r.name`,
    );

    // 3. Get corridor connections
    const corridors = await pool.query(
      `SELECT cc.*, fr.name AS from_name, tr.name AS to_name
       FROM corridor_connections cc
       JOIN resources fr ON fr.id = cc.from_resource_id
       JOIN resources tr ON tr.id = cc.to_resource_id
       ORDER BY cc.id`,
    );

    // 4. Group beds by parent
    const bedsByParent = {};
    for (const b of beds.rows) {
      const key = b.parent_resource_id;
      if (!bedsByParent[key]) bedsByParent[key] = [];
      bedsByParent[key].push(b);
    }

    // 5. Structure response
    const rooms = parentSpaces.rows.map((space) => {
      const staffList = space.staff || [];
      const byRole = { main_doctor: [], doctor: [], nurse: [] };
      for (const s of staffList) {
        const role = s.role || 'doctor';
        if (byRole[role]) byRole[role].push(s);
        else byRole.doctor.push(s);
      }
      return {
        ...space,
        equipment_list: space.equipment ? space.equipment.split(',').map(e => e.trim()).filter(Boolean) : [],
        staff: staffList,
        main_doctor: byRole.main_doctor,
        doctors: byRole.doctor,
        nurses: byRole.nurse,
        beds: bedsByParent[space.id] || [],
      };
    });

    ok(res, { rooms, corridors: corridors.rows }, "Floor plan data retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// Rooms / spaces + assigned staff (hierarchical)
// GET /api/resources/rooms-with-doctors
// ─────────────────────────────────────────────
router.get("/rooms-with-doctors", authenticate, async (_req, res) => {
  try {
    // 1. Get all parent-level resources (rooms + emergency spaces)
    const parentSpaces = await pool.query(
      `SELECT
         r.id,
         r.name,
         r.type,
         r.status,
         r.zone_id,
         r.parent_resource_id,
         z.name AS zone_name,
         COALESCE(
           json_agg(
             json_build_object(
               'id', u.id,
               'first_name', u.first_name,
               'last_name', u.last_name,
               'role', rda.role,
               'assigned_at', rda.assigned_at
             )
             ORDER BY
               CASE rda.role
                 WHEN 'main_doctor' THEN 1
                 WHEN 'doctor' THEN 2
                 WHEN 'nurse' THEN 3
                 ELSE 4
               END
           ) FILTER (WHERE rda.id IS NOT NULL AND rda.unassigned_at IS NULL),
           '[]'::json
         ) AS staff
       FROM resources r
       LEFT JOIN zones z ON z.id = r.zone_id
       LEFT JOIN room_doctor_assignments rda ON rda.resource_id = r.id
       LEFT JOIN users u ON u.id = rda.doctor_id
       WHERE lower(coalesce(r.type, '')) IN ('room', 'salle', 'box', 'emergency_space', 'dechoc', 'déchocage', 'dechocage')
         AND r.parent_resource_id IS NULL
       GROUP BY r.id, z.name
       ORDER BY r.zone_id, r.name`,
    );

    // 2. Get all beds (children) grouped by parent_resource_id
    const beds = await pool.query(
      `SELECT
         r.id,
         r.name,
         r.type,
         r.status,
         r.zone_id,
         r.parent_resource_id,
         z.name AS zone_name
       FROM resources r
       LEFT JOIN zones z ON z.id = r.zone_id
       WHERE lower(coalesce(r.type, '')) IN ('bed', 'lit')
         AND r.parent_resource_id IS NOT NULL
       ORDER BY r.parent_resource_id, r.name`,
    );

    // 3. Group beds by parent_resource_id
    const bedsByParent = {};
    for (const b of beds.rows) {
      const key = b.parent_resource_id;
      if (!bedsByParent[key]) bedsByParent[key] = [];
      bedsByParent[key].push({ id: b.id, name: b.name, type: b.type, status: b.status, zone_name: b.zone_name });
    }

    // 4. Attach beds to their parent and structure staff by role
    const result = parentSpaces.rows.map((space) => {
      const staffList = space.staff || [];
      const byRole = { main_doctor: [], doctor: [], nurse: [] };
      for (const s of staffList) {
        const role = s.role || 'doctor';
        if (byRole[role]) byRole[role].push(s);
        else byRole.doctor.push(s);
      }
      return {
        ...space,
        staff: staffList,
        main_doctor: byRole.main_doctor,
        doctors: byRole.doctor,
        nurses: byRole.nurse,
        beds: bedsByParent[space.id] || [],
        // backward-compat
        assigned_doctors: staffList,
        assigned_doctors_count: staffList.length,
      };
    });

    ok(res, result, "Rooms with doctors retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// List active doctors for assignment
// GET /api/resources/doctors
// ─────────────────────────────────────────────
router.get("/doctors", authenticate, async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles ro ON ro.id = ur.role_id
       WHERE lower(ro.name) = 'doctor' AND coalesce(u.is_active, true) = true
       ORDER BY u.first_name, u.last_name`,
    );

    ok(res, result.rows, "Doctors retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// Assign staff to room/space
// POST /api/resources/rooms/:id/doctors
// body: { doctor_id, role?, notes? }
// role: 'main_doctor' | 'doctor' | 'nurse'  (default: 'doctor')
// ─────────────────────────────────────────────
router.post("/rooms/:id/doctors", authenticate, async (req, res) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const staffId = parseInt(req.body.doctor_id, 10);
    const role = req.body.role || 'doctor';
    const notes = req.body.notes || null;

    if (!roomId || !staffId) {
      return fail(
        res,
        "room id and doctor_id are required.",
        "VALIDATION_ERROR",
      );
    }

    if (!['main_doctor', 'doctor', 'nurse'].includes(role)) {
      return fail(res, "role must be main_doctor, doctor, or nurse.", "VALIDATION_ERROR");
    }

    const existing = await pool.query(
      `SELECT id, role
       FROM room_doctor_assignments
       WHERE resource_id = $1 AND doctor_id = $2 AND unassigned_at IS NULL
       LIMIT 1`,
      [roomId, staffId],
    );

    if (existing.rows.length > 0) {
      // Role change? Update the role.
      if (existing.rows[0].role !== role) {
        await pool.query(
          `UPDATE room_doctor_assignments SET role = $1 WHERE id = $2`,
          [role, existing.rows[0].id],
        );
        return ok(res, { id: existing.rows[0].id, role }, "Staff role updated.");
      }
      return ok(
        res,
        { id: existing.rows[0].id, role },
        "Staff already assigned to this room.",
      );
    }

    const result = await pool.query(
      `INSERT INTO room_doctor_assignments(resource_id, doctor_id, assigned_by, assigned_at, role, notes)
       VALUES ($1, $2, $3, NOW(), $4, $5)
       RETURNING *`,
      [roomId, staffId, req.user.id, role, notes],
    );

    ok(res, result.rows[0], "Staff assigned to room.", 201);
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// Unassign doctor from room (active assignment only)
// DELETE /api/resources/rooms/:id/doctors/:doctorId
// ─────────────────────────────────────────────
router.delete(
  "/rooms/:id/doctors/:doctorId",
  authenticate,
  async (req, res) => {
    try {
      const roomId = parseInt(req.params.id, 10);
      const doctorId = parseInt(req.params.doctorId, 10);

      if (!roomId || !doctorId) {
        return fail(
          res,
          "room id and doctor id are required.",
          "VALIDATION_ERROR",
        );
      }

      const result = await pool.query(
        `UPDATE room_doctor_assignments
       SET unassigned_at = NOW()
       WHERE resource_id = $1 AND doctor_id = $2 AND unassigned_at IS NULL
       RETURNING *`,
        [roomId, doctorId],
      );

      if (result.rows.length === 0) {
        return fail(
          res,
          "Active room-doctor assignment not found.",
          "NOT_FOUND",
          404,
        );
      }

      ok(res, result.rows[0], "Doctor unassigned from room.");
    } catch (error) {
      fail(res, error.message, "SERVER_ERROR", 500);
    }
  },
);

// ─────────────────────────────────────────────
// API 67 – Get Resource History
// GET /api/resources/:id/history
// ─────────────────────────────────────────────
router.get("/:id/history", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT ra.*, ev.unique_code, p.first_name, p.last_name,
              u.first_name || ' ' || u.last_name AS assigned_by_name
       FROM resource_assignments ra
       JOIN emergency_visits ev ON ev.id = ra.visit_id
       JOIN patients p ON p.id = ev.patient_id
       LEFT JOIN users u ON u.id = ra.assigned_by
       WHERE ra.resource_id = $1
       ORDER BY ra.start_time DESC`,
      [id],
    );
    ok(res, result.rows, "Resource history retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 30 – Update Resource Status
// PUT /api/resources/:id/status
// ─────────────────────────────────────────────
router.put("/:id/status", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!status) return fail(res, "status is required.", "VALIDATION_ERROR");

    const result = await pool.query(
      "UPDATE resources SET status = $1 WHERE id = $2 RETURNING *",
      [status, id],
    );
    if (result.rows.length === 0)
      return fail(res, "Resource not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Resource status updated.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 31 – Release Resource
// POST /api/resources/:id/release
// ─────────────────────────────────────────────
router.post("/:id/release", authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // End active assignment and capture the visit_id for broadcasting
    const assignRow = await pool.query(
      `UPDATE resource_assignments SET end_time = NOW()
       WHERE resource_id = $1 AND end_time IS NULL
       RETURNING visit_id`,
      [id],
    );

    // Mark resource as available
    const result = await pool.query(
      "UPDATE resources SET status = 'available' WHERE id = $1 RETURNING *",
      [id],
    );
    if (result.rows.length === 0)
      return fail(res, "Resource not found.", "NOT_FOUND", 404);

    // Broadcast so all dashboards refresh their resource/queue views
    const visit_id = assignRow.rows[0]?.visit_id ?? null;
    getIo()?.emit("queue:updated", {
      action:      "resource_released",
      resource_id: parseInt(id),
      visit_id,
    });
    if (visit_id) {
      getIo()?.emit("visit:status_changed", { visit_id, status: "resource_released" });
    }

    ok(res, result.rows[0], "Resource released.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 33 – Update Resource (name, type, zone, parent, capacity)
// PUT /api/resources/:id
// ─────────────────────────────────────────────
router.put("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      type,
      zone_id,
      status,
      parent_resource_id,
      capacity,
      equipment,
      position_x,
      position_y,
      width,
      height,
    } = req.body;

    const fields = [];
    const params = [];
    let idx = 0;

    if (name !== undefined) { idx++; fields.push(`name = $${idx}`); params.push(name); }
    if (type !== undefined) { idx++; fields.push(`type = $${idx}`); params.push(type); }
    if (zone_id !== undefined) { idx++; fields.push(`zone_id = $${idx}`); params.push(zone_id || null); }
    if (status !== undefined) { idx++; fields.push(`status = $${idx}`); params.push(status); }
    if (parent_resource_id !== undefined) { idx++; fields.push(`parent_resource_id = $${idx}`); params.push(parent_resource_id || null); }
    if (capacity !== undefined) { idx++; fields.push(`capacity = $${idx}`); params.push(capacity); }
    if (equipment !== undefined) { idx++; fields.push(`equipment = $${idx}`); params.push(equipment || null); }
    if (position_x !== undefined) { idx++; fields.push(`position_x = $${idx}`); params.push(position_x); }
    if (position_y !== undefined) { idx++; fields.push(`position_y = $${idx}`); params.push(position_y); }
    if (width !== undefined) { idx++; fields.push(`width = $${idx}`); params.push(width); }
    if (height !== undefined) { idx++; fields.push(`height = $${idx}`); params.push(height); }

    if (fields.length === 0) return fail(res, "No fields to update.", "VALIDATION_ERROR");

    params.push(id);
    const result = await pool.query(
      `UPDATE resources SET ${fields.join(', ')} WHERE id = $${idx + 1} RETURNING *`,
      params,
    );
    if (result.rows.length === 0) return fail(res, "Resource not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Resource updated.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 34 – Delete Resource
// DELETE /api/resources/:id
// ─────────────────────────────────────────────
router.delete("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query("DELETE FROM resources WHERE id = $1 RETURNING *", [id]);
    if (result.rows.length === 0) return fail(res, "Resource not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Resource deleted.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
