const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const authenticate = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');

const ok = (res, data, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, data, message, timestamp: new Date().toISOString() });

const fail = (res, error, code = 'ERROR', status = 400) =>
  res.status(status).json({ success: false, error, code, timestamp: new Date().toISOString() });

// ─────────────────────────────────────────────
// API 51 – Get Zones
// GET /api/zones
// ─────────────────────────────────────────────
router.get('/zones', authenticate, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM zones ORDER BY id');
    ok(res, result.rows, 'Zones retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 52 – Get Symptoms
// GET /api/symptoms
// ─────────────────────────────────────────────
router.get('/symptoms', authenticate, async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM symptoms';
    const params = [];
    if (category) { params.push(category); query += ` WHERE category = $1`; }
    query += ' ORDER BY category, name';
    const result = await pool.query(query, params);
    ok(res, result.rows, 'Symptoms retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 54 – Create Symptom
// POST /api/symptoms
// ─────────────────────────────────────────────
router.post('/symptoms', authenticate, requireRole('Admin', 'Doctor', 'Nurse'), async (req, res) => {
  try {
    const { name, category } = req.body;
    if (!name) return fail(res, 'name is required.', 'VALIDATION_ERROR');

    const result = await pool.query(
      'INSERT INTO symptoms (name, category) VALUES ($1, $2) RETURNING *',
      [name, category]
    );
    ok(res, result.rows[0], 'Symptom created.', 201);
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 53 – Get Roles
// GET /api/roles
// ─────────────────────────────────────────────
router.get('/roles', authenticate, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roles ORDER BY id');
    ok(res, result.rows, 'Roles retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 65 – Get Audit Logs (Admin only)
// GET /api/audit-logs
// ─────────────────────────────────────────────
router.get('/audit-logs', authenticate, requireRole('Admin'), async (req, res) => {
  try {
    const { start_date, end_date, user_id, action } = req.query;
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const offset = (page - 1) * limit;

    let query = `
      SELECT al.*, u.first_name || ' ' || u.last_name AS user_name
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      WHERE 1=1
    `;
    const params = [];

    if (start_date) { params.push(start_date); query += ` AND al.created_at >= $${params.length}`; }
    if (end_date) { params.push(end_date); query += ` AND al.created_at <= $${params.length}`; }
    if (user_id) { params.push(user_id); query += ` AND al.user_id = $${params.length}`; }
    if (action) { params.push(action); query += ` AND al.action = $${params.length}`; }

    query += ` ORDER BY al.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [dataResult, countResult] = await Promise.all([
      pool.query(query, params),
      // Reuse the same parameterized conditions for the count query — no string interpolation
      pool.query(
        `SELECT COUNT(*) FROM audit_logs WHERE 1=1${start_date ? ` AND created_at >= $1` : ''}${end_date ? ` AND created_at <= $${start_date ? 2 : 1}` : ''}`,
        [start_date, end_date].filter(Boolean)
      )
    ]);

    const total = parseInt(countResult.rows[0].count);
    res.json({
      success: true,
      data: dataResult.rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// Update Zone
// PUT /api/zones/:id
// ─────────────────────────────────────────────
router.put('/zones/:id', authenticate, requireRole('Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, capacity, description } = req.body;

    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) { updates.push(`name = $${idx++}`); params.push(name); }
    if (capacity !== undefined) { updates.push(`capacity = $${idx++}`); params.push(capacity); }
    if (description !== undefined) { updates.push(`description = $${idx++}`); params.push(description); }

    if (updates.length === 0) return fail(res, 'No fields to update.', 'VALIDATION_ERROR');

    params.push(id);
    const result = await pool.query(
      `UPDATE zones SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params
    );

    if (result.rows.length === 0) return fail(res, 'Zone not found.', 'NOT_FOUND', 404);
    ok(res, result.rows[0], 'Zone updated.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// Delete Symptom
// DELETE /api/symptoms/:id
// ─────────────────────────────────────────────
router.delete('/symptoms/:id', authenticate, requireRole('Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM symptoms WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return fail(res, 'Symptom not found.', 'NOT_FOUND', 404);
    ok(res, { id: parseInt(id) }, 'Symptom deleted.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// Update Symptom
// PUT /api/symptoms/:id
// ─────────────────────────────────────────────
router.put('/symptoms/:id', authenticate, requireRole('Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category } = req.body;

    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) { updates.push(`name = $${idx++}`); params.push(name); }
    if (category !== undefined) { updates.push(`category = $${idx++}`); params.push(category); }

    if (updates.length === 0) return fail(res, 'No fields to update.', 'VALIDATION_ERROR');

    params.push(id);
    const result = await pool.query(
      `UPDATE symptoms SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params
    );

    if (result.rows.length === 0) return fail(res, 'Symptom not found.', 'NOT_FOUND', 404);
    ok(res, result.rows[0], 'Symptom updated.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

module.exports = router;
