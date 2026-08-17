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

const {
  getTriageRecommendation,
  inferPriorityAndZoneByRules,
} = require("../services/aiTriageService");
const { reassignVisitToZone } = require("../services/visitReassignService");

// Generate a unique visit code
function generateUniqueCode() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substr(2, 4).toUpperCase();
  return `V-${ts}-${rand}`;
}

// ─────────────────────────────────────────────
// API 13 – List Active Visits (BEFORE /:id)
// GET /api/visits/active
// ─────────────────────────────────────────────
router.get("/active", authenticate, async (req, res) => {
  try {
    const { zone, priority } = req.query;
    let query = `
      SELECT ev.*, p.first_name, p.last_name, p.national_id,
             z.name AS zone_name,
             COALESCE(nt.priority, ai.priority) AS triage_priority,
             q.queue_position, q.estimated_minutes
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
        SELECT priority
        FROM ai_triage
        WHERE visit_id = ev.id
        ORDER BY created_at DESC
        LIMIT 1
      ) ai ON TRUE
      LEFT JOIN queue q ON q.visit_id = ev.id
      WHERE ev.status NOT IN ('discharged', 'transferred', 'deceased')
        AND ev.departure_time IS NULL
        AND p.is_active = TRUE
        AND COALESCE(p.is_deleted, FALSE) = FALSE
    `;
    const params = [];
    if (zone) {
      params.push(zone);
      query += ` AND z.name ILIKE $${params.length}`;
    }
    if (priority) {
      params.push(priority);
      query += ` AND COALESCE(nt.priority, ai.priority) = $${params.length}`;
    }
    query += " ORDER BY ev.arrival_time ASC";

    const result = await pool.query(query, params);
    ok(res, result.rows, "Active visits retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 16 – Get Visit by Unique Code (BEFORE /:id)
// GET /api/visits/code/:uniqueCode
// ─────────────────────────────────────────────
router.get("/code/:uniqueCode", async (req, res) => {
  try {
    const { uniqueCode } = req.params;
    const result = await pool.query(
      `SELECT ev.*, p.first_name, p.last_name,
              z.name AS zone_name,
              COALESCE(nt.priority, ai.priority) AS triage_priority,
              q.queue_position, q.estimated_minutes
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
         SELECT priority
         FROM ai_triage
         WHERE visit_id = ev.id
         ORDER BY created_at DESC
         LIMIT 1
       ) ai ON TRUE
       LEFT JOIN queue q ON q.visit_id = ev.id
       WHERE ev.unique_code = $1
         AND p.is_active = TRUE
         AND COALESCE(p.is_deleted, FALSE) = FALSE`,
      [uniqueCode],
    );
    if (result.rows.length === 0)
      return fail(res, "Visit not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Visit retrieved by code.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 11 – Create Emergency Visit
// POST /api/visits
// ─────────────────────────────────────────────
router.post("/", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { patient_id, arrival_mode, chief_complaint, symptoms } = req.body;
    if (!patient_id)
      return fail(res, "patient_id is required.", "VALIDATION_ERROR");

    const unique_code = generateUniqueCode();

    const visitResult = await client.query(
      `INSERT INTO emergency_visits
         (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, unique_code)
       VALUES ($1, NOW(), $2, $3, 'waiting', $4, $5)
       RETURNING *`,
      [patient_id, arrival_mode, chief_complaint, req.user.id, unique_code],
    );
    const visit = visitResult.rows[0];

    // Insert visit symptoms
    if (symptoms && symptoms.length > 0) {
      for (const s of symptoms) {
        await client.query(
          `INSERT INTO visit_symptoms (visit_id, symptom_id, severity)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [visit.id, s.symptom_id, s.severity],
        );
      }
    }

    // Log event
    await client.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'arrival', $3)`,
      [visit.id, req.user.id, JSON.stringify({ arrival_mode, unique_code })],
    );

    // ── INSTANT rule-based pre-triage (0 ms, no network) ─────────────────
    // Patient appears in queue immediately using deterministic rules.
    // AI will refine the priority asynchronously after the response.
    const syntheticSymptoms = [
      {
        name: chief_complaint || "",
        severity: 5,
        description: chief_complaint || "",
      },
    ];
    const instantRec = inferPriorityAndZoneByRules(syntheticSymptoms, "");
    const instantPriorityNum = parseInt(
      String(instantRec.priority || "P3").replace("P", ""),
      10,
    );
    const instantEstimatedMinutes =
      [0, 0, 15, 60, 120, 240][instantPriorityNum] || 60;

    // Insert initial ai_triage row with rule-based result
    // (new visit → no existing ai_triage row yet)
    await client.query(
      `INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        visit.id,
        instantRec.priority,
        instantRec.zone_id,
        instantRec.confidence,
        instantRec.justification,
        instantRec.model_version,
        JSON.stringify(instantRec),
      ],
    );

    // Update visit status + zone immediately
    await client.query(
      `UPDATE emergency_visits
       SET zone_id = COALESCE(zone_id, $1),
           status  = 'triaged'
       WHERE id = $2`,
      [instantRec.zone_id, visit.id],
    );

    // Insert queue row immediately — new visit has no queue row yet
    const queueMaxInstant = await client.query(
      `SELECT COALESCE(MAX(queue_position), 0) as max_position FROM queue WHERE zone_id = $1 AND called_at IS NULL`,
      [instantRec.zone_id],
    );
    const instantPosition = parseInt(queueMaxInstant.rows[0].max_position, 10) + 1;
    await client.query(
      `INSERT INTO queue (visit_id, priority, queue_position, estimated_minutes, zone_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [visit.id, instantRec.priority, instantPosition, instantEstimatedMinutes, instantRec.zone_id],
    );

    await client.query("COMMIT");

    // Broadcast immediately — patient is already in queue
    getIo()?.emit("queue:updated", { action: "new_visit", visit_id: visit.id });
    getIo()?.emit("visit:status_changed", {
      visit_id: visit.id,
      status: "triaged",
      priority: instantRec.priority,
    });

    ok(res, visit, "Emergency visit created.", 201);

    // ── Background AI refinement (async, may take 2-8 s) ─────────────────
    // Refines the rule-based triage with the AI model.
    // Updates the existing queue row — does NOT re-insert.
    setImmediate(async () => {
      try {
        const aiRec = await getTriageRecommendation(syntheticSymptoms, "");

        // Skip update if AI returned the same priority as rules (no net change)
        const sameResult =
          aiRec.priority === instantRec.priority &&
          aiRec.zone_id === instantRec.zone_id;

        // Update the ai_triage row that was inserted in the main transaction
        await pool.query(
          `UPDATE ai_triage
           SET priority      = $1,
               zone_id       = $2,
               confidence    = $3,
               justification = $4,
               model_version = $5,
               raw_response  = $6
           WHERE visit_id = $7
             AND model_version LIKE 'rule-based%'`,
          [
            aiRec.priority,
            aiRec.zone_id,
            aiRec.confidence,
            aiRec.justification,
            aiRec.model_version,
            JSON.stringify(aiRec),
            visit.id,
          ],
        );
        // Fallback: insert if the rule-based row was somehow missing
        await pool.query(
          `INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
           SELECT $1,$2,$3,$4,$5,$6,$7
           WHERE NOT EXISTS (SELECT 1 FROM ai_triage WHERE visit_id = $1)`,
          [
            visit.id,
            aiRec.priority,
            aiRec.zone_id,
            aiRec.confidence,
            aiRec.justification,
            aiRec.model_version,
            JSON.stringify(aiRec),
          ],
        );

        if (!sameResult) {
          const aiPriorityNum = parseInt(
            String(aiRec.priority || "P3").replace("P", ""),
            10,
          );
          const aiEstimatedMinutes =
            [0, 0, 15, 60, 120, 240][aiPriorityNum] || 60;

          // Refine existing queue row
          await pool.query(
            `UPDATE queue
             SET priority          = $1,
                 estimated_minutes = $2,
                 zone_id           = COALESCE(zone_id, $3)
             WHERE visit_id = $4`,
            [aiRec.priority, aiEstimatedMinutes, aiRec.zone_id, visit.id],
          );

          // Update visit zone if now known
          await pool.query(
            `UPDATE emergency_visits
             SET zone_id = COALESCE(zone_id, $1)
             WHERE id = $2`,
            [aiRec.zone_id, visit.id],
          );
        }

        getIo()?.emit("ai_triage:ready", { visit_id: visit.id, ...aiRec });
        getIo()?.emit("queue:updated", {
          action: "ai_refined",
          visit_id: visit.id,
        });
        if (!sameResult) {
          getIo()?.emit("visit:status_changed", {
            visit_id: visit.id,
            status: "triaged",
            priority: aiRec.priority,
          });
        }
      } catch (e) {
        console.warn("[AI refinement] Failed for visit", visit.id, e.message);
        // Queue row already exists from rule-based step — nothing to do
      }
    });
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 61 – Get Visit Timeline
// GET /api/visits/:id/timeline
// ─────────────────────────────────────────────
router.get("/:id/timeline", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT pel.*, u.first_name || ' ' || u.last_name AS performed_by
       FROM patient_event_logs pel
       LEFT JOIN users u ON u.id = pel.user_id
       WHERE pel.visit_id = $1
       ORDER BY pel.created_at ASC`,
      [id],
    );
    // Broadcast so any open timeline panel refreshes
    getIo()?.emit("visit:timeline_updated", { visit_id: parseInt(id) });
    ok(res, result.rows, "Visit timeline retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 45 – Get Consultations for Visit
// GET /api/visits/:visitId/consultations
// ─────────────────────────────────────────────
router.get("/:visitId/consultations", authenticate, async (req, res) => {
  try {
    const { visitId } = req.params;
    const result = await pool.query(
      `SELECT c.*, u.first_name || ' ' || u.last_name AS doctor_name
       FROM consultations c
       LEFT JOIN users u ON u.id = c.doctor_id
       WHERE c.visit_id = $1
       ORDER BY c.started_at ASC`,
      [visitId],
    );
    ok(res, result.rows, "Visit consultations retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 14 – Update Visit Status
// PUT /api/visits/:id/status
// ─────────────────────────────────────────────
// Statuts terminaux : libèrent le lit + retirent de la file
const TERMINAL_STATUSES = new Set(["discharged", "transferred", "left_without_seen"]);

router.put("/:id/status", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { id } = req.params;
    const { status } = req.body;
    if (!status) {
      await client.query("ROLLBACK");
      return fail(res, "status is required.", "VALIDATION_ERROR");
    }

    // 1. Update visit status
    const result = await client.query(
      "UPDATE emergency_visits SET status = $1 WHERE id = $2 RETURNING *",
      [status, id],
    );
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "Visit not found.", "NOT_FOUND", 404);
    }

    // 2. Log the status change
    await client.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'status_change', $3)`,
      [id, req.user.id, JSON.stringify({ new_status: status })],
    );

    // 3. Terminal statuses: free the bed and remove from queue
    let releasedIds = [];
    if (TERMINAL_STATUSES.has(status)) {
      // Remove from queue
      await client.query("DELETE FROM queue WHERE visit_id = $1", [id]);

      // End active resource assignments and mark resources as available
      const assignRows = await client.query(
        `UPDATE resource_assignments
           SET end_time = NOW()
         WHERE visit_id = $1 AND end_time IS NULL
         RETURNING resource_id`,
        [id],
      );
      releasedIds = assignRows.rows.map((r) => r.resource_id);
      if (releasedIds.length > 0) {
        await client.query(
          `UPDATE resources SET status = 'available' WHERE id = ANY($1::int[])`,
          [releasedIds],
        );
      }
    }

    await client.query("COMMIT");

    // 4. Broadcast
    const io = getIo();
    io?.emit("visit:status_changed",  { visit_id: parseInt(id), status });
    io?.emit("visit:timeline_updated", { visit_id: parseInt(id) });
    if (TERMINAL_STATUSES.has(status)) {
      io?.emit("queue:updated", { action: status, visit_id: parseInt(id) });
    }
    for (const rid of releasedIds) {
      io?.emit("queue:updated", { action: "resource_released", resource_id: rid, visit_id: parseInt(id) });
    }

    ok(res, result.rows[0], "Visit status updated.");
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 15 – Record Patient Departure
// POST /api/visits/:id/departure
// ─────────────────────────────────────────────
router.post("/:id/departure", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { id } = req.params;

    // 1. Mark visit as discharged
    const result = await client.query(
      `UPDATE emergency_visits
       SET departure_time = NOW(), status = 'discharged'
       WHERE id = $1 AND departure_time IS NULL
       RETURNING *`,
      [id],
    );
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return fail(res, "Visit not found or already discharged.", "NOT_FOUND", 404);
    }

    // 2. Log discharge event
    await client.query(
      `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
       VALUES ($1, $2, 'discharge', '{}')`,
      [id, req.user.id],
    );

    // 3. Remove from queue
    await client.query("DELETE FROM queue WHERE visit_id = $1", [id]);

    // 4. Release active resource assignments (free the bed/room)
    const assignRows = await client.query(
      `UPDATE resource_assignments
         SET end_time = NOW()
       WHERE visit_id = $1 AND end_time IS NULL
       RETURNING resource_id`,
      [id],
    );
    const releasedIds = assignRows.rows.map((r) => r.resource_id);
    if (releasedIds.length > 0) {
      await client.query(
        `UPDATE resources SET status = 'available' WHERE id = ANY($1::int[])`,
        [releasedIds],
      );
    }

    await client.query("COMMIT");

    // 5. Broadcast — all dashboards refresh
    const io = getIo();
    io?.emit("visit:status_changed", { visit_id: parseInt(id), status: "discharged" });
    io?.emit("queue:updated",         { action: "discharged",   visit_id: parseInt(id) });
    for (const rid of releasedIds) {
      io?.emit("queue:updated", { action: "resource_released", resource_id: rid, visit_id: parseInt(id) });
    }

    ok(res, result.rows[0], "Patient departure recorded.");
  } catch (error) {
    await client.query("ROLLBACK");
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 63 – Transfer Patient
// POST /api/visits/:id/transfer
// ─────────────────────────────────────────────
router.post("/:id/transfer", authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { id } = req.params;
    const { target_zone_id, reason } = req.body;
    if (!target_zone_id) {
      await client.query("ROLLBACK");
      return fail(res, "target_zone_id is required.", "VALIDATION_ERROR");
    }
    if (!reason || !String(reason).trim()) {
      await client.query("ROLLBACK");
      return fail(res, "reason is required.", "VALIDATION_ERROR");
    }

    const { visit, releasedResourceIds, priority } = await reassignVisitToZone(
      client,
      {
        visitId: parseInt(id, 10),
        targetZoneId: parseInt(target_zone_id, 10),
        reason: String(reason).trim(),
        userId: req.user.id,
      },
    );

    await client.query("COMMIT");

    const io = getIo();
    io?.emit("visit:status_changed", {
      visit_id: parseInt(id, 10),
      status: "triaged",
      target_zone_id,
      action: "doctor_reassign",
    });
    io?.emit("queue:updated", {
      action: "reassigned",
      visit_id: parseInt(id, 10),
      target_zone_id,
      priority,
    });
    for (const rid of releasedResourceIds) {
      io?.emit("queue:updated", {
        action: "resource_released",
        resource_id: rid,
        visit_id: parseInt(id, 10),
      });
    }

    ok(res, visit, "Patient reassigned to new specialty.");
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "NOT_FOUND") {
      return fail(res, error.message, "NOT_FOUND", 404);
    }
    if (error.code === "VALIDATION_ERROR") {
      return fail(res, error.message, "VALIDATION_ERROR");
    }
    fail(res, error.message, "SERVER_ERROR", 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 12 – Get Visit by ID
// GET /api/visits/:id
// ─────────────────────────────────────────────
router.get("/:id", authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT ev.*, p.first_name, p.last_name, p.national_id, p.phone,
              z.name AS zone_name,
              nt.priority AS triage_priority, nt.notes AS triage_notes,
              q.queue_position, q.estimated_minutes
       FROM emergency_visits ev
       JOIN patients p ON p.id = ev.patient_id
       LEFT JOIN zones z ON z.id = ev.zone_id
       LEFT JOIN nurse_triage nt ON nt.visit_id = ev.id
       LEFT JOIN queue q ON q.visit_id = ev.id
       WHERE ev.id = $1
         AND p.is_active = TRUE
         AND COALESCE(p.is_deleted, FALSE) = FALSE`,
      [id],
    );
    if (result.rows.length === 0)
      return fail(res, "Visit not found.", "NOT_FOUND", 404);
    ok(res, result.rows[0], "Visit retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
