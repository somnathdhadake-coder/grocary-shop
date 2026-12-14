const asyncHandler = require('express-async-handler');
const Acknowledgement = require('../models/Acknowledgement');
const Order = require('../models/Order');
const {
  issueDeliveryAcknowledgements,
  issuePaymentAcknowledgement,
} = require('../utils/acknowledgementService');

// @desc  Acknowledgements addressed to the logged-in user
// @route GET /api/acknowledgements/my?type=Payment|Sale|Purchase
// @access Private
const getMyAcknowledgements = asyncHandler(async (req, res) => {
  const filter = { issuedTo: req.user._id };
  if (req.query.type) filter.type = req.query.type;

  const acks = await Acknowledgement.find(filter).sort('-issuedAt');
  res.json({ success: true, count: acks.length, data: acks });
});

// @desc  Totals for the dashboard cards
// @route GET /api/acknowledgements/summary
// @access Private
const getAcknowledgementSummary = asyncHandler(async (req, res) => {
  const acks = await Acknowledgement.find({ issuedTo: req.user._id });

  const sum = (type) =>
    acks.filter((a) => a.type === type).reduce((t, a) => t + (a.amounts?.totalAmount || 0), 0);

  res.json({
    success: true,
    data: {
      payment: { count: acks.filter((a) => a.type === 'Payment').length, amount: sum('Payment') },
      purchase: { count: acks.filter((a) => a.type === 'Purchase').length, amount: sum('Purchase') },
      sale: { count: acks.filter((a) => a.type === 'Sale').length, amount: sum('Sale') },
    },
  });
});

// @desc  All acknowledgements (admin), optional ?type=
// @route GET /api/acknowledgements
// @access Private (admin)
const getAllAcknowledgements = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  const acks = await Acknowledgement.find(filter).sort('-issuedAt').limit(200);
  res.json({ success: true, count: acks.length, data: acks });
});

// @desc  Single acknowledgement (printable receipt view)
// @route GET /api/acknowledgements/:id
// @access Private (addressee / admin)
const getAcknowledgementById = asyncHandler(async (req, res) => {
  const ack = await Acknowledgement.findById(req.params.id);
  if (!ack) {
    res.status(404);
    throw new Error('Acknowledgement not found');
  }

  if (ack.issuedTo.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to view this acknowledgement');
  }

  res.json({ success: true, data: ack });
});

// @desc  Issue the sale + purchase acknowledgements for a delivered order.
//        Normally automatic on delivery; this endpoint lets a seller or admin
//        re-issue them if something went wrong. It is idempotent.
// @route POST /api/acknowledgements/order/:orderId/issue
// @access Private (involved seller / admin)
const issueForOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const isSeller = order.items.some((i) => i.seller.toString() === req.user._id.toString());
  if (!isSeller && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to issue acknowledgements for this order');
  }

  if (order.orderStatus !== 'Delivered') {
    res.status(400);
    throw new Error('Sale and purchase acknowledgements are issued once the order is delivered');
  }

  if (order.paymentStatus === 'Paid' && !(order.acknowledgements && order.acknowledgements.paymentIssuedAt)) {
    await issuePaymentAcknowledgement(order, null);
  }

  const result = await issueDeliveryAcknowledgements(order);
  await order.save();

  res.json({ success: true, data: result });
});

module.exports = {
  getMyAcknowledgements,
  getAcknowledgementSummary,
  getAllAcknowledgements,
  getAcknowledgementById,
  issueForOrder,
};
