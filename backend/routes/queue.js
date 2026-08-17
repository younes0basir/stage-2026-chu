const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const authenticate = require("../middleware/auth");

// Lazy-load io to avoid circular-require issues at startup
function getIo() {
  return require("../server").io;
}

const ok = (res, data, message = "Success", status = 200) =>
  res.status(status).json({
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  });

const fail = (res, error, code = "ERROR", status = 400) =>
  res
    .status(status)
    .json({ success: false, error, code, timestamp: new Date().toISOString() });

async function autoRouteVisitToDoctor(
  client,
  { visitId, actorUserId, preferredZoneId = null, preferredResourceId = null },
) {
  const existingConsultation = await client.query(
    `SELECT c.id AS consultation_id,
            c.doctor_id,
            u.first_name AS doctor_first_name,
            u.last_name AS doctor_last_name,
            r.id AS resource_id,
            r.name AS resource_name,
            z.name AS zone_name
     FROM consultations c
     LEFT JOIN users u ON u.id = c.doctor_id
     LEFT JOIN resource_assignments ra ON ra.id = c.resource_assignment_id
     LEFT JOIN resources r ON r.id = ra.resource_id
     LEFT JOIN zones z ON z.id = r.zone_id
     WHERE c.visit_id = $1 AND c.ended_at IS NULL
     ORDER BY c.started_at DESC
     LIMIT 1`,
    [visitId],
  );

  if (existingConsultation.rows.length > 0) {
    const row = existingConsultation.rows[0];
    return {
      auto_routed: true,
      reused_consultation: true,
      visit_status: "in_treatment",
      consultation_id: row.consultation_id,
      doctor_id: row.doctor_id,
      doctor_name:
        `${row.doctor_first_name || ""} ${row.doctor_last_name || ""}`.trim(),
      resource_id: row.resource_id,
      resource_name: row.resource_name,
      zone_name: row.zone_name,
    };
  }

  let zoneId = preferredZoneId;
  if (!zoneId) {
    const visitZone = await client.query(
      `SELECT COALESCE(ev.zone_id, ai.zone_id) AS zone_id
       FROM emergency_visits ev
       LEFT JOIN LATERAL (
         SELECT zone_id
         FROM ai_triage
         WHERE visit_id = ev.id
         ORDER BY created_at DESC
         LIMIT 1
       ) ai ON TRUE
       WHERE ev.id = $1
       LIMIT 1`,
      [visitId],
    );
    zoneId = visitZone.rows[0]?.zone_id || null;
  }

  let candidate = null;

  try {
    if (preferredResourceId) {
      const pinned = await client.query(
        `SELECT r.id AS resource_id,
                r.name AS resource_name,
                r.zone_id,
                z.name AS zone_name,
                u.id AS doctor_id,
                u.first_name AS doctor_first_name,
                u.last_name AS doctor_last_name,
                (
                  SELECT COUNT(*)::int
                  FROM consultations c
                  WHERE c.doctor_id = u.id
                    AND c.ended_at IS NULL
                ) AS doctor_active_consultations
         FROM resources r
         LEFT JOIN zones z ON z.id = r.zone_id
         JOIN room_doctor_assignments rda
           ON rda.resource_id = r.id
          AND rda.unassigned_at IS NULL
         JOIN users u
           ON u.id = rda.doctor_id
          AND COALESCE(u.is_active, TRUE) = TRUE
          AND COALESCE(u.is_available, TRUE) = TRUE
         WHERE r.id = $1
           AND r.status = 'available'
         ORDER BY doctor_active_consultations ASC, u.id ASC
         LIMIT 1`,
        [preferredResourceId],
      );
      candidate = pinned.rows[0] || null;
    }

    if (!candidate) {
      const byZone = await client.query(
        `SELECT r.id AS resource_id,
                r.name AS resource_name,
                r.zone_id,
                z.name AS zone_name,
                u.id AS doctor_id,
                u.first_name AS doctor_first_name,
                u.last_name AS doctor_last_name,
                (
                  SELECT COUNT(*)::int
                  FROM consultations c
                  WHERE c.doctor_id = u.id
                    AND c.ended_at IS NULL
                ) AS doctor_active_consultations
         FROM resources r
         LEFT JOIN zones z ON z.id = r.zone_id
         JOIN room_doctor_assignments rda
           ON rda.resource_id = r.id
          AND rda.unassigned_at IS NULL
         JOIN users u
           ON u.id = rda.doctor_id
          AND COALESCE(u.is_active, TRUE) = TRUE
          AND COALESCE(u.is_available, TRUE) = TRUE
         WHERE r.status = 'available'
           AND lower(COALESCE(r.type, '')) IN ('room', 'salle', 'box', 'emergency_space', 'dechoc', 'déchocage', 'dechocage')
           AND ($1::int IS NULL OR r.zone_id = $1)
         ORDER BY doctor_active_consultations ASC, r.id ASC, u.id ASC
         LIMIT 1`,
        [zoneId],
      );
      candidate = byZone.rows[0] || null;
    }
  } catch (e) {
    // room_doctor_assignments table may not exist in some environments
    if (e.code === "42P01") {
      candidate = null;
    } else {
      throw e;
    }
  }

  if (!candidate) {
    return {
      auto_routed: false,
      visit_status: "in_treatment",
      reason: "Aucune salle disponible avec médecin assigné.",
    };
  }

  const assignment = await client.query(
    `INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
     VALUES ($1, $2, $3, NOW())
     RETURNING id`,
    [visitId, candidate.resource_id, actorUserId],
  );

  await client.query(`UPDATE resources SET status = 'occupied' WHERE id = $1`, [
    candidate.resource_id,
  ]);

  const consultation = await client.query(
    `INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, started_at, notes)
     VALUES ($1, $2, $3, NOW(), $4)
     RETURNING id`,
    [
      visitId,
      candidate.doctor_id,
      assignment.rows[0].id,
      "Auto-routing depuis accueil",
    ],
  );

  await client.query(
    `UPDATE emergency_visits
     SET status = 'in_treatment',
         zone_id = COALESCE(zone_id, $1)
     WHERE id = $2`,
    [candidate.zone_id, visitId],
  );

  return {
    auto_routed: true,
    reused_consultation: false,
    visit_status: "in_treatment",
    consultation_id: consultation.rows[0].id,
    doctor_id: candidate.doctor_id,
    doctor_name:
      `${candidate.doctor_first_name || ""} ${candidate.doctor_last_name || ""}`.trim(),
    resource_id: candidate.resource_id,
    resource_name: candidate.resource_name,
    zone_name: candidate.zone_name,
  };
}

