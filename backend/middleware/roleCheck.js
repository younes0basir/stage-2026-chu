/**
 * Role-based access control middleware factory.
 * Usage: requireRole('Admin', 'Doctor')
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required.',
        code: 'AUTH_REQUIRED',
        timestamp: new Date().toISOString()
      });
    }

    const userRoles = req.user.roles || [];
    const hasRole = allowedRoles.some(role => userRoles.includes(role));

    if (!hasRole) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Required roles: ${allowedRoles.join(', ')}.`,
        code: 'INSUFFICIENT_ROLE',
        timestamp: new Date().toISOString()
      });
    }

    next();
  };
}

module.exports = { requireRole };
