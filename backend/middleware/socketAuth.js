/**
 * middleware/socketAuth.js
 * Authenticates Socket.IO connections using the JWT token
 * passed in socket.handshake.auth.token.
 */
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';

/**
 * Socket.IO middleware — rejects connections without a valid JWT.
 * On success, attaches `socket.user` (same shape as `req.user`).
 */
async function socketAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('SOCKET_AUTH_REQUIRED'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return next(new Error(err.name === 'TokenExpiredError' ? 'SOCKET_TOKEN_EXPIRED' : 'SOCKET_INVALID_TOKEN'));
    }

    const result = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.is_active, u.is_available,
              ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = $1 AND u.is_active = TRUE
       GROUP BY u.id`,
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return next(new Error('SOCKET_USER_NOT_FOUND'));
    }

    socket.user = result.rows[0];
    next();
  } catch (err) {
    console.error('[Socket.IO] Auth error:', err.message);
    next(new Error('SOCKET_AUTH_ERROR'));
  }
}

module.exports = socketAuth;
