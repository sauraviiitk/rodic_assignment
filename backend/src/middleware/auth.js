const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

// Middleware to protect routes - attaches req.user
exports.protect = async (req, res, next) => {
  // 1) Getting token and check if it's there
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      status: 'fail',
      message: 'You are not logged in! Please log in to get access.',
    });
  }

  // 2) Verification token
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);
    if (!user || user.role !== decoded.role) {
      return res.status(401).json({
        status: 'fail',
        message: 'The account for this token no longer exists',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token! Please log in again.',
      });
    }
    next(err);
  }
};

/**
 * Middleware to restrict access to specific roles
 * @param {Array} allowedRoles - Array of roles allowed to access
 */
exports.restrictTo = (...allowedRoles) => {
  return (req, res, next) => {
    // req.user should exist from protect middleware
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to perform this action',
      });
    }
    next();
  };
};