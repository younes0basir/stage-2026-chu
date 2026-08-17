const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const authenticate = require("../middleware/auth");
const { requireRole } = require("../middleware/roleCheck");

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

const parseBoolean = (value) => {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes"].includes(normalized)) return true;
  if (["false", "0", "no"].includes(normalized)) return false;
  return null;
};

// ─────────────────────────────────────────────
// API 71 (NEW) – Public Patient Tracking by CIN
// GET /api/patients/public/tracking/:cin
// ─────────────────────────────────────────────
router.get("/public/tracking/:cin", async (req, res) => {
  try {
    const { cin } = req.params;

    // Find the most recent visit (active OR recently discharged within 24 h)
    // departure_time IS NULL  → visite en cours
    // departure_time > NOW() - INTERVAL '24h'  → sorti aujourd'hui, statut final visible
    const result = await pool.query(
      `SELECT p.first_name, p.last_name, ev.status, ev.arrival_time, ev.departure_time,
              q.queue_position, q.estimated_minutes, q.called_at, q.priority,
              z.name AS zone_name
       FROM patients p
       JOIN emergency_visits ev ON ev.patient_id = p.id
       LEFT JOIN queue q ON q.visit_id = ev.id
       LEFT JOIN nurse_triage nt ON nt.visit_id = ev.id
       LEFT JOIN zones z ON z.id = COALESCE(nt.zone_id, ev.zone_id)
       WHERE p.national_id ILIKE $1
         AND p.is_active = TRUE
         AND COALESCE(p.is_deleted, FALSE) = FALSE
         AND (
           ev.departure_time IS NULL
           OR ev.departure_time > NOW() - INTERVAL '24 hours'
         )
       ORDER BY ev.arrival_time DESC
       LIMIT 1`,
      [cin],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message:
          "Aucun dossier trouvé pour cette CIN. Présentez-vous à l'accueil si vous venez d'arriver.",
      });
    }

    ok(res, result.rows[0], "Statut du patient récupéré.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 70 – Search Patients (MUST be before /:id routes)
// GET /api/patients/search
// ─────────────────────────────────────────────
router.get("/search", authenticate, async (req, res) => {
  try {
    const { query } = req.query;
    const includeInactive = parseBoolean(req.query.include_inactive) === true;

    if (!query)
      return fail(res, "query parameter is required.", "VALIDATION_ERROR");

    const search = `%${query}%`;
    let sql = `SELECT * FROM patients
               WHERE (first_name ILIKE $1 OR last_name ILIKE $1
                   OR national_id ILIKE $1 OR phone ILIKE $1)`;

    if (!includeInactive) {
      sql += ` AND is_active = TRUE AND COALESCE(is_deleted, FALSE) = FALSE`;
    }

    sql += " ORDER BY created_at DESC LIMIT 50";

    const result = await pool.query(sql, [search]);
    ok(res, result.rows, `Found ${result.rows.length} patients.`);
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 6 – Register Patient
// POST /api/patients
// ─────────────────────────────────────────────
router.post("/", authenticate, requireRole('Receptionist', 'Nurse', 'Admin'), async (req, res) => {
  try {
    const {
      national_id,
      first_name,
      last_name,
      birth_date,
      gender,
      phone,
      address,
    } = req.body;
    if (!first_name || !last_name)
      return fail(
        res,
        "first_name and last_name are required.",
        "VALIDATION_ERROR",
      );

    const result = await pool.query(
      `INSERT INTO patients (national_id, first_name, last_name, birth_date, gender, phone, address, is_active, is_deleted)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, FALSE)
       RETURNING *`,
      [national_id, first_name, last_name, birth_date, gender, phone, address],
    );

    ok(res, result.rows[0], "Patient registered successfully.", 201);

    // Broadcast so dashboards can refresh counters/lists
    getIo()?.emit("patient:updated", {
      action: "created",
      patient_id: result.rows[0].id,
    });
    getIo()?.emit("dashboard:snapshot", {
      trigger: "patient_created",
      patient_id: result.rows[0].id,
    });
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 8 – List Patients
// GET /api/patients
// ─────────────────────────────────────────────
router.get("/", authenticate, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const offset = (page - 1) * limit;
    const search = req.query.search ? `%${req.query.search}%` : null;
    const includeInactive = parseBoolean(req.query.include_inactive) === true;

    const whereParts = [];
    const whereParams = [];

    if (!includeInactive) {
      whereParts.push("is_active = TRUE");
      whereParts.push("COALESCE(is_deleted, FALSE) = FALSE");
    }

    if (search) {
      whereParams.push(search);
      const idx = whereParams.length;
      whereParts.push(
        `(first_name ILIKE $${idx} OR last_name ILIKE $${idx} OR national_id ILIKE $${idx} OR phone ILIKE $${idx})`,
      );
    }

    const whereClause = whereParts.length
      ? `WHERE ${whereParts.join(" AND ")}`
      : "";

    const dataParams = [limit, offset, ...whereParams];
    const dataResult = await pool.query(
      `SELECT * FROM patients ${whereClause}
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      dataParams,
    );

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM patients ${whereClause}`,
      whereParams,
    );

    const total = parseInt(countResult.rows[0].count);
    res.json({
      success: true,
      data: dataResult.rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 10 – Get Patient History
// GET /api/patients/:id/history
// ─────────────────────────────────────────────
router.get("/:id/history", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT ev.*,
              nt.priority AS triage_priority, nt.zone_id AS triage_zone_id,
              z.name AS zone_name
       FROM emergency_visits ev
       LEFT JOIN nurse_triage nt ON nt.visit_id = ev.id
       LEFT JOIN zones z ON z.id = nt.zone_id
       WHERE ev.patient_id = $1
       ORDER BY ev.arrival_time DESC`,
      [id],
    );
    ok(res, result.rows, "Patient history retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 7 – Get Patient by ID
// GET /api/patients/:id
// ─────────────────────────────────────────────
router.get("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const includeInactive = parseBoolean(req.query.include_inactive) === true;

    const result = includeInactive
      ? await pool.query("SELECT * FROM patients WHERE id = $1", [id])
      : await pool.query(
          "SELECT * FROM patients WHERE id = $1 AND is_active = TRUE AND COALESCE(is_deleted, FALSE) = FALSE",
          [id],
        );

    if (result.rows.length === 0)
      return fail(res, "Patient not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Patient retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 9 – Update Patient
// PUT /api/patients/:id
// ─────────────────────────────────────────────
router.put("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      national_id,
      first_name,
      last_name,
      birth_date,
      gender,
      phone,
      address,
      is_active,
    } = req.body;

    const result = await pool.query(
      `UPDATE patients
       SET national_id = COALESCE($1, national_id),
           first_name  = COALESCE($2, first_name),
           last_name   = COALESCE($3, last_name),
           birth_date  = COALESCE($4, birth_date),
           gender      = COALESCE($5, gender),
           phone       = COALESCE($6, phone),
           address     = COALESCE($7, address),
           is_active   = COALESCE($8, is_active)
       WHERE id = $9
       RETURNING *`,
      [
        national_id,
        first_name,
        last_name,
        birth_date,
        gender,
        phone,
        address,
        is_active,
        id,
      ],
    );

    if (result.rows.length === 0)
      return fail(res, "Patient not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Patient updated.");

    getIo()?.emit("patient:updated", {
      action: "updated",
      patient_id: parseInt(id),
    });
    getIo()?.emit("dashboard:snapshot", {
      trigger: "patient_updated",
      patient_id: parseInt(id),
    });
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 60 – Soft Delete Patient
// DELETE /api/patients/:id
// ─────────────────────────────────────────────
router.delete("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const actorId = req.user?.id || null;

    const result = await pool.query(
      `UPDATE patients
       SET is_active = FALSE,
           is_deleted = TRUE,
           deleted_at = NOW(),
           deleted_by = COALESCE($2, deleted_by)
       WHERE id = $1 AND is_active = TRUE
       RETURNING id`,
      [id, actorId],
    );

    if (result.rows.length === 0)
      return fail(res, "Patient not found.", "NOT_FOUND", 404);
    ok(res, { id: parseInt(id) }, "Patient deactivated (soft delete).");

    // Trigger real-time refresh across accueil/doctor/chief/admin dashboards
    getIo()?.emit("patient:archived", { patient_id: parseInt(id) });
    getIo()?.emit("queue:updated", {
      action: "patient_archived",
      patient_id: parseInt(id),
    });
    getIo()?.emit("visit:status_changed", {
      patient_id: parseInt(id),
      status: "patient_archived",
    });
    getIo()?.emit("dashboard:snapshot", {
      trigger: "patient_archived",
      patient_id: parseInt(id),
    });
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 72 (NEW) – Restore soft-deleted patient
// POST /api/patients/:id/restore
// ─────────────────────────────────────────────
router.post("/:id/restore", authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE patients
       SET is_active = TRUE,
           is_deleted = FALSE,
           deleted_at = NULL,
           deleted_by = NULL
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    if (result.rows.length === 0)
      return fail(res, "Patient not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Patient restored.");

    getIo()?.emit("patient:restored", { patient_id: parseInt(id) });
    getIo()?.emit("queue:updated", {
      action: "patient_restored",
      patient_id: parseInt(id),
    });
    getIo()?.emit("dashboard:snapshot", {
      trigger: "patient_restored",
      patient_id: parseInt(id),
    });
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
