const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');
const User = require('../models/User');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  const userExists = await User.findOne({ email: String(email || '').toLowerCase().trim() });
  if (userExists) {
    res.status(400);
    throw new Error('User already exists with this email');
  }

  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: role === 'seller' ? 'seller' : 'buyer',
  });

  res.status(201).json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id),
    },
  });
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  if (user.isBlocked) {
    res.status(403);
    throw new Error('Your account has been blocked. Contact support.');
  }

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id),
    },
  });
});

// @desc    Get logged-in user profile
// @route   GET /api/auth/profile
// @access  Private
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ success: true, data: user });
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.name = req.body.name || user.name;
  user.phone = req.body.phone || user.phone;
  if (req.body.password) user.password = req.body.password;

  const updatedUser = await user.save();
  res.json({
    success: true,
    data: {
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
    },
  });
});

// @desc    Admin-only login (rejects buyers and sellers)
// @route   POST /api/auth/admin/login
// @access  Public
const adminLogin = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const { password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid admin email or password');
  }
  if (user.role !== 'admin') {
    res.status(403);
    throw new Error('This account does not have admin access');
  }
  if (user.isBlocked) {
    res.status(403);
    throw new Error('Your account has been blocked.');
  }

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id),
    },
  });
});

// @desc    Admin registration (needs the secret ADMIN_REGISTRATION_KEY from .env)
// @route   POST /api/auth/admin/register
// @access  Public, but protected by the admin key
const adminRegister = asyncHandler(async (req, res) => {
  const { name, password, phone, adminKey } = req.body;
  const email = String(req.body.email || '').toLowerCase().trim();
  const serverKey = process.env.ADMIN_REGISTRATION_KEY;

  if (!serverKey) {
    res.status(403);
    throw new Error('Admin registration is disabled. Set ADMIN_REGISTRATION_KEY in backend/.env');
  }

  const a = Buffer.from(String(adminKey || ''));
  const b = Buffer.from(serverKey);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(403);
    throw new Error('Invalid admin registration key');
  }

  if (!name || !email || !password || String(password).length < 6) {
    res.status(400);
    throw new Error('Name, email and a password of at least 6 characters are required');
  }
  if (await User.findOne({ email })) {
    res.status(400);
    throw new Error('An account with this email already exists');
  }

  const user = await User.create({ name, email, password, phone, role: 'admin', isVerified: true });

  res.status(201).json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id),
    },
  });
});

module.exports = { registerUser, loginUser, adminLogin, adminRegister, getProfile, updateProfile };
