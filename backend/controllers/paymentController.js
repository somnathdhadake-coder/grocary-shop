const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const Notification = require('../models/Notification');
const { issuePaymentAcknowledgement } = require('../utils/acknowledgementService');

const ONLINE_METHODS = Payment.ONLINE_METHODS; // UPI, Card, NetBanking, Wallet
const UPI_PAYEE = process.env.UPI_PAYEE_VPA || 'freshcart@upi';

const notify = async (userId, message, link) => {
  try {
    await Notification.create({ user: userId, type: 'order', message, link });
  } catch (err) {
    console.error('Notification error:', err.message);
  }
};

// Keep only the safe fragments of whatever the buyer typed on the payment page.
const sanitizeInstrument = (method, raw = {}) => {
  if (method === 'UPI') return { upiId: (raw.upiId || '').trim() };
  if (method === 'Card') {
    const digits = String(raw.cardNumber || '').replace(/\D/g, '');
    return {
      cardLast4: digits.slice(-4),
      cardNetwork: digits.startsWith('4') ? 'VISA' : digits.startsWith('5') ? 'MasterCard' : 'RuPay',
      cardHolder: (raw.cardHolder || '').trim(),
    };
  }
  if (method === 'NetBanking') return { bank: raw.bank };
  if (method === 'Wallet') return { wallet: raw.wallet };
  return {};
};

const loadOwnOrder = async (orderId, user) => {
  const order = await Order.findById(orderId);
  if (!order) {
    const err = new Error('Order not found');
    err.statusCode = 404;
    throw err;
  }
  const isBuyer = order.buyer.toString() === user._id.toString();
  if (!isBuyer && user.role !== 'admin') {
    const err = new Error('Not authorized to pay for this order');
    err.statusCode = 403;
    throw err;
  }
  return order;
};

// @desc  Step 1 — create a payment attempt and hand back gateway details
// @route POST /api/payments/initiate
// @body  { orderId, method, instrument }
// @access Private (buyer)
const initiatePayment = asyncHandler(async (req, res) => {
  const { orderId, method, instrument } = req.body;

  if (!ONLINE_METHODS.includes(method)) {
    res.status(400);
    throw new Error(`Online payment method must be one of: ${ONLINE_METHODS.join(', ')}`);
  }

  const order = await loadOwnOrder(orderId, req.user).catch((e) => {
    res.status(e.statusCode || 400);
    throw e;
  });

  if (order.paymentStatus === 'Paid') {
    res.status(400);
    throw new Error('This order has already been paid for');
  }
  if (['Cancelled', 'Rejected'].includes(order.orderStatus)) {
    res.status(400);
    throw new Error(`Cannot pay for a ${order.orderStatus.toLowerCase()} order`);
  }
  if (order.totalAmount <= 0) {
    res.status(400);
    throw new Error('Nothing left to pay on this order');
  }

  // Reuse an open attempt for this order instead of piling up records.
  let payment = await Payment.findOne({ order: order._id, status: { $in: ['Created', 'Pending', 'Failed'] } });
  if (!payment) {
    payment = new Payment({ order: order._id, buyer: order.buyer, method, amount: order.totalAmount });
  }

  payment.method = method;
  payment.amount = order.totalAmount;
  payment.instrument = sanitizeInstrument(method, instrument);
  payment.gatewayOrderId = payment.gatewayOrderId || Payment.newGatewayOrderId();
  payment.status = 'Pending';
  payment.attempts += 1;
  payment.failureReason = undefined;
  await payment.save();

  order.paymentMethod = method;
  order.paymentStatus = 'Pending';
  order.payment = payment._id;
  await order.save();

  res.status(201).json({
    success: true,
    data: {
      paymentId: payment._id,
      gateway: payment.gateway,
      gatewayOrderId: payment.gatewayOrderId,
      amount: payment.amount,
      currency: payment.currency,
      method: payment.method,
      // A real UPI intent string — a phone can open this in any UPI app.
      upiIntent:
        method === 'UPI'
          ? `upi://pay?pa=${UPI_PAYEE}&pn=FreshCart&am=${payment.amount}&cu=INR&tn=${encodeURIComponent(
              `Order ${order._id}`
            )}`
          : undefined,
      expiresInSeconds: 600,
    },
  });
});

// @desc  Step 2 — stand-in for the hosted checkout page. In production the
//        gateway itself returns these values to the browser; here the server
//        signs them so the verification step below is exercised for real.
// @route POST /api/payments/:id/gateway-callback
// @body  { outcome: 'success' | 'failure', otp }
// @access Private (buyer)
const simulateGatewayCallback = asyncHandler(async (req, res) => {
  const { outcome = 'success' } = req.body;
  const payment = await Payment.findById(req.params.id);

  if (!payment) {
    res.status(404);
    throw new Error('Payment attempt not found');
  }
  if (payment.buyer.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized for this payment');
  }
  if (payment.status === 'Paid') {
    res.status(400);
    throw new Error('This payment has already been completed');
  }

  if (outcome === 'failure') {
    payment.status = 'Failed';
    payment.failureReason = req.body.reason || 'Payment declined by the bank';
    await payment.save();

    await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'Failed' });

    return res.json({
      success: false,
      data: { status: 'Failed', reason: payment.failureReason },
    });
  }

  const gatewayPaymentId = Payment.newGatewayPaymentId();
  const signature = Payment.sign(payment.gatewayOrderId, gatewayPaymentId);

  res.json({
    success: true,
    data: {
      gatewayOrderId: payment.gatewayOrderId,
      gatewayPaymentId,
      signature,
    },
  });
});

