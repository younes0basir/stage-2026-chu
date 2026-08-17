const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const authenticate = require("../middleware/auth");
const { getTriageRecommendation } = require("../services/aiTriageService");

// Lazy-load io to avoid circular-require issues at startup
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
// API 17 – Get AI Triage Recommendation
// POST /api/triage/ai
// ─────────────────────────────────────────────
router.post("/ai", authenticate, async (req, res) => {
  try {
    const { visit_id, symptoms, additional_info } = req.body;
    if (!symptoms || symptoms.length === 0)
      return fail(res, "symptoms are required.", "VALIDATION_ERROR");

    const recommendation = await getTriageRecommendation(
      symptoms,
      additional_info,
    );
    ok(res, recommendation, "AI triage recommendation generated.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 17B – Analyze Free-Text Chief Complaint
// POST /api/triage/analyze
// ─────────────────────────────────────────────
router.post("/analyze", authenticate, async (req, res) => {
  try {
    const { chief_complaint } = req.body;
    if (!chief_complaint || chief_complaint.trim().length < 3)
      return fail(
        res,
        "chief_complaint (min 3 chars) is required.",
        "VALIDATION_ERROR",
      );

    const symptoms = [
      { name: chief_complaint, severity: 5, description: chief_complaint },
    ];
    const recommendation = await getTriageRecommendation(symptoms, "");
    ok(res, recommendation, "AI analysis complete.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 18 – Save AI Triage Result
// POST /api/triage/ai/save
// ─────────────────────────────────────────────
router.post("/ai/save", authenticate, async (req, res) => {
  try {
    const {
      visit_id,
      priority,
      zone_id,
      confidence,
      justification,
      recommendations,
      model_version,
    } = req.body;
    if (!visit_id || !priority)
      return fail(
        res,
        "visit_id and priority are required.",
        "VALIDATION_ERROR",
      );

    const result = await pool.query(
      `INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [
        visit_id,
        priority,
        zone_id,
        confidence,
        justification,
        model_version || "stub-v1.0.0",
        JSON.stringify({ recommendations }),
      ],
    );

    // Log event
    await pool.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'ai_triage', $3)`,
      [
        visit_id,
        req.user.id,
        JSON.stringify({ priority, zone_id, confidence }),
      ],
    );

    ok(res, result.rows[0], "AI triage result saved.", 201);
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 19 – Submit Nurse Triage
// POST /api/triage/nurse
// ─────────────────────────────────────────────
router.post("/nurse", authenticate, async (req, res) => {
  try {
    const { visit_id, priority, zone_id, notes, ai_accepted } = req.body;
    if (!visit_id || !priority || !zone_id) {
      return fail(
        res,
        "visit_id, priority and zone_id are required.",
        "VALIDATION_ERROR",
      );
    }

    const result = await pool.query(
      `INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [visit_id, req.user.id, priority, zone_id, notes, ai_accepted ?? false],
    );

    // Update visit zone and status
    await pool.query(
      `UPDATE emergency_visits SET zone_id = $1, status = 'triaged' WHERE id = $2`,
      [zone_id, visit_id],
    );

    // Add/update queue with nurse triage (overrides AI if already queued)
    const priorityNum = parseInt(priority.replace("P", ""), 10);
    const estimatedMinutes = [0, 0, 15, 60, 120, 240][priorityNum] || 60;

    const queueExisting = await pool.query(
      `SELECT id FROM queue WHERE visit_id = $1 LIMIT 1`,
      [visit_id],
    );

    if (queueExisting.rows.length > 0) {
      await pool.query(
        `UPDATE queue
         SET priority = $1,
             estimated_minutes = $2,
             zone_id = $3,
             called_at = NULL
         WHERE visit_id = $4`,
        [priority, estimatedMinutes, zone_id, visit_id],
      );
    } else {
      const queueMax = await pool.query(
        `SELECT COALESCE(MAX(queue_position), 0) as max_position FROM queue WHERE zone_id = $1 AND called_at IS NULL`,
        [zone_id],
      );
      const position = parseInt(queueMax.rows[0].max_position, 10) + 1;

      await pool.query(
        `INSERT INTO queue (visit_id, priority, queue_position, estimated_minutes, zone_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [visit_id, priority, position, estimatedMinutes, zone_id],
      );
    }

    // Log event
    await pool.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'nurse_triage', $3)`,
      [
        visit_id,
        req.user.id,
        JSON.stringify({ priority, zone_id, ai_accepted }),
      ],
    );

    // Broadcast real-time updates
    getIo()?.emit("queue:updated", { action: "triaged", visit_id, priority });
    getIo()?.emit("visit:status_changed", {
      visit_id,
      status: "triaged",
      priority,
    });

    ok(res, result.rows[0], "Nurse triage submitted.", 201);
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 20 – Get Triage Status for Visit
// GET /api/triage/visit/:visitId
// ─────────────────────────────────────────────
router.get("/visit/:visitId", authenticate, async (req, res) => {
  try {
    const { visitId } = req.params;

    const [aiResult, nurseResult] = await Promise.all([
      pool.query(
        "SELECT * FROM ai_triage WHERE visit_id = $1 ORDER BY created_at DESC LIMIT 1",
        [visitId],
      ),
      pool.query(
        `SELECT nt.*, z.name AS zone_name, u.first_name || ' ' || u.last_name AS nurse_name
         FROM nurse_triage nt
         LEFT JOIN zones z ON z.id = nt.zone_id
         LEFT JOIN users u ON u.id = nt.nurse_id
         WHERE nt.visit_id = $1
         ORDER BY nt.created_at DESC LIMIT 1`,
        [visitId],
      ),
    ]);

    ok(
      res,
      {
        ai_triage: aiResult.rows[0] || null,
        nurse_triage: nurseResult.rows[0] || null,
      },
      "Triage status retrieved.",
    );
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 21 – Update Nurse Triage
// PUT /api/triage/nurse/:id
// ─────────────────────────────────────────────
router.put("/nurse/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { priority, zone_id, notes, ai_accepted } = req.body;

    const result = await pool.query(
      `UPDATE nurse_triage
       SET priority     = COALESCE($1, priority),
           zone_id      = COALESCE($2, zone_id),
           notes        = COALESCE($3, notes),
           ai_accepted  = COALESCE($4, ai_accepted)
       WHERE id = $5
       RETURNING *`,
      [priority, zone_id, notes, ai_accepted, id],
    );

    if (result.rows.length === 0)
      return fail(res, "Nurse triage record not found.", "NOT_FOUND", 404);

    // Broadcast update so dashboards re-fetch
    getIo()?.emit("visit:status_changed", {
      visit_id: result.rows[0].visit_id,
      action: "triage_updated",
    });

    ok(res, result.rows[0], "Nurse triage updated.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
