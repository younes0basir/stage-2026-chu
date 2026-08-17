const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const authenticate = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');

const ok = (res, data, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, data, message, timestamp: new Date().toISOString() });

const fail = (res, error, code = 'ERROR', status = 400) =>
  res.status(status).json({ success: false, error, code, timestamp: new Date().toISOString() });

router.use(authenticate, requireRole('Admin'));

router.get('/', async (req, res) => {
  try {
    const { search, role, is_active } = req.query;
    let query = `
      SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active, u.is_available,
             u.current_zone_id, u.created_at,
             ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id = u.id
      LEFT JOIN roles r ON r.id = ur.role_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`;
    }

    if (role) {
      params.push(role);
      query += ` AND EXISTS (
        SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.id = ur2.role_id
        WHERE ur2.user_id = u.id AND LOWER(r2.name) = LOWER($${params.length})
      )`;
    }

    if (is_active !== undefined) {
      params.push(is_active === 'true');
      query += ` AND u.is_active = $${params.length}`;
    }

    query += ' GROUP BY u.id ORDER BY u.created_at DESC';

    const result = await pool.query(query, params);
    ok(res, result.rows, 'Users retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active, u.is_available,
              u.current_zone_id, u.created_at,
              ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = $1
       GROUP BY u.id`,
      [id]
    );
    if (result.rows.length === 0) return fail(res, 'User not found.', 'NOT_FOUND', 404);
    ok(res, result.rows[0], 'User retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { first_name, last_name, email, phone, is_active } = req.body;

    const updates = [];
    const params = [];
    let idx = 1;

    if (first_name !== undefined) { updates.push(`first_name = $${idx++}`); params.push(first_name); }
    if (last_name !== undefined) { updates.push(`last_name = $${idx++}`); params.push(last_name); }
    if (email !== undefined) { updates.push(`email = $${idx++}`); params.push(email); }
    if (phone !== undefined) { updates.push(`phone = $${idx++}`); params.push(phone); }
    if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); params.push(is_active); }

    if (updates.length === 0) return fail(res, 'No fields to update.', 'VALIDATION_ERROR');

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const result = await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING id, first_name, last_name, email, phone, is_active, is_available, current_zone_id`,
      params
    );

    if (result.rows.length === 0) return fail(res, 'User not found.', 'NOT_FOUND', 404);
    ok(res, result.rows[0], 'User updated.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

module.exports = router;