// @desc  Step 3 — verify the gateway signature and capture the payment
// @route POST /api/payments/verify
// @body  { gatewayOrderId, gatewayPaymentId, signature }
// @access Private (buyer)
const verifyPayment = asyncHandler(async (req, res) => {
  const { gatewayOrderId, gatewayPaymentId, signature } = req.body;

  const payment = await Payment.findOne({ gatewayOrderId });
  if (!payment) {
    res.status(404);
    throw new Error('Unknown payment reference');
  }
  if (payment.buyer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized for this payment');
  }

  // The security-critical line: never trust a "payment succeeded" message that
  // isn't signed with the shared secret.
  if (!Payment.verifySignature(gatewayOrderId, gatewayPaymentId, signature)) {
    payment.status = 'Failed';
    payment.failureReason = 'Signature verification failed';
    await payment.save();
    await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'Failed' });

    res.status(400);
    throw new Error('Payment verification failed. The transaction has been rejected.');
  }

  const order = await Order.findById(payment.order);
  if (!order) {
    res.status(404);
    throw new Error('Order not found for this payment');
  }

  if (payment.status !== 'Paid') {
    payment.status = 'Paid';
    payment.gatewayPaymentId = gatewayPaymentId;
    payment.gatewaySignature = signature;
    payment.paidAt = new Date();
    if (!payment.receiptNumber) payment.generateReceiptNumber();
    await payment.save();

    order.payment = payment._id;
    order.paymentStatus = 'Paid';
    order.isPaid = true;
    order.paidAt = payment.paidAt;
    order.paymentResult = {
      id: gatewayPaymentId,
      status: 'Paid',
      method: payment.method,
      receiptNumber: payment.receiptNumber,
      updateTime: payment.paidAt.toISOString(),
    };

    // Payment unlocks the normal order pipeline.
    if (order.orderStatus === 'Awaiting Payment') {
      order.orderStatus = 'Pending Confirmation';
      order.pushHistory(
        'Pending Confirmation',
        `Payment of ₹${payment.amount} received via ${payment.method}. Waiting for seller(s) to confirm availability.`
      );

      const sellerIds = [...new Set(order.items.map((i) => i.seller.toString()))];
      await Promise.all(
        sellerIds.map((s) => notify(s, 'New paid grocery order received. Please confirm availability.', '/seller/orders'))
      );
    } else {
      order.pushHistory(order.orderStatus, `Payment of ₹${payment.amount} received via ${payment.method}.`);
    }

    const ack = await issuePaymentAcknowledgement(order, payment);
    await order.save();

    return res.json({
      success: true,
      data: { payment, order, acknowledgement: ack },
    });
  }

  res.json({ success: true, data: { payment, order } });
});

// @desc  Mark a payment attempt as failed (buyer closed the checkout, timeout…)
// @route PUT /api/payments/:id/fail
// @access Private (buyer)
const failPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    res.status(404);
    throw new Error('Payment attempt not found');
  }
  if (payment.buyer.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized for this payment');
  }
  if (payment.status === 'Paid') {
    res.status(400);
    throw new Error('A completed payment cannot be marked as failed');
  }

  payment.status = 'Failed';
  payment.failureReason = req.body.reason || 'Payment cancelled by the user';
  await payment.save();
  await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'Failed' });

  res.json({ success: true, data: payment });
});

// @desc  Payment record for an order
// @route GET /api/payments/order/:orderId
// @access Private (buyer / involved seller / admin)
const getPaymentForOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const isBuyer = order.buyer.toString() === req.user._id.toString();
  const isSeller = order.items.some((i) => i.seller.toString() === req.user._id.toString());
  if (!isBuyer && !isSeller && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to view this payment');
  }

  const payment = await Payment.findOne({ order: order._id }).sort('-createdAt');
  res.json({ success: true, data: payment });
});

// @desc  Buyer's own payment history
// @route GET /api/payments/my
const getMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ buyer: req.user._id }).sort('-createdAt');
  res.json({ success: true, count: payments.length, data: payments });
});

// @desc  All payments (admin), optional ?status=
// @route GET /api/payments
const getAllPayments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const payments = await Payment.find(filter).populate('buyer', 'name email').sort('-createdAt');
  const totalCollected = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amount, 0);
  res.json({ success: true, count: payments.length, totalCollected, data: payments });
});

// @desc  Refund a captured payment (admin)
// @route POST /api/payments/:id/refund
// @body  { amount, reason }
const refundPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }
  if (payment.status !== 'Paid') {
    res.status(400);
    throw new Error('Only a captured payment can be refunded');
  }

  const amount = Number(req.body.amount) || payment.amount;
  if (amount <= 0 || amount > payment.amount) {
    res.status(400);
    throw new Error(`Refund amount must be between 1 and ${payment.amount}`);
  }

  payment.status = 'Refunded';
  payment.refund = {
    refundId: `fpay_rfnd_${crypto.randomBytes(6).toString('hex')}`,
    amount,
    reason: req.body.reason || 'Refund issued by admin',
    at: new Date(),
  };
  await payment.save();

  const order = await Order.findById(payment.order);
  if (order) {
    order.paymentStatus = 'Refunded';
    order.pushHistory(order.orderStatus, `₹${amount} refunded to the buyer (${payment.refund.refundId}).`);
    await order.save();
    await notify(order.buyer, `₹${amount} has been refunded for your order.`, '/dashboard/orders');
  }

  res.json({ success: true, data: payment });
});

module.exports = {
  initiatePayment,
  simulateGatewayCallback,
  verifyPayment,
  failPayment,
  getPaymentForOrder,
  getMyPayments,
  getAllPayments,
  refundPayment,
};
