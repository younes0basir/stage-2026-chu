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

// ─────────────────────────────────────────────
// API 42 – Start Consultation
// POST /api/consultations
// ─────────────────────────────────────────────
router.post("/", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    const { visit_id, doctor_id, resource_assignment_id } = req.body;
    if (!visit_id)
      return fail(res, "visit_id is required.", "VALIDATION_ERROR");

    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, started_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING *`,
      [visit_id, doctor_id || req.user.id, resource_assignment_id],
    );

    // Update visit status
    await client.query(
      "UPDATE emergency_visits SET status = 'in_treatment' WHERE id = $1",
      [visit_id],
    );

    // Log event
    await client.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'consultation_start', '{}')`,
      [visit_id, req.user.id],
    );

    await client.query("COMMIT");

    // Broadcast updates for all role dashboards
    getIo()?.emit("visit:status_changed", {
      visit_id,
      status: "in_treatment",
      action: "consultation_started",
    });
    getIo()?.emit("visit:timeline_updated", { visit_id });
    getIo()?.emit("queue:updated", {
      action: "consultation_started",
      visit_id,
    });
    getIo()?.emit("dashboard:snapshot", {
      action: "consultation_started",
      visit_id,
    });

    ok(res, result.rows[0], "Consultation started.", 201);
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 44B – List consultations for current doctor
// GET /api/consultations/mine?status=active|ended
// ─────────────────────────────────────────────
router.get("/mine", authenticate, async (req, res) => {
  try {
    const { status } = req.query;
    let where = "WHERE c.doctor_id = $1";

    if (status === "active") where += " AND c.ended_at IS NULL";
    if (status === "ended") where += " AND c.ended_at IS NOT NULL";

    const result = await pool.query(
      `SELECT c.*,
              ev.unique_code AS visit_code,
              ev.status AS visit_status,
              ev.zone_id,
              z.name AS zone_name,
              p.id AS patient_id,
              p.first_name AS patient_first_name,
              p.last_name AS patient_last_name,
              p.national_id AS patient_national_id,
              r.id AS resource_id,
              r.name AS resource_name,
              r.type AS resource_type
       FROM consultations c
       JOIN emergency_visits ev ON ev.id = c.visit_id
       JOIN patients p ON p.id = ev.patient_id
       LEFT JOIN zones z ON z.id = ev.zone_id
       LEFT JOIN resource_assignments ra ON ra.id = c.resource_assignment_id
       LEFT JOIN resources r ON r.id = ra.resource_id
       ${where}
       ORDER BY c.started_at DESC`,
      [req.user.id],
    );

    ok(res, result.rows, "Doctor consultations retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 43 – End Consultation
// POST /api/consultations/:id/end
// ─────────────────────────────────────────────
router.post("/:id/end", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { diagnosis, notes } = req.body;

    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE consultations
       SET ended_at = NOW(), diagnosis = $1, notes = $2
       WHERE id = $3 AND ended_at IS NULL
       RETURNING *`,
      [diagnosis, notes, id],
    );
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(
        res,
        "Consultation not found or already ended.",
        "NOT_FOUND",
        404,
      );
    }

    const consultation = result.rows[0];

    // Close linked resource assignment (if any) and free the resource
    const raResult = await client.query(
      `UPDATE resource_assignments
       SET end_time = NOW(),
           released_by = $1
       WHERE id = $2 AND end_time IS NULL
       RETURNING resource_id`,
      [req.user.id, consultation.resource_assignment_id],
    );

    if (raResult.rows.length > 0) {
      await client.query(
        `UPDATE resources SET status = 'available' WHERE id = $1`,
        [raResult.rows[0].resource_id],
      );
    }

    // Keep visit in active treatment flow after consultation end
    await client.query(
      "UPDATE emergency_visits SET status = 'in_treatment' WHERE id = $1",
      [consultation.visit_id],
    );

    // Log event
    await client.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'consultation_end', $3)`,
      [consultation.visit_id, req.user.id, JSON.stringify({ diagnosis })],
    );

    await client.query("COMMIT");

    // Broadcast updates for all role dashboards
    getIo()?.emit("visit:status_changed", {
      visit_id: consultation.visit_id,
      status: "in_treatment",
      action: "consultation_ended",
    });
    getIo()?.emit("visit:timeline_updated", {
      visit_id: consultation.visit_id,
    });
    getIo()?.emit("queue:updated", {
      action: "consultation_ended",
      visit_id: consultation.visit_id,
    });
    getIo()?.emit("dashboard:snapshot", {
      action: "consultation_ended",
      visit_id: consultation.visit_id,
    });

    ok(res, consultation, "Consultation ended.");
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 44 – Get Consultation by ID
// GET /api/consultations/:id
// ─────────────────────────────────────────────
router.get("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT c.*,
              u.first_name || ' ' || u.last_name AS doctor_name,
              p.first_name || ' ' || p.last_name AS patient_name,
              ev.unique_code AS visit_code,
              pr.id AS prescription_id
       FROM consultations c
       LEFT JOIN users u ON u.id = c.doctor_id
       LEFT JOIN emergency_visits ev ON ev.id = c.visit_id
       LEFT JOIN patients p ON p.id = ev.patient_id
       LEFT JOIN prescriptions pr ON pr.consultation_id = c.id
       WHERE c.id = $1`,
      [id],
    );
    if (result.rows.length === 0)
      return fail(res, "Consultation not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Consultation retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
