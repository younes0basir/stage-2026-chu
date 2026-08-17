const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const authenticate = require('../middleware/auth');

const ok = (res, data, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, data, message, timestamp: new Date().toISOString() });

const fail = (res, error, code = 'ERROR', status = 400) =>
  res.status(status).json({ success: false, error, code, timestamp: new Date().toISOString() });

// ─────────────────────────────────────────────
// API 33 – Get Staff Availability
// GET /api/staff/availability
// ─────────────────────────────────────────────
router.get('/availability', authenticate, async (req, res) => {
  try {
    const { role, zone } = req.query;
    let query = `
      SELECT u.id, u.first_name, u.last_name, u.email, u.phone,
             u.is_available, u.current_zone_id,
             z.name AS current_zone_name,
             ARRAY_AGG(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) AS roles,
             sa.status AS shift_status, sa.started_at AS shift_started
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id = u.id
      LEFT JOIN roles r ON r.id = ur.role_id
      LEFT JOIN zones z ON z.id = u.current_zone_id
      LEFT JOIN staff_availability sa ON sa.user_id = u.id AND sa.ended_at IS NULL
      WHERE u.is_active = TRUE
    `;
    const params = [];
    if (role) {
      params.push(role);
      query += ` AND EXISTS (
        SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.id = ur2.role_id
        WHERE ur2.user_id = u.id AND LOWER(r2.name) = LOWER($${params.length})
      )`;
    }
    if (zone) {
      params.push(`%${zone}%`);
      query += ` AND z.name ILIKE $${params.length}`;
    }
    query += ' GROUP BY u.id, z.name, sa.status, sa.started_at ORDER BY u.last_name';

    const result = await pool.query(query, params);
    ok(res, result.rows, 'Staff availability retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 37 – List Staff
// GET /api/staff
// ─────────────────────────────────────────────
router.get('/', authenticate, async (req, res) => {
  try {
    const { role } = req.query;
    let query = `
      SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_available, u.current_zone_id,
             ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id = u.id
      LEFT JOIN roles r ON r.id = ur.role_id
      WHERE u.is_active = TRUE
    `;
    const params = [];
    if (role) {
      params.push(role);
      query += ` AND EXISTS (
        SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.id = ur2.role_id
        WHERE ur2.user_id = u.id AND LOWER(r2.name) = LOWER($${params.length})
      )`;
    }
    query += ' GROUP BY u.id ORDER BY u.last_name';

    const result = await pool.query(query, params);
    ok(res, result.rows, 'Staff list retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 35 – Staff Check-in
// POST /api/staff/:id/check-in
// ─────────────────────────────────────────────
router.post('/:id/check-in', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { zone_id } = req.body;

    // Close any open shift
    await pool.query(
      'UPDATE staff_availability SET ended_at = NOW() WHERE user_id = $1 AND ended_at IS NULL',
      [id]
    );

    // Open new shift
    const saResult = await pool.query(
      `INSERT INTO staff_availability (user_id, status, started_at)
       VALUES ($1, 'on_duty', NOW()) RETURNING *`,
      [id]
    );

    // Update user availability
    const userResult = await pool.query(
      `UPDATE users SET is_available = TRUE, current_zone_id = $1
       WHERE id = $2 RETURNING id, first_name, last_name, is_available, current_zone_id`,
      [zone_id || null, id]
    );

    ok(res, { ...userResult.rows[0], shift: saResult.rows[0] }, 'Staff checked in.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 36 – Staff Check-out
// POST /api/staff/:id/check-out
// ─────────────────────────────────────────────
router.post('/:id/check-out', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // Close active shift
    await pool.query(
      "UPDATE staff_availability SET ended_at = NOW(), status = 'off_duty' WHERE user_id = $1 AND ended_at IS NULL",
      [id]
    );

    const userResult = await pool.query(
      `UPDATE users SET is_available = FALSE, current_zone_id = NULL
       WHERE id = $1 RETURNING id, first_name, last_name, is_available, current_zone_id`,
      [id]
    );

    ok(res, userResult.rows[0], 'Staff checked out.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 64 – Get Staff Schedule
// GET /api/staff/:id/schedule
// ─────────────────────────────────────────────
router.get('/:id/schedule', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { start_date, end_date } = req.query;
    let query = `SELECT * FROM staff_availability WHERE user_id = $1`;
    const params = [id];

    if (start_date) { params.push(start_date); query += ` AND started_at >= $${params.length}`; }
    if (end_date) { params.push(end_date); query += ` AND started_at <= $${params.length}`; }
    query += ' ORDER BY started_at DESC';

    const result = await pool.query(query, params);
    ok(res, result.rows, 'Staff schedule retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 34 – Update Staff Availability
// PUT /api/staff/:id/availability
// ─────────────────────────────────────────────
router.put('/:id/availability', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_available, current_zone_id } = req.body;

    const result = await pool.query(
      `UPDATE users
       SET is_available      = COALESCE($1, is_available),
           current_zone_id  = COALESCE($2, current_zone_id)
       WHERE id = $3
       RETURNING id, first_name, last_name, is_available, current_zone_id`,
      [is_available, current_zone_id, id]
    );
    if (result.rows.length === 0) return fail(res, 'Staff member not found.', 'NOT_FOUND', 404);
    ok(res, result.rows[0], 'Staff availability updated.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

module.exports = router;
