const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const crypto = require('crypto');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Notification = require('../models/Notification');
const Payment = require('../models/Payment');
const DeliveryOtp = require('../models/DeliveryOtp');
const {
  OTP_TTL_MS,
  MAX_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  generateOtp,
  hashOtp,
  safeEqual,
  sendOtpEmail,
} = require('../utils/otpService');
const {
  issuePaymentAcknowledgement,
  issueDeliveryAcknowledgements,
} = require('../utils/acknowledgementService');

const ONLINE_METHODS = ['UPI', 'Card', 'NetBanking', 'Wallet'];
const ACTIVE_STATUSES = ['Awaiting Payment', 'Pending Confirmation', 'Seller Confirmed', 'Admin Approved', 'Processing', 'Shipped', 'Out for Delivery'];
const CLOSED_STATUSES = ['Cancelled', 'Rejected', 'Returned'];

const notify = async (userId, type, message, link) => {
  try {
    await Notification.create({ user: userId, type, message, link });
  } catch (err) {
    // Notifications must never break the main order flow.
    console.error('Notification error:', err.message);
  }
};

// Puts stock back on the shelf for a set of order items (used on rollback,
// rejection, cancellation, or return).
const restockItems = async (items) => {
  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product) continue;
    product.stock += item.quantity;
    if (product.status === 'sold' && product.stock > 0) product.status = 'available';
    await product.save();
  }
};

// Issues a (partial) refund against an order's captured payment. Used when
// items are rejected after the buyer has already paid, or when a paid order is
// cancelled outright.
const refundAgainstOrder = async (order, amount, reason) => {
  if (amount <= 0) return null;
  const payment = await Payment.findOne({ order: order._id, status: { $in: ['Paid', 'Refunded'] } });
  if (!payment) return null;

  const alreadyRefunded = payment.refund && payment.refund.amount ? payment.refund.amount : 0;
  const refundTotal = Math.min(payment.amount, alreadyRefunded + amount);

  payment.refund = {
    refundId: payment.refund?.refundId || `fpay_rfnd_${crypto.randomBytes(6).toString('hex')}`,
    amount: refundTotal,
    reason,
    at: new Date(),
  };
  if (refundTotal >= payment.amount) payment.status = 'Refunded';
  await payment.save();

  order.paymentStatus = refundTotal >= payment.amount ? 'Refunded' : order.paymentStatus;
  order.pushHistory(order.orderStatus, `₹${amount} refunded to the buyer (${reason}).`);
  await notify(order.buyer, `₹${amount} has been refunded for your order.`, '/dashboard/orders');
  return payment;
};

