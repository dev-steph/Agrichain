// src/middleware/rbac.js
// Role-based access control middleware.
// Usage: router.use(requireRole('FRA_ADMIN', 'SUPER_ADMIN'))

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of: ${roles.join(', ')}.`,
      });
    }
    next();
  };
}

module.exports = { requireRole };
