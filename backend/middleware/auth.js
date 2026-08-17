const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';

/**
 * Authenticate JWT token middleware.
 * Attaches decoded user (with roles) to req.user.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Provide a Bearer token.',
        code: 'AUTH_REQUIRED',
        timestamp: new Date().toISOString()
      });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: 'Token expired.',
          code: 'TOKEN_EXPIRED',
          timestamp: new Date().toISOString()
        });
      }
      return res.status(401).json({
        success: false,
        error: 'Invalid token.',
        code: 'INVALID_TOKEN',
        timestamp: new Date().toISOString()
      });
    }

    // Fetch user with roles from DB
    const userResult = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active,
              u.is_available, u.current_zone_id,
              ARRAY_AGG(r.name) FILTER (WHERE r.name IS NOT NULL) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = $1 AND u.is_active = TRUE
       GROUP BY u.id`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'User not found or inactive.',
        code: 'USER_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    req.user = userResult.rows[0];
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      success: false,
      error: 'Authentication error.',
      code: 'AUTH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
}

module.exports = authenticate;