// @desc    Create new order (checkout) with atomic, per-item stock checks
// @route   POST /api/orders
// @access  Private
const createOrder = asyncHandler(async (req, res) => {
  const { items, shippingAddress, paymentMethod } = req.body;

  if (!items || items.length === 0) {
    res.status(400);
    throw new Error('No order items provided');
  }
  if (!shippingAddress || !shippingAddress.line1 || !shippingAddress.city || !shippingAddress.pincode || !shippingAddress.phone) {
    res.status(400);
    throw new Error('A complete shipping address (line1, city, pincode, phone) is required');
  }

  let itemsTotal = 0;
  const orderItems = [];
  const decremented = []; // for rollback on partial failure

  try {
    for (const item of items) {
      const quantity = Number(item.quantity) || 1;

      if (!mongoose.isValidObjectId(item.productId)) {
        res.status(400);
        throw new Error('Invalid product reference in cart');
      }
      if (quantity < 1) {
        res.status(400);
        throw new Error('Quantity must be at least 1');
      }

      // Atomic check-and-decrement: only succeeds if the product is still
      // available AND has enough stock. This prevents overselling when two
      // buyers check out the same limited-stock product at the same time.
      const product = await Product.findOneAndUpdate(
        { _id: item.productId, status: 'available', stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );

      if (!product) {
        const existing = await Product.findById(item.productId);
        if (!existing) {
          res.status(404);
          throw new Error('One of the products in your cart no longer exists');
        }
        if (existing.status !== 'available') {
          res.status(409);
          throw new Error(`"${existing.title}" is no longer available for sale`);
        }
        res.status(409);
        throw new Error(
          `Insufficient stock for "${existing.title}" — only ${existing.stock} left, but ${quantity} requested`
        );
      }

      decremented.push({ product: product._id, quantity });

      if (product.stock === 0) {
        product.status = 'sold';
        await product.save();
      }

      itemsTotal += product.price * quantity;
      orderItems.push({
        product: product._id,
        seller: product.seller,
        title: product.title,
        brand: product.brand,
        packLabel: product.packSize ? `${product.packSize} ${product.unit}` : product.unit,
        price: product.price,
        quantity,
        sellerStatus: 'Pending',
      });
    }
  } catch (err) {
    // Roll back any stock we already decremented before the failure.
    if (decremented.length) await restockItems(decremented);
    throw err;
  }

  const shippingFee = itemsTotal > 500 ? 0 : 40;
  const totalAmount = itemsTotal + shippingFee;

  const method = paymentMethod || 'COD';
  const isOnline = ONLINE_METHODS.includes(method);

  const order = new Order({
    buyer: req.user._id,
    items: orderItems,
    shippingAddress,
    paymentMethod: method,
    paymentStatus: 'Unpaid',
    itemsTotal,
    shippingFee,
    totalAmount,
    orderStatus: isOnline ? 'Awaiting Payment' : 'Pending Confirmation',
  });

  if (isOnline) {
    // Online orders are parked until the money is actually captured, so a
    // seller is never asked to pack groceries for an unpaid basket.
    order.pushHistory('Awaiting Payment', `Order created. Waiting for ₹${totalAmount} to be paid via ${method}.`);
  } else {
    order.pushHistory('Pending Confirmation', 'Order placed (Cash on Delivery). Waiting for seller(s) to confirm availability.');
  }
  await order.save();

  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });

  // Sellers are only pulled in once the order is payable/paid.
  if (!isOnline) {
    const sellerIds = [...new Set(orderItems.map((i) => i.seller.toString()))];
    await Promise.all(
      sellerIds.map((sellerId) =>
        notify(sellerId, 'order', `New grocery order received. Please confirm item availability.`, `/seller/orders`)
      )
    );
  }

  res.status(201).json({ success: true, requiresPayment: isOnline, data: order });
});

// @desc  Get logged-in user's orders
// @route GET /api/orders/my-orders
const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ buyer: req.user._id }).sort('-createdAt');
  res.json({ success: true, count: orders.length, data: orders });
});

// @desc  Get orders that contain items belonging to the logged-in seller
// @route GET /api/orders/seller-orders
// @access Private (seller/admin)
const getSellerOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ 'items.seller': req.user._id })
    .populate('buyer', 'name email')
    .sort('-createdAt');

  // Trim to just this seller's own line items so a seller never sees what
  // another seller is selling within a shared order, only the shared
  // shipping/order-level info they need to fulfil their part.
  const scoped = orders.map((o) => {
    const obj = o.toObject();
    obj.items = obj.items.filter((i) => i.seller.toString() === req.user._id.toString());
    return obj;
  });

  res.json({ success: true, count: scoped.length, data: scoped });
});

// @desc  Get single order
// @route GET /api/orders/:id
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('buyer', 'name email');

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const isBuyer = order.buyer._id.toString() === req.user._id.toString();
  const isInvolvedSeller = order.items.some((i) => i.seller.toString() === req.user._id.toString());
  const isAdmin = req.user.role === 'admin';

  if (!isBuyer && !isInvolvedSeller && !isAdmin) {
    res.status(403);
    throw new Error('Not authorized to view this order');
  }

  res.json({ success: true, data: order });
});

// @desc  Lightweight order tracking (status timeline only)
// @route GET /api/orders/:id/track
const trackOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const isBuyer = order.buyer.toString() === req.user._id.toString();
  const isInvolvedSeller = order.items.some((i) => i.seller.toString() === req.user._id.toString());
  const isAdmin = req.user.role === 'admin';
  if (!isBuyer && !isInvolvedSeller && !isAdmin) {
    res.status(403);
    throw new Error('Not authorized to track this order');
  }

  res.json({
    success: true,
    data: {
      _id: order._id,
      orderStatus: order.orderStatus,
      trackingNumber: order.trackingNumber,
      courier: order.courier,
      estimatedDelivery: order.estimatedDelivery,
      statusHistory: order.statusHistory,
    },
  });
});

