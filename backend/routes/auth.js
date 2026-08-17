const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const authenticate = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

// Helper: success response
const ok = (res, data, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, data, message, timestamp: new Date().toISOString() });

// Helper: error response
const fail = (res, error, code = 'ERROR', status = 400) =>
  res.status(status).json({ success: false, error, code, timestamp: new Date().toISOString() });

// ─────────────────────────────────────────────
// API 1 – Register User
// POST /api/auth/register
// ─────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { first_name, last_name, email, phone, password, role } = req.body;

    if (!email || !password) return fail(res, 'Email and password are required.', 'VALIDATION_ERROR');

    // Check existing user
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) return fail(res, 'Email already registered.', 'EMAIL_EXISTS', 409);

    const password_hash = await bcrypt.hash(password, 12);
    const userResult = await pool.query(
      `INSERT INTO users (first_name, last_name, email, phone, password_hash)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, first_name, last_name, email, phone, created_at`,
      [first_name, last_name, email, phone, password_hash]
    );
    const user = userResult.rows[0];

    // Assign role if provided — privileged roles (Admin, Doctor, Chief) cannot be
    // self-assigned through the public registration endpoint.
    const PROTECTED_ROLES = ['admin', 'doctor', 'chief'];
    if (role) {
      if (PROTECTED_ROLES.includes(role.toLowerCase())) {
        return fail(res, 'Cannot self-assign a privileged role.', 'FORBIDDEN', 403);
      }
      const roleResult = await pool.query('SELECT id FROM roles WHERE LOWER(name) = LOWER($1)', [role]);
      if (roleResult.rows.length > 0) {
        await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [user.id, roleResult.rows[0].id]);
      }
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    const refreshToken = jwt.sign({ userId: user.id }, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });

    ok(res, { user, token, refresh_token: refreshToken }, 'User registered successfully.', 201);
  } catch (error) {
    console.error('Register error:', error);
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 2 – Login
// POST /api/auth/login
// ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return fail(res, 'Email and password are required.', 'VALIDATION_ERROR');

    const userResult = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.password_hash, u.is_active,
              ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.email = $1
       GROUP BY u.id`,
      [email]
    );

    if (userResult.rows.length === 0) return fail(res, 'Invalid credentials.', 'INVALID_CREDENTIALS', 401);

    const user = userResult.rows[0];
    if (!user.is_active) return fail(res, 'Account is disabled.', 'ACCOUNT_DISABLED', 403);

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return fail(res, 'Invalid credentials.', 'INVALID_CREDENTIALS', 401);

    const { password_hash, ...safeUser } = user;
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    const refreshToken = jwt.sign({ userId: user.id }, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });

    ok(res, { user: safeUser, token, refresh_token: refreshToken }, 'Login successful.');
  } catch (error) {
    console.error('Login error:', error);
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 3 – Get Current User
// GET /api/auth/me
// ─────────────────────────────────────────────
router.get('/me', authenticate, (req, res) => {
  ok(res, req.user, 'Current user retrieved.');
});

// ─────────────────────────────────────────────
// API 4 – Logout
// POST /api/auth/logout
// ─────────────────────────────────────────────
router.post('/logout', authenticate, (req, res) => {
  // JWT is stateless; client should discard the token.
  // Extend with a token blacklist if needed.
  ok(res, null, 'Logged out successfully.');
});

// ─────────────────────────────────────────────
// API 5 – Refresh Token
// POST /api/auth/refresh
// ─────────────────────────────────────────────
router.post('/refresh', async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) return fail(res, 'Refresh token required.', 'VALIDATION_ERROR');

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, JWT_REFRESH_SECRET);
    } catch {
      return fail(res, 'Invalid or expired refresh token.', 'INVALID_TOKEN', 401);
    }

    const token = jwt.sign({ userId: decoded.userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    const newRefreshToken = jwt.sign({ userId: decoded.userId }, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });

    ok(res, { token, refresh_token: newRefreshToken }, 'Token refreshed.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 59 – Assign Role (Admin only)
// POST /api/auth/admin/assign-role
// ─────────────────────────────────────────────
router.post('/admin/assign-role', authenticate, requireRole('Admin'), async (req, res) => {
  try {
    const { user_id, role_id } = req.body;
    if (!user_id || !role_id) return fail(res, 'user_id and role_id are required.', 'VALIDATION_ERROR');

    await pool.query(
      'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [user_id, role_id]
    );

    const result = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email,
              ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = $1
       GROUP BY u.id`,
      [user_id]
    );

    ok(res, result.rows[0], 'Role assigned successfully.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

module.exports = router;
