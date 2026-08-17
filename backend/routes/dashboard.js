const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const authenticate = require("../middleware/auth");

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
// API 38 – Get Dashboard Statistics
// GET /api/dashboard/stats
// ─────────────────────────────────────────────
router.get("/stats", authenticate, async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];

    const [
      totalToday,
      activeVisits,
      inQueue,
      avgWait,
      availDoctors,
      availNurses,
      availResources,
    ] = await Promise.all([
      pool.query(
        `
        SELECT COUNT(*)
        FROM emergency_visits ev
        JOIN patients p ON p.id = ev.patient_id
        WHERE DATE(ev.arrival_time) = $1
          AND p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
      `,
        [today],
      ),
      pool.query(`
        SELECT COUNT(*)
        FROM emergency_visits ev
        JOIN patients p ON p.id = ev.patient_id
        WHERE ev.departure_time IS NULL
          AND ev.status != 'discharged'
          AND p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
      `),
      pool.query(`
        SELECT COUNT(*)
        FROM queue q
        JOIN emergency_visits ev ON ev.id = q.visit_id
        JOIN patients p ON p.id = ev.patient_id
        WHERE q.called_at IS NULL
          AND p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
      `),
      pool.query(
        `
        SELECT ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(ev.departure_time, NOW()) - ev.arrival_time))/60)) AS avg_mins
        FROM emergency_visits ev
        JOIN patients p ON p.id = ev.patient_id
        WHERE DATE(ev.arrival_time) = $1
          AND p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
      `,
        [today],
      ),
      pool.query(`
        SELECT COUNT(*) FROM users u
        JOIN user_roles ur ON ur.user_id = u.id
        JOIN roles r ON r.id = ur.role_id
        WHERE r.name = 'Doctor' AND u.is_available = TRUE AND u.is_active = TRUE
      `),
      pool.query(`
        SELECT COUNT(*) FROM users u
        JOIN user_roles ur ON ur.user_id = u.id
        JOIN roles r ON r.id = ur.role_id
        WHERE r.name = 'Nurse' AND u.is_available = TRUE AND u.is_active = TRUE
      `),
      pool.query(`SELECT COUNT(*) FROM resources WHERE status = 'available'`),
    ]);

    ok(
      res,
      {
        total_patients_today: parseInt(totalToday.rows[0].count),
        active_visits: parseInt(activeVisits.rows[0].count),
        patients_in_queue: parseInt(inQueue.rows[0].count),
        average_wait_time: parseInt(avgWait.rows[0].avg_mins) || 0,
        available_doctors: parseInt(availDoctors.rows[0].count),
        available_nurses: parseInt(availNurses.rows[0].count),
        available_resources: parseInt(availResources.rows[0].count),
      },
      "Dashboard statistics retrieved.",
    );
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 39 – Get Saturation Rates
// GET /api/dashboard/saturation
// ─────────────────────────────────────────────
router.get("/saturation", authenticate, async (req, res) => {
  try {
    const zonesResult = await pool.query(`
      SELECT z.id AS zone_id, z.name AS zone_name, z.capacity,
             COUNT(ev.id) FILTER (
               WHERE ev.departure_time IS NULL
                 AND ev.status != 'discharged'
                 AND p.is_active = TRUE
                 AND COALESCE(p.is_deleted, FALSE) = FALSE
             ) AS current_patients
      FROM zones z
      LEFT JOIN emergency_visits ev ON ev.zone_id = z.id
      LEFT JOIN patients p ON p.id = ev.patient_id
      GROUP BY z.id
      ORDER BY z.id
    `);

    const zones = zonesResult.rows.map((z) => ({
      zone_id: z.zone_id,
      zone_name: z.zone_name,
      current_patients: parseInt(z.current_patients),
      capacity: z.capacity,
      saturation_rate:
        z.capacity > 0
          ? parseFloat(
              ((parseInt(z.current_patients) / z.capacity) * 100).toFixed(1),
            )
          : 0,
    }));

    const totalCurrent = zones.reduce((s, z) => s + z.current_patients, 0);
    const totalCapacity = zones.reduce((s, z) => s + z.capacity, 0);
    const overall_saturation =
      totalCapacity > 0
        ? parseFloat(((totalCurrent / totalCapacity) * 100).toFixed(1))
        : 0;

    ok(res, { zones, overall_saturation }, "Saturation rates retrieved.");
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 40 – Get Performance Metrics
// GET /api/dashboard/performance
// ─────────────────────────────────────────────
router.get("/performance", authenticate, async (req, res) => {
  try {
    const period = req.query.period || "today";
    let dateFilter;
    if (period === "today") dateFilter = "DATE(ev.arrival_time) = CURRENT_DATE";
    else if (period === "week")
      dateFilter = "ev.arrival_time >= NOW() - INTERVAL '7 days'";
    else dateFilter = "ev.arrival_time >= NOW() - INTERVAL '30 days'";

    const result = await pool.query(`
      SELECT
        ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(c.started_at, NOW()) - ev.arrival_time))/60)) AS avg_wait_time,
        ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(c.ended_at, NOW()) - c.started_at))/60)) AS avg_treatment_time,
        ROUND(COUNT(ev.id)::NUMERIC / GREATEST(EXTRACT(EPOCH FROM (MAX(ev.arrival_time) - MIN(ev.arrival_time)))/3600, 1), 2) AS patients_per_hour,
        ROUND(AVG(CASE WHEN nt.ai_accepted = TRUE THEN 100 ELSE 0 END), 1) AS triage_accuracy
      FROM emergency_visits ev
      JOIN patients p ON p.id = ev.patient_id
      LEFT JOIN consultations c ON c.visit_id = ev.id
      LEFT JOIN nurse_triage nt ON nt.visit_id = ev.id
      WHERE ${dateFilter}
        AND p.is_active = TRUE
        AND COALESCE(p.is_deleted, FALSE) = FALSE
    `);

    ok(
      res,
      {
        period,
        average_wait_time: parseInt(result.rows[0].avg_wait_time) || 0,
        average_treatment_time:
          parseInt(result.rows[0].avg_treatment_time) || 0,
        patients_per_hour: parseFloat(result.rows[0].patients_per_hour) || 0,
        triage_accuracy: parseFloat(result.rows[0].triage_accuracy) || 0,
      },
      "Performance metrics retrieved.",
    );
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 41 – Get Zone Statistics
// GET /api/dashboard/zone/:zoneId
// ─────────────────────────────────────────────
router.get("/zone/:zoneId", authenticate, async (req, res) => {
  try {
    const { zoneId } = req.params;

    const [zoneInfo, stats, staff] = await Promise.all([
      pool.query("SELECT * FROM zones WHERE id = $1", [zoneId]),
      pool.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE ev.departure_time IS NULL) AS active_patients,
          COUNT(*) FILTER (WHERE DATE(ev.arrival_time) = CURRENT_DATE) AS today_total,
          ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(ev.departure_time, NOW()) - ev.arrival_time))/60)) AS avg_stay_minutes,
          COUNT(r.id) FILTER (WHERE r.status = 'available') AS available_resources
        FROM emergency_visits ev
        JOIN patients p ON p.id = ev.patient_id
        LEFT JOIN resources r ON r.zone_id = ev.zone_id
        WHERE ev.zone_id = $1
          AND p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
      `,
        [zoneId],
      ),
      pool.query(
        `
        SELECT u.first_name, u.last_name, u.is_available,
               ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
        FROM users u
        LEFT JOIN user_roles ur ON ur.user_id = u.id
        LEFT JOIN roles r ON r.id = ur.role_id
        WHERE u.current_zone_id = $1 AND u.is_active = TRUE
        GROUP BY u.id
      `,
        [zoneId],
      ),
    ]);

    if (zoneInfo.rows.length === 0)
      return fail(res, "Zone not found.", "NOT_FOUND", 404);

    ok(
      res,
      {
        zone: zoneInfo.rows[0],
        statistics: stats.rows[0],
        staff: staff.rows,
      },
      "Zone statistics retrieved.",
    );
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

// ─────────────────────────────────────────────
// API 69 – Get Live Dashboard
// GET /api/dashboard/live
// ─────────────────────────────────────────────
router.get("/live", authenticate, async (req, res) => {
  try {
    // Aggregate all live data in one shot (SSE/WebSocket upgrade can be done on top)
    const [stats, saturation, queue] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE DATE(ev.arrival_time) = CURRENT_DATE) AS today_patients,
          COUNT(*) FILTER (WHERE ev.departure_time IS NULL AND ev.status != 'discharged') AS active_visits
        FROM emergency_visits ev
        JOIN patients p ON p.id = ev.patient_id
        WHERE p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
      `),
      pool.query(`
        SELECT z.name, z.capacity,
               COUNT(ev.id) FILTER (
                 WHERE ev.departure_time IS NULL
                   AND p.is_active = TRUE
                   AND COALESCE(p.is_deleted, FALSE) = FALSE
               ) AS current
        FROM zones z
        LEFT JOIN emergency_visits ev ON ev.zone_id = z.id
        LEFT JOIN patients p ON p.id = ev.patient_id
        GROUP BY z.id ORDER BY z.id
      `),
      pool.query(`
        SELECT q.priority, COUNT(*) AS count
        FROM queue q
        JOIN emergency_visits ev ON ev.id = q.visit_id
        JOIN patients p ON p.id = ev.patient_id
        WHERE q.called_at IS NULL
          AND p.is_active = TRUE
          AND COALESCE(p.is_deleted, FALSE) = FALSE
        GROUP BY q.priority ORDER BY q.priority
      `),
    ]);

    ok(
      res,
      {
        timestamp: new Date().toISOString(),
        visits: stats.rows[0],
        saturation: saturation.rows,
        queue_by_priority: queue.rows,
      },
      "Live dashboard data retrieved.",
    );
  } catch (error) {
    fail(res, error.message, "SERVER_ERROR", 500);
  }
});

module.exports = router;