// @desc  Public tracking lookup by tracking number (no order details leaked)
// @route GET /api/orders/track/:trackingNumber
// @access Public
const trackByNumber = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ trackingNumber: req.params.trackingNumber });
  if (!order) {
    res.status(404);
    throw new Error('No order found with this tracking number');
  }

  res.json({
    success: true,
    data: {
      trackingNumber: order.trackingNumber,
      orderStatus: order.orderStatus,
      courier: order.courier,
      estimatedDelivery: order.estimatedDelivery,
      statusHistory: order.statusHistory.map((h) => ({
        status: h.status,
        location: h.location,
        changedAt: h.changedAt,
      })),
    },
  });
});

// @desc  Seller confirms or rejects their line item(s) within an order
// @route PUT /api/orders/:id/seller-action
// @body  { productId, action: 'confirm' | 'reject', note }
// @access Private (seller/admin)
const sellerActionOnItem = asyncHandler(async (req, res) => {
  const { productId, action, note } = req.body;

  if (!['confirm', 'reject'].includes(action)) {
    res.status(400);
    throw new Error("Action must be 'confirm' or 'reject'");
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (order.orderStatus !== 'Pending Confirmation') {
    res.status(400);
    throw new Error(`This order is past the seller-confirmation stage (current status: ${order.orderStatus})`);
  }

  const item = order.items.find(
    (i) => i.product.toString() === productId && i.seller.toString() === req.user._id.toString()
  );
  if (!item) {
    res.status(404);
    throw new Error('This item was not found in the order, or does not belong to you');
  }
  if (item.sellerStatus !== 'Pending') {
    res.status(400);
    throw new Error(`You already ${item.sellerStatus.toLowerCase()} this item`);
  }

  item.sellerStatus = action === 'confirm' ? 'Confirmed' : 'Rejected';
  item.sellerActionAt = new Date();
  item.sellerNote = note;

  if (action === 'reject') {
    // Give the stock back immediately since this seller can't fulfil it.
    await restockItems([{ product: item.product, quantity: item.quantity }]);

    // Recompute totals so the buyer is never charged for an item that was
    // rejected — only the still-active (non-rejected) items count.
    const previousTotal = order.totalAmount;
    const activeItems = order.items.filter((i) => i.sellerStatus !== 'Rejected');
    order.itemsTotal = activeItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    order.shippingFee = order.itemsTotal > 500 || order.itemsTotal === 0 ? 0 : 40;
    order.totalAmount = order.itemsTotal + order.shippingFee;

    // The buyer already paid the full basket online — return the difference.
    if (order.paymentStatus === 'Paid' && previousTotal > order.totalAmount) {
      await refundAgainstOrder(order, previousTotal - order.totalAmount, `Item unavailable: ${item.title}`);
    }
  }

  const allDecided = order.recomputeSellerConfirmation();

  order.pushHistory(
    'Pending Confirmation',
    `${item.title} × ${item.quantity} was ${item.sellerStatus.toLowerCase()} by the seller${item.sellerNote ? ` ("${item.sellerNote}")` : ''}.`
  );

  if (allDecided) {
    if (order.sellerConfirmation.status === 'Rejected') {
      order.orderStatus = 'Rejected';
      order.pushHistory('Rejected', 'All sellers rejected their items. Order cancelled automatically.');
      await notify(order.buyer, 'order', 'Your order was rejected by the seller(s) and has been cancelled.', `/dashboard/orders`);
    } else {
      order.orderStatus = 'Seller Confirmed';
      order.pushHistory('Seller Confirmed', 'All sellers responded. Waiting for admin approval.');
      await notify(order.buyer, 'order', 'Seller(s) confirmed your order. Waiting for admin approval.', `/dashboard/orders`);
    }
  }

  await order.save();
  res.json({ success: true, data: order });
});

// @desc  Admin approves or rejects an order that has been seller-confirmed
// @route PUT /api/orders/:id/admin-approve
// @body  { action: 'approve' | 'reject', note }
// @access Private (admin)
const adminApproveOrder = asyncHandler(async (req, res) => {
  const { action, note } = req.body;
  if (!['approve', 'reject'].includes(action)) {
    res.status(400);
    throw new Error("Action must be 'approve' or 'reject'");
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (order.orderStatus !== 'Seller Confirmed') {
    res.status(400);
    throw new Error(`Order must be seller-confirmed before admin approval (current status: ${order.orderStatus})`);
  }

  order.adminApproval = {
    status: action === 'approve' ? 'Approved' : 'Rejected',
    by: req.user._id,
    at: new Date(),
    note,
  };

  if (action === 'approve') {
    order.orderStatus = 'Admin Approved';
    order.pushHistory('Admin Approved', note || 'Order approved by admin and will now be processed.');
    // Move straight into processing so the seller(s) know to pack the item(s).
    order.orderStatus = 'Processing';
    order.pushHistory('Processing', 'Order is being prepared for shipment.');
    await notify(order.buyer, 'order', 'Your order has been approved and is now being processed.', `/dashboard/orders`);
  } else {
    order.orderStatus = 'Rejected';
    order.pushHistory('Rejected', note || 'Order rejected by admin.');
    // Only the still-confirmed items had stock held against them — restock those.
    const confirmedItems = order.items.filter((i) => i.sellerStatus === 'Confirmed');
    await restockItems(confirmedItems);
    if (order.paymentStatus === 'Paid') {
      await refundAgainstOrder(order, order.totalAmount, 'Order rejected by admin');
    }
    await notify(order.buyer, 'order', `Your order was rejected by admin${note ? `: ${note}` : '.'}`, `/dashboard/orders`);
  }

  await order.save();
  res.json({ success: true, data: order });
});

// Marks money/goods as settled once delivery has been confirmed with the OTP.
const completeDelivery = async (order) => {
  // Cash on Delivery: the money changes hands at the doorstep, so this is
  // the moment the payment record and its receipt are created.
  if (order.paymentMethod === 'COD' && order.paymentStatus !== 'Paid') {
    const codPayment = new Payment({
      order: order._id,
      buyer: order.buyer,
      method: 'COD',
      amount: order.totalAmount,
      gateway: 'Cash',
      status: 'Paid',
      paidAt: new Date(),
    });
    codPayment.generateReceiptNumber();
    await codPayment.save();

    order.payment = codPayment._id;
    order.paymentStatus = 'Paid';
    order.paymentResult = {
      id: codPayment._id.toString(),
      status: 'Paid',
      method: 'COD',
      receiptNumber: codPayment.receiptNumber,
      updateTime: codPayment.paidAt.toISOString(),
    };
    await issuePaymentAcknowledgement(order, codPayment);
  }

  order.isPaid = true;
  order.paidAt = order.paidAt || new Date();

  // Goods have changed hands: issue the sale acknowledgement(s) to the
  // seller(s) and the purchase acknowledgement to the buyer.
  await issueDeliveryAcknowledgements(order);
};

// Creates a fresh OTP for the order, stores its hash, and tells the buyer
// (in-app notification + e-mail). Returns { otp, emailSent }.
const issueDeliveryOtp = async (order) => {
  const otp = generateOtp();
  await DeliveryOtp.findOneAndUpdate(
    { order: order._id },
    {
      order: order._id,
      hash: hashOtp(order._id, otp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
      attempts: 0,
      sentAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const ref = String(order._id).slice(-6).toUpperCase();
  await notify(
    order.buyer,
    'order',
    `Your order #${ref} is out for delivery. Delivery OTP: ${otp}. Share it with the delivery person only when you receive your order.`,
    '/dashboard/orders'
  );

  let emailSent = false;
  try {
    const User = require('../models/User');
    const buyer = await User.findById(order.buyer);
    emailSent = await sendOtpEmail(buyer && buyer.email, otp, ref);
  } catch (err) {
    console.error('OTP email lookup error:', err.message);
  }

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[DELIVERY OTP] order #${ref}: ${otp}`);
  }
  return { otp, emailSent };
};

const assertCanHandleDelivery = (order, user, res) => {
  const involved = order.items.some((i) => i.seller.toString() === user._id.toString());
  if (user.role !== 'admin' && !involved) {
    res.status(403);
    throw new Error('Not authorized for this order');
  }
};

const SHIPPING_STAGE_ORDER = ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

// @desc  Update shipment tracking (courier, location, stage)
// @route PUT /api/orders/:id/tracking
// @body  { status, location, note, courier, estimatedDelivery }
// @access Private (seller of an item in the order, or admin)
const updateTracking = asyncHandler(async (req, res) => {
  const { status, location, note, courier, estimatedDelivery } = req.body;
  let sendOtpAfterSave = false;

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const isInvolvedSeller = order.items.some((i) => i.seller.toString() === req.user._id.toString());
  if (req.user.role !== 'admin' && !isInvolvedSeller) {
    res.status(403);
    throw new Error('Not authorized to update tracking for this order');
  }

  if (CLOSED_STATUSES.includes(order.orderStatus)) {
    res.status(400);
    throw new Error(`Cannot update tracking on a ${order.orderStatus.toLowerCase()} order`);
  }
  if (!SHIPPING_STAGE_ORDER.includes(order.orderStatus) && order.orderStatus !== 'Admin Approved') {
    res.status(400);
    throw new Error('Order must be admin-approved before shipment tracking can begin');
  }
  if (status && !SHIPPING_STAGE_ORDER.includes(status)) {
    res.status(400);
    throw new Error(`Status must be one of: ${SHIPPING_STAGE_ORDER.join(', ')}`);
  }

  // Delivery can only be completed by verifying the buyer's OTP.
  if (status === 'Delivered' && order.orderStatus !== 'Delivered') {
    res.status(400);
    throw new Error('Delivery must be completed by verifying the delivery OTP sent to the buyer');
  }

  // Don't allow the shipment stage to go backwards by mistake.
  if (status) {
    const currentIdx = SHIPPING_STAGE_ORDER.indexOf(order.orderStatus);
    const nextIdx = SHIPPING_STAGE_ORDER.indexOf(status);
    if (nextIdx < currentIdx) {
      res.status(400);
      throw new Error(`Cannot move order backwards from "${order.orderStatus}" to "${status}"`);
    }
    if (status === 'Out for Delivery' && order.orderStatus !== 'Out for Delivery') sendOtpAfterSave = true;
    order.orderStatus = status;
  }

  if (courier) order.courier = courier;
  if (estimatedDelivery) order.estimatedDelivery = new Date(estimatedDelivery);
  if (!order.trackingNumber) order.generateTrackingNumber();

  order.pushHistory(status || order.orderStatus, note, location);

  await order.save();

  let otpInfo = {};
  if (status && status !== 'Out for Delivery') {
    await notify(order.buyer, 'order', `Your order is now "${status}".`, `/dashboard/orders`);
  }
  if (sendOtpAfterSave) {
    const { otp, emailSent } = await issueDeliveryOtp(order);
    otpInfo = { otpSent: true, emailSent };
    if (process.env.DELIVERY_OTP_DEBUG === 'true') otpInfo.devOtp = otp;
  }

  res.json({ success: true, data: order, ...otpInfo });
});

// @desc  (Re)send the delivery OTP to the buyer
// @route POST /api/orders/:id/delivery-otp
// @access Private (seller of an item in the order, or admin)
const sendDeliveryOtp = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }
  assertCanHandleDelivery(order, req.user, res);
  if (order.orderStatus !== 'Out for Delivery') {
    res.status(400);
    throw new Error('The delivery OTP can only be sent while the order is "Out for Delivery"');
  }

  const existing = await DeliveryOtp.findOne({ order: order._id });
  if (existing && Date.now() - existing.sentAt.getTime() < RESEND_COOLDOWN_MS) {
    res.status(429);
    throw new Error('Please wait 30 seconds before requesting another OTP');
  }

  const { otp, emailSent } = await issueDeliveryOtp(order);
  const body = {
    success: true,
    message: 'Delivery OTP sent to the buyer',
    emailSent,
  };
  if (process.env.DELIVERY_OTP_DEBUG === 'true') body.devOtp = otp;
  res.json(body);
});

// @desc  Verify the OTP and mark the order as delivered
// @route POST /api/orders/:id/verify-delivery
// @body  { otp, location }
// @access Private (seller of an item in the order, or admin)
const verifyDeliveryOtp = asyncHandler(async (req, res) => {
  const { otp, location } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }
  assertCanHandleDelivery(order, req.user, res);

  if (order.orderStatus === 'Delivered') {
    res.status(400);
    throw new Error('This order is already delivered');
  }
  if (order.orderStatus !== 'Out for Delivery') {
    res.status(400);
    throw new Error('Order must be "Out for Delivery" before the OTP can be verified');
  }
  if (!otp || !/^\d{6}$/.test(String(otp).trim())) {
    res.status(400);
    throw new Error('Enter the 6-digit OTP');
  }

  const record = await DeliveryOtp.findOne({ order: order._id });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    res.status(400);
    throw new Error('OTP expired or not sent. Please resend the OTP.');
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    res.status(429);
    throw new Error('Too many wrong attempts. Please resend a new OTP.');
  }

  if (!safeEqual(record.hash, hashOtp(order._id, String(otp).trim()))) {
    record.attempts += 1;
    await record.save();
    res.status(400);
    throw new Error(`Incorrect OTP. ${Math.max(MAX_ATTEMPTS - record.attempts, 0)} attempts left.`);
  }

  order.orderStatus = 'Delivered';
  order.pushHistory('Delivered', 'Delivery confirmed with buyer OTP', location);
  await completeDelivery(order);
  await order.save();
  await DeliveryOtp.deleteOne({ _id: record._id });

  await notify(
    order.buyer,
    'order',
    'Congratulations! Your order has been delivered successfully.',
    '/dashboard/orders'
  );

  res.json({
    success: true,
    message: 'Congratulations! Order delivered successfully.',
    data: order,
  });
});