// ─────────────────────────────────────────────
// API 68 – Auto-Assign Queue (BEFORE /:visitId routes)
// POST /api/queue/auto-assign
// ─────────────────────────────────────────────
router.post("/auto-assign", authenticate, async (req, res) => {
  try {
    const { zone_id } = req.body;

    // Find available resources in zone
    const resources = await pool.query(
      `SELECT * FROM resources WHERE status = 'available' AND zone_id = $1 LIMIT 10`,
      [zone_id],
    );

    // Find top-priority patients in queue for this zone
    const queueResult = await pool.query(
      `SELECT q.*, ev.zone_id AS visit_zone_id
       FROM queue q
       JOIN emergency_visits ev ON ev.id = q.visit_id
       WHERE ev.zone_id = $1 AND q.called_at IS NULL
       ORDER BY q.priority ASC, q.queue_position ASC
       LIMIT $2`,
      [zone_id, resources.rows.length],
    );

    const assignments = [];
    for (
      let i = 0;
      i < Math.min(resources.rows.length, queueResult.rows.length);
      i++
    ) {
      const resource = resources.rows[i];
      const queueEntry = queueResult.rows[i];

      // Assign resource
      await pool.query(
        `INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
         VALUES ($1, $2, $3, NOW())`,
        [queueEntry.visit_id, resource.id, req.user.id],
      );

      // Update resource status
      await pool.query(
        "UPDATE resources SET status = 'occupied' WHERE id = $1",
        [resource.id],
      );

      // Mark as called
      await pool.query("UPDATE queue SET called_at = NOW() WHERE id = $1", [
        queueEntry.id,
      ]);

      assignments.push({
        visit_id: queueEntry.visit_id,
        resource_id: resource.id,
      });
    }

    // Broadcast real-time update
    getIo()?.emit("queue:updated", {
      action: "auto_assigned",
      zone_id,
      count: assignments.length,
    });

    ok(
      res,
      { assigned: assignments.length, assignments },
      "Auto-assignment completed.",
    );
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 24 – Call Next Patient (BEFORE /:visitId routes)
// POST /api/queue/call
// ─────────────────────────────────────────────
router.post("/call", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    const { zone_id, resource_id } = req.body;
    if (!zone_id) return fail(res, "zone_id is required.", "VALIDATION_ERROR");

    await client.query("BEGIN");

    // Get next patient in queue for zone
    const queueResult = await client.query(
      `SELECT q.*
       FROM queue q
       JOIN emergency_visits ev ON ev.id = q.visit_id
       WHERE ev.zone_id = $1 AND q.called_at IS NULL
       ORDER BY q.priority ASC, q.queue_position ASC
       LIMIT 1`,
      [zone_id],
    );

    if (queueResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "No patients waiting in this zone.", "QUEUE_EMPTY", 404);
    }

    const queueEntry = queueResult.rows[0];

    const routing = await autoRouteVisitToDoctor(client, {
      visitId: queueEntry.visit_id,
      actorUserId: req.user.id,
      preferredZoneId: zone_id,
      preferredResourceId: resource_id || null,
    });

    await client.query("UPDATE queue SET called_at = NOW() WHERE id = $1", [
      queueEntry.id,
    ]);

    if (!routing.auto_routed) {
      // Don't change status if not auto-routed - keep as 'triaged' so nurse can see it
      // Only change status if it was 'waiting'
      await client.query(
        "UPDATE emergency_visits SET status = CASE WHEN status = 'waiting' THEN 'triaged' ELSE status END WHERE id = $1",
        [queueEntry.visit_id],
      );
    }

    const visitResult = await client.query(
      `SELECT ev.*, p.first_name, p.last_name FROM emergency_visits ev
       JOIN patients p ON p.id = ev.patient_id WHERE ev.id = $1`,
      [queueEntry.visit_id],
    );

    await client.query("COMMIT");

    // Broadcast real-time update
    getIo()?.emit("queue:updated", {
      action: "called",
      visit_id: queueEntry.visit_id,
      auto_routed: routing.auto_routed,
    });
    getIo()?.emit("visit:status_changed", {
      visit_id: queueEntry.visit_id,
      status: routing.visit_status || "in_treatment",
    });

    ok(
      res,
      { ...visitResult.rows[0], routing },
      routing.auto_routed
        ? "Patient called and auto-routed to doctor."
        : "Patient called from queue.",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 24B – Call Specific Patient directly
// POST /api/queue/call-specific
// ─────────────────────────────────────────────
router.post("/call-specific", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    const { visit_id } = req.body;
    if (!visit_id)
      return fail(res, "visit_id is required.", "VALIDATION_ERROR");

    await client.query("BEGIN");

    const visitExists = await client.query(
      `SELECT id FROM emergency_visits WHERE id = $1 LIMIT 1`,
      [visit_id],
    );
    if (visitExists.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "Visit not found.", "NOT_FOUND", 404);
    }

    const routing = await autoRouteVisitToDoctor(client, {
      visitId: visit_id,
      actorUserId: req.user.id,
    });

    // Mark queue row as called (may not exist for some entries — that's OK)
    await client.query(
      "UPDATE queue SET called_at = NOW() WHERE visit_id = $1",
      [visit_id],
    );

    if (!routing.auto_routed) {
      await client.query(
        "UPDATE emergency_visits SET status = 'in_treatment' WHERE id = $1",
        [visit_id],
      );
    }

    const visitResult = await client.query(
      `SELECT ev.*, p.first_name, p.last_name FROM emergency_visits ev
       JOIN patients p ON p.id = ev.patient_id WHERE ev.id = $1`,
      [visit_id],
    );

    if (visitResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "Visit or patient not found.", "NOT_FOUND", 404);
    }

    await client.query("COMMIT");

    getIo()?.emit("queue:updated", {
      action: "called_specific",
      visit_id,
      auto_routed: routing.auto_routed,
    });
    getIo()?.emit("visit:status_changed", {
      visit_id,
      status: routing.visit_status || "in_treatment",
    });

    ok(
      res,
      { ...visitResult.rows[0], routing },
      routing.auto_routed
        ? "Patient called and redirected to assigned doctor room."
        : "Patient called directly.",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[call-specific] Error:", error);
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 23 – Get Patient Position
// GET /api/queue/position/:visitId
// ─────────────────────────────────────────────
router.get("/position/:visitId", authenticate, async (req, res) => {
  try {
    const { visitId } = req.params;
    const result = await pool.query(
      `SELECT q.queue_position, q.estimated_minutes, q.priority, z.name AS zone
       FROM queue q
       JOIN emergency_visits ev ON ev.id = q.visit_id
       LEFT JOIN zones z ON z.id = ev.zone_id
       WHERE q.visit_id = $1`,
      [visitId],
    );
    if (result.rows.length === 0)
      return fail(res, "Patient not found in queue.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Queue position retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 22 – Get Current Queue
// GET /api/queue
// ─────────────────────────────────────────────
router.get("/", authenticate, async (req, res) => {
  try {
    const { zone, status } = req.query;
    let query = `
      SELECT ev.id AS visit_id, ev.unique_code, ev.chief_complaint, ev.status AS visit_status, ev.arrival_time,
             COALESCE(ev.zone_id, ai.zone_id) AS zone_id,
             p.first_name, p.last_name,
             COALESCE(z.name, z_ai.name) AS zone_name,
             COALESCE(nt.priority, ai.priority) AS triage_priority,
             CASE WHEN nt.priority IS NOT NULL THEN 'nurse' WHEN ai.priority IS NOT NULL THEN 'ai' ELSE 'none' END AS triage_source,
             q.id AS queue_id, q.priority AS queue_priority, q.queue_position, q.estimated_minutes,
             q.called_at, ai.confidence AS ai_confidence,
             ra.id AS resource_assignment_id, r.name AS resource_name, r.type AS resource_type
      FROM emergency_visits ev
      JOIN patients p ON p.id = ev.patient_id
      LEFT JOIN zones z ON z.id = ev.zone_id
      LEFT JOIN LATERAL (
        SELECT priority
        FROM nurse_triage
        WHERE visit_id = ev.id
        ORDER BY created_at DESC
        LIMIT 1
      ) nt ON TRUE
      LEFT JOIN LATERAL (
        SELECT priority, zone_id, confidence
        FROM ai_triage
        WHERE visit_id = ev.id
        ORDER BY created_at DESC
        LIMIT 1
      ) ai ON TRUE
      LEFT JOIN zones z_ai ON z_ai.id = ai.zone_id
      LEFT JOIN queue q ON q.visit_id = ev.id
      LEFT JOIN LATERAL (
        SELECT id, resource_id
        FROM resource_assignments
        WHERE visit_id = ev.id AND end_time IS NULL
        ORDER BY start_time DESC
        LIMIT 1
      ) ra ON TRUE
      LEFT JOIN resources r ON r.id = ra.resource_id
      WHERE ev.status IN ('waiting', 'triaged', 'in_treatment')
        AND ev.departure_time IS NULL
        AND p.is_active = TRUE
        AND COALESCE(p.is_deleted, FALSE) = FALSE
        AND q.id IS NOT NULL
    `;
    const params = [];
    
    // Filter by status: 'waiting' (not called), 'called' (called but not assigned), 'assigned' (has resource)
    if (status === 'waiting') {
      query += ` AND q.called_at IS NULL`;
    } else if (status === 'called') {
      query += ` AND q.called_at IS NOT NULL AND ra.id IS NULL`;
    } else if (status === 'assigned') {
      query += ` AND ra.id IS NOT NULL`;
    }
    
    if (zone) {
      params.push(`%${zone}%`);
      query += ` AND COALESCE(z.name, z_ai.name) ILIKE $${params.length}`;
    }
    query +=
      " ORDER BY q.priority ASC NULLS LAST, q.queue_position ASC NULLS LAST, ev.arrival_time ASC";

    const result = await pool.query(query, params);
    ok(res, result.rows, "Queue retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// GET /api/queue/called-patients
// ─────────────────────────────────────────────
// Returns patients who have been called but not yet assigned to a bed/resource
// This allows nurses to see called patients and assign them to beds
router.get("/called-patients", authenticate, async (req, res) => {
  try {
    const { zone } = req.query;
    let query = `
      SELECT ev.id AS visit_id, ev.unique_code, ev.chief_complaint, ev.status AS visit_status, ev.arrival_time,
             COALESCE(ev.zone_id, ai.zone_id) AS zone_id,
             p.first_name, p.last_name, p.national_id,
             COALESCE(z.name, z_ai.name) AS zone_name,
             COALESCE(nt.priority, ai.priority) AS triage_priority,
             CASE WHEN nt.priority IS NOT NULL THEN 'nurse' WHEN ai.priority IS NOT NULL THEN 'ai' ELSE 'none' END AS triage_source,
             q.id AS queue_id, q.priority AS queue_priority, q.queue_position, q.estimated_minutes,
             q.called_at, ai.confidence AS ai_confidence,
             ra.id AS resource_assignment_id, r.name AS resource_name, r.type AS resource_type
      FROM emergency_visits ev
      JOIN patients p ON p.id = ev.patient_id
      LEFT JOIN zones z ON z.id = ev.zone_id
      LEFT JOIN LATERAL (
        SELECT priority
        FROM nurse_triage
        WHERE visit_id = ev.id
        ORDER BY created_at DESC
        LIMIT 1
      ) nt ON TRUE
      LEFT JOIN LATERAL (
        SELECT priority, zone_id, confidence
        FROM ai_triage
        WHERE visit_id = ev.id
        ORDER BY created_at DESC
        LIMIT 1
      ) ai ON TRUE
      LEFT JOIN zones z_ai ON z_ai.id = ai.zone_id
      LEFT JOIN queue q ON q.visit_id = ev.id
      LEFT JOIN LATERAL (
        SELECT id, resource_id
        FROM resource_assignments
        WHERE visit_id = ev.id AND end_time IS NULL
        ORDER BY start_time DESC
        LIMIT 1
      ) ra ON TRUE
      LEFT JOIN resources r ON r.id = ra.resource_id
      WHERE ev.status IN ('waiting', 'triaged', 'in_treatment')
        AND ev.departure_time IS NULL
        AND p.is_active = TRUE
        AND COALESCE(p.is_deleted, FALSE) = FALSE
        AND q.id IS NOT NULL
        AND q.called_at IS NOT NULL
        AND ra.id IS NULL
    `;
    const params = [];
    
    if (zone) {
      params.push(`%${zone}%`);
      query += ` AND COALESCE(z.name, z_ai.name) ILIKE $${params.length}`;
    }
    query +=
      " ORDER BY q.called_at ASC, q.priority ASC NULLS LAST, q.queue_position ASC NULLS LAST";

    const result = await pool.query(query, params);
    ok(res, result.rows, "Called patients retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// POST /api/queue/assign-to-bed
// ─────────────────────────────────────────────
// Allows nurses to manually assign a called patient to a specific bed/resource
router.post("/assign-to-bed", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    const { visit_id, resource_id } = req.body;
    if (!visit_id || !resource_id) {
      return fail(res, "visit_id and resource_id are required.", "VALIDATION_ERROR");
    }

    await client.query("BEGIN");

    // Check if visit exists and is called but not assigned
    const visitCheck = await client.query(
      `SELECT ev.id, ev.status, q.called_at, ra.id as existing_assignment
       FROM emergency_visits ev
       LEFT JOIN queue q ON q.visit_id = ev.id
       LEFT JOIN resource_assignments ra ON ra.visit_id = ev.id AND ra.end_time IS NULL
       WHERE ev.id = $1`,
      [visit_id]
    );

    if (visitCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "Visit not found.", "NOT_FOUND", 404);
    }

    const visit = visitCheck.rows[0];
    if (visit.existing_assignment) {
      await client.query("ROLLBACK");
      return fail(res, "Patient already assigned to a resource.", "ALREADY_ASSIGNED", 400);
    }

    // Check if resource exists and is available
    const resourceCheck = await client.query(
      `SELECT r.id, r.name, r.status, r.zone_id, z.name as zone_name
       FROM resources r
       LEFT JOIN zones z ON z.id = r.zone_id
       WHERE r.id = $1`,
      [resource_id]
    );

    if (resourceCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "Resource not found.", "NOT_FOUND", 404);
    }

    const resource = resourceCheck.rows[0];
    if (resource.status !== 'available') {
      await client.query("ROLLBACK");
      return fail(res, "Resource is not available.", "RESOURCE_UNAVAILABLE", 400);
    }

    // Create resource assignment
    const assignmentResult = await client.query(
      `INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
       VALUES ($1, $2, $3, NOW())
       RETURNING id`,
      [visit_id, resource_id, req.user.id]
    );

    // Update resource status
    await client.query(
      "UPDATE resources SET status = 'occupied' WHERE id = $1",
      [resource_id]
    );

    // Update visit status if needed
    await client.query(
      "UPDATE emergency_visits SET status = 'in_treatment', zone_id = $1 WHERE id = $2",
      [resource.zone_id, visit_id]
    );

    await client.query("COMMIT");

    getIo()?.emit("queue:updated", {
      action: "patient_assigned",
      visit_id: visit_id,
      resource_id: resource_id,
      resource_name: resource.name,
      zone_name: resource.zone_name,
      assigned_by: req.user.id,
    });

    ok(res, {
      visit_id,
      resource_id,
      resource_name: resource.name,
      zone_name: resource.zone_name,
      assignment_id: assignmentResult.rows[0].id
    }, "Patient assigned to resource successfully.");

  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 25 – Update Queue Position
// PUT /api/queue/:visitId/position
// ─────────────────────────────────────────────
router.put("/:visitId/position", authenticate, async (req, res) => {
  try {
    const { visitId } = req.params;
    const { new_position } = req.body;
    if (!new_position)
      return fail(res, "new_position is required.", "VALIDATION_ERROR");

    // Get current queue entry to check zone
    const currentQueue = await pool.query(
      "SELECT zone_id FROM queue WHERE visit_id = $1",
      [visitId]
    );
    if (currentQueue.rows.length === 0)
      return fail(res, "Queue record not found.", "NOT_FOUND", 404);

    const zoneId = currentQueue.rows[0].zone_id;

    // Check if new position already exists in the same zone
    const existingPosition = await pool.query(
      "SELECT visit_id FROM queue WHERE zone_id = $1 AND queue_position = $2 AND visit_id != $3",
      [zoneId, new_position, visitId]
    );

    // If position exists, swap positions atomically using a proper client transaction
    if (existingPosition.rows.length > 0) {
      const otherVisitId = existingPosition.rows[0].visit_id;

      // Get current position of the visit being updated
      const currentPositionResult = await pool.query(
        "SELECT queue_position FROM queue WHERE visit_id = $1",
        [visitId]
      );
      if (currentPositionResult.rows.length === 0)
        return fail(res, "Queue record not found.", "NOT_FOUND", 404);
      const currentPosition = currentPositionResult.rows[0].queue_position;

      // Use a dedicated client so BEGIN/COMMIT are on the same connection
      const swapClient = await pool.connect();
      let swappedRow;
      try {
        await swapClient.query("BEGIN");
        // Use a temporary sentinel value to avoid the unique constraint during swap
        await swapClient.query(
          "UPDATE queue SET queue_position = -1 WHERE visit_id = $1",
          [visitId]
        );
        await swapClient.query(
          "UPDATE queue SET queue_position = $1 WHERE visit_id = $2",
          [currentPosition, otherVisitId]
        );
        const swapResult = await swapClient.query(
          "UPDATE queue SET queue_position = $1 WHERE visit_id = $2 RETURNING *",
          [new_position, visitId]
        );
        await swapClient.query("COMMIT");
        swappedRow = swapResult.rows[0];
      } catch (swapError) {
        await swapClient.query("ROLLBACK");
        throw swapError;
      } finally {
        swapClient.release();
      }

      getIo()?.emit("queue:updated", {
        action: "position_updated",
        visit_id: visitId,
        new_position,
      });

      return ok(res, swappedRow, "Queue position updated.");
    } else {
      // No conflict — just update directly
      const result = await pool.query(
        "UPDATE queue SET queue_position = $1 WHERE visit_id = $2 RETURNING *",
        [new_position, visitId],
      );
      if (result.rows.length === 0)
        return fail(res, "Queue record not found.", "NOT_FOUND", 404);

      getIo()?.emit("queue:updated", {
        action: "position_updated",
        visit_id: visitId,
        new_position,
      });

      return ok(res, result.rows[0], "Queue position updated.");
    }
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 26 – Remove from Queue
// DELETE /api/queue/:visitId
// ─────────────────────────────────────────────
router.delete("/:visitId", authenticate, async (req, res) => {
  try {
    const { visitId } = req.params;
    const result = await pool.query(
      "DELETE FROM queue WHERE visit_id = $1 RETURNING id",
      [visitId],
    );
    if (result.rows.length === 0)
      return fail(res, "Queue record not found.", "NOT_FOUND", 404);

    getIo()?.emit("queue:updated", {
      action: "removed",
      visit_id: parseInt(visitId),
    });

    ok(res, { visit_id: parseInt(visitId) }, "Patient removed from queue.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
