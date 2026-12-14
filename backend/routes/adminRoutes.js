const express = require('express');
const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect, authorize('admin'));

const ROLES = ['buyer', 'seller', 'admin'];
const isSelf = (req, id) => String(req.user._id) === String(id);

const findUserOr404 = async (id, res) => {
  const user = await User.findById(id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  return user;
};

// @desc Dashboard stats
// @route GET /api/admin/stats
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [userCount, buyerCount, sellerCount, productCount, orderCount, revenueAgg, pendingApprovalCount] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: 'buyer' }),
        User.countDocuments({ role: 'seller' }),
        Product.countDocuments({ status: 'available' }),
        Order.countDocuments(),
        Order.aggregate([
          { $match: { isPaid: true } },
          { $group: { _id: null, total: { $sum: '$totalAmount' } } },
        ]),
        Order.countDocuments({ orderStatus: 'Seller Confirmed' }),
      ]);

    res.json({
      success: true,
      data: {
        userCount,
        buyerCount,
        sellerCount,
        productCount,
        orderCount,
        totalRevenue: revenueAgg[0]?.total || 0,
        pendingApprovalCount,
      },
    });
  })
);

// @desc List users (optional ?role=buyer|seller|admin & ?search=)
// @route GET /api/admin/users
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (ROLES.includes(req.query.role)) filter.role = req.query.role;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    const users = await User.find(filter).select('-password').sort('-createdAt');
    res.json({ success: true, count: users.length, data: users });
  })
);

// @desc Create a user of any role (buyer / seller / admin)
// @route POST /api/admin/users
router.post(
  '/users',
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, role, shopName } = req.body;
    if (!name || !email || !password || String(password).length < 6) {
      res.status(400);
      throw new Error('Name, email and a password of at least 6 characters are required');
    }
    const cleanEmail = String(email).toLowerCase().trim();
    if (await User.findOne({ email: cleanEmail })) {
      res.status(400);
      throw new Error('A user with this email already exists');
    }
    const user = await User.create({
      name,
      email: cleanEmail,
      password,
      phone,
      role: ROLES.includes(role) ? role : 'buyer',
      isVerified: true,
      ...(role === 'seller' && shopName ? { sellerProfile: { shopName } } : {}),
    });
    const safe = user.toObject();
    delete safe.password;
    res.status(201).json({ success: true, data: safe });
  })
);

// @desc Full detail of one user: their orders (buyer) / listings + orders (seller)
// @route GET /api/admin/users/:id
router.get(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select('-password').populate('wishlist', 'title price images status');
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    const [buyerOrders, products, sellerOrders] = await Promise.all([
      Order.find({ buyer: user._id }).sort('-createdAt'),
      Product.find({ seller: user._id }).sort('-createdAt'),
      Order.find({ 'items.seller': user._id }).populate('buyer', 'name email').sort('-createdAt'),
    ]);

    res.json({
      success: true,
      data: {
        user,
        buyerOrders,
        products,
        sellerOrders,
        summary: {
          ordersPlaced: buyerOrders.length,
          amountSpent: buyerOrders.filter((o) => o.isPaid).reduce((n, o) => n + o.totalAmount, 0),
          listings: products.length,
          activeListings: products.filter((p) => p.status === 'available').length,
          ordersReceived: sellerOrders.length,
        },
      },
    });
  })
);

// @desc Edit a user's name / phone / role / verified flag
// @route PUT /api/admin/users/:id
router.put(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await findUserOr404(req.params.id, res);
    const { name, phone, role, isVerified } = req.body;

    if (role !== undefined) {
      if (!ROLES.includes(role)) {
        res.status(400);
        throw new Error('Invalid role');
      }
      if (isSelf(req, user._id) && role !== 'admin') {
        res.status(400);
        throw new Error('You cannot remove your own admin access');
      }
      user.role = role;
    }
    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (isVerified !== undefined) user.isVerified = !!isVerified;

    await user.save();
    const safe = user.toObject();
    delete safe.password;
    res.json({ success: true, data: safe });
  })
);

// @desc Block / unblock a user
// @route PUT /api/admin/users/:id/block
router.put(
  '/users/:id/block',
  asyncHandler(async (req, res) => {
    const user = await findUserOr404(req.params.id, res);
    if (isSelf(req, user._id) || user.role === 'admin') {
      res.status(400);
      throw new Error('Admin accounts cannot be blocked');
    }
    user.isBlocked = !user.isBlocked;
    await user.save();
    const safe = user.toObject();
    delete safe.password;
    res.json({ success: true, data: safe });
  })
);

// @desc Verify / un-verify a seller
// @route PUT /api/admin/users/:id/verify-seller
router.put(
  '/users/:id/verify-seller',
  asyncHandler(async (req, res) => {
    const user = await findUserOr404(req.params.id, res);
    if (user.role !== 'seller') {
      res.status(400);
      throw new Error('Only seller accounts can be verified');
    }
    user.sellerProfile = user.sellerProfile || {};
    user.sellerProfile.verifiedSeller = !user.sellerProfile.verifiedSeller;
    await user.save();
    const safe = user.toObject();
    delete safe.password;
    res.json({ success: true, data: safe });
  })
);

// @desc Delete a user (only if they have no order history; otherwise block them)
// @route DELETE /api/admin/users/:id
router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await findUserOr404(req.params.id, res);
    if (isSelf(req, user._id) || user.role === 'admin') {
      res.status(400);
      throw new Error('Admin accounts cannot be deleted here');
    }
    const orderCount = await Order.countDocuments({ $or: [{ buyer: user._id }, { 'items.seller': user._id }] });
    if (orderCount > 0) {
      res.status(400);
      throw new Error('This user has order history. Block the account instead of deleting it.');
    }
    await Product.updateMany({ seller: user._id }, { status: 'removed' });
    await Cart.deleteOne({ user: user._id });
    await user.deleteOne();
    res.json({ success: true, message: 'User deleted' });
  })
);

module.exports = router;