// @desc  Buyer confirms they received the order (after it is Delivered)
// @route PUT /api/orders/:id/confirm-receipt
// @body  { note }
// @access Private (the buyer who placed the order)
const confirmReceipt = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }
  if (order.buyer.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Only the buyer can confirm receipt of this order');
  }
  if (order.orderStatus !== 'Delivered') {
    res.status(400);
    throw new Error('You can confirm receipt only after the order is delivered');
  }
  if (order.buyerConfirmation && order.buyerConfirmation.confirmed) {
    res.status(400);
    throw new Error('You have already confirmed receipt of this order');
  }

  const note = req.body.note ? String(req.body.note).slice(0, 300) : undefined;
  order.buyerConfirmation = { confirmed: true, at: new Date(), note };
  order.pushHistory('Buyer Confirmed', note || 'Buyer confirmed the order was received');
  await order.save();

  const ref = String(order._id).slice(-6).toUpperCase();
  const sellerIds = [...new Set(order.items.map((i) => i.seller.toString()))];
  for (const sellerId of sellerIds) {
    await notify(sellerId, 'order', `The buyer confirmed receipt of order #${ref}.`, '/seller/orders');
  }

  res.json({ success: true, message: 'Thank you! Receipt confirmed.', data: order });
});

// @desc  Buyer cancels their own order (only while it hasn't shipped yet)
// @route PUT /api/orders/:id/cancel
// @body  { reason }
const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const isBuyer = order.buyer.toString() === req.user._id.toString();
  if (!isBuyer && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to cancel this order');
  }

  const cancellableStatuses = ['Pending Confirmation', 'Seller Confirmed', 'Admin Approved', 'Processing'];
  if (!cancellableStatuses.includes(order.orderStatus)) {
    res.status(400);
    throw new Error(`Order can no longer be cancelled (current status: ${order.orderStatus})`);
  }

  // Restock whatever items hadn't already been rejected/restocked.
  const itemsToRestock = order.items.filter((i) => i.sellerStatus !== 'Rejected');
  await restockItems(itemsToRestock);

  if (order.paymentStatus === 'Paid') {
    await refundAgainstOrder(order, order.totalAmount, req.body.reason || 'Order cancelled by buyer');
  }

  order.orderStatus = 'Cancelled';
  order.cancelReason = req.body.reason;
  order.cancelledBy = req.user._id;
  order.pushHistory('Cancelled', req.body.reason || 'Order cancelled.');
  await order.save();

  const sellerIds = [...new Set(order.items.map((i) => i.seller.toString()))];
  await Promise.all(sellerIds.map((s) => notify(s, 'order', 'An order was cancelled by the buyer.', `/seller/orders`)));

  res.json({ success: true, data: order });
});

// @desc  Get all orders (admin), optionally filtered by status
// @route GET /api/orders
const getAllOrders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.orderStatus = req.query.status;
  const orders = await Order.find(filter).populate('buyer', 'name email').sort('-createdAt');
  res.json({ success: true, count: orders.length, data: orders });
});

module.exports = {
  createOrder,
  getMyOrders,
  getSellerOrders,
  getOrderById,
  trackOrder,
  trackByNumber,
  sellerActionOnItem,
  adminApproveOrder,
  updateTracking,
  sendDeliveryOtp,
  verifyDeliveryOtp,
  confirmReceipt,
  cancelOrder,
  getAllOrders,
};
