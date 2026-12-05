const User = require('../models/userModel');
const jwt = require('jsonwebtoken');

/**
 * POST /api/v1/users/register
 * Register a new contractor or engineer
 */
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role, phone } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        status: 'fail',
        message: 'Name, email, password and role are required',
      });
    }
    const normalizedRole = role.toLowerCase();
    if (!['contractor', 'engineer'].includes(normalizedRole)) {
      return res.status(400).json({ status: 'fail', message: 'Role must be contractor or engineer' });
    }
    if (normalizedRole === 'engineer') {
      const registrationKey = req.get('x-engineer-registration-key');
      if (
        !process.env.ENGINEER_REGISTRATION_KEY ||
        registrationKey !== process.env.ENGINEER_REGISTRATION_KEY
      ) {
        return res.status(403).json({
          status: 'fail',
          message: 'Engineer accounts require an administrator registration key',
        });
      }
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        status: 'error',
        message: 'User with this email already exists',
      });
    }

    const user = new User({
      name,
      email,
      password,
      role: normalizedRole,
      phone,
    });

    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '90d' }
    );

    res.status(201).json({
      status: 'success',
      token,
      data: {
        user: safeUser(user),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/users/login
 * Login user
 */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Email and password are required',
      });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password',
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '90d' }
    );

    res.status(200).json({
      status: 'success',
      token,
      data: {
        user: safeUser(user),
      },
    });
  } catch (err) {
    next(err);
  }
};

function safeUser(user) {
  const result = user.toObject();
  delete result.password;
  return result;
}

/**
 * GET /api/v1/users/me
 * Get current user profile (protected route)
 */
exports.getMe = async (req, res, next) => {
  try {
    // req.user is set by auth middleware
    res.status(200).json({
      status: 'success',
      data: {
        user: safeUser(req.user),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.registerPushToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (
      typeof token !== 'string' ||
      !/^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(token)
    ) {
      return res.status(400).json({ status: 'fail', message: 'A valid Expo push token is required' });
    }

    await User.updateOne({ _id: req.user._id }, { $addToSet: { pushTokens: token } });
    res.status(200).json({ status: 'success' });
  } catch (err) {
    next(err);
  }
};

exports.unregisterPushToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (
      typeof token !== 'string' ||
      !/^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(token)
    ) {
      return res.status(400).json({ status: 'fail', message: 'A valid Expo push token is required' });
    }

    await User.updateOne({ _id: req.user._id }, { $pull: { pushTokens: token } });
    res.status(200).json({ status: 'success' });
  } catch (err) {
    next(err);
  }
};

exports.createTimeProof = async (req, res, next) => {
  try {
    const phoneTime = new Date(req.body.phoneTime);
    if (!req.body.phoneTime || Number.isNaN(phoneTime.getTime())) {
      return res.status(400).json({ status: 'fail', message: 'A valid phoneTime is required' });
    }

    const serverTime = new Date();
    const timeProof = jwt.sign(
      {
        type: 'phone-clock-reference',
        sub: String(req.user._id),
        phoneTime: phoneTime.toISOString(),
        serverTime: serverTime.toISOString(),
      },
      process.env.JWT_SECRET
    );
    res.status(200).json({
      status: 'success',
      data: { timeProof, phoneTime: phoneTime.toISOString(), serverTime: serverTime.toISOString() },
    });
  } catch (err) {
    next(err);
  }
};