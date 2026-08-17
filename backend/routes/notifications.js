const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const authenticate = require('../middleware/auth');

const ok = (res, data, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, data, message, timestamp: new Date().toISOString() });

const fail = (res, error, code = 'ERROR', status = 400) =>
  res.status(status).json({ success: false, error, code, timestamp: new Date().toISOString() });

// ─────────────────────────────────────────────
// API 66 – Mark All Notifications as Read (BEFORE /:id routes)
// PUT /api/notifications/read-all
// ─────────────────────────────────────────────
router.put('/read-all', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE notifications SET is_read = TRUE
       WHERE user_id = $1 AND is_read = FALSE
       RETURNING COUNT(*) AS updated`,
      [req.user.id]
    );
    ok(res, { updated: result.rowCount }, 'All notifications marked as read.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 50 – Create Notification
// POST /api/notifications
// ─────────────────────────────────────────────
router.post('/', authenticate, async (req, res) => {
  try {
    const { user_id, title, message, type } = req.body;
    if (!user_id || !title || !message) return fail(res, 'user_id, title and message are required.', 'VALIDATION_ERROR');

    const result = await pool.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [user_id, title, message, type || 'info']
    );
    ok(res, result.rows[0], 'Notification created.', 201);
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 48 – Get User Notifications
// GET /api/notifications
// ─────────────────────────────────────────────
router.get('/', authenticate, async (req, res) => {
  try {
    const { unread_only } = req.query;
    let query = `SELECT * FROM notifications WHERE user_id = $1`;
    if (unread_only === 'true') query += ' AND is_read = FALSE';
    query += ' ORDER BY created_at DESC LIMIT 100';

    const result = await pool.query(query, [req.user.id]);
    ok(res, result.rows, 'Notifications retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 49 – Mark Notification as Read
// PUT /api/notifications/:id/read
// ─────────────────────────────────────────────
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE notifications SET is_read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, req.user.id]
    );
    if (result.rows.length === 0) return fail(res, 'Notification not found.', 'NOT_FOUND', 404);
    ok(res, result.rows[0], 'Notification marked as read.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

module.exports = router;
