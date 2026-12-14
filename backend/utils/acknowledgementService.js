const Acknowledgement = require('../models/Acknowledgement');
const Notification = require('../models/Notification');
const User = require('../models/User');

const formatAddress = (a = {}) =>
  [a.line1, a.line2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(', ');

const toLines = (items) =>
  items.map((i) => ({
    product: i.product,
    title: i.title,
    brand: i.brand,
    packLabel: i.packLabel,
    quantity: i.quantity,
    price: i.price,
    lineTotal: i.price * i.quantity,
  }));

const notify = async (userId, message, link) => {
  try {
    await Notification.create({ user: userId, type: 'order', message, link });
  } catch (err) {
    console.error('Notification error:', err.message);
  }
};

const nameOf = async (userId) => {
  if (!userId) return '';
  const u = await User.findById(userId).select('name');
  return u ? u.name : '';
};

// ---------------------------------------------------------------------------
// 1. Payment acknowledgement — issued to the buyer the moment money is captured
// ---------------------------------------------------------------------------
const issuePaymentAcknowledgement = async (order, payment) => {
  const existing = await Acknowledgement.findOne({ order: order._id, type: 'Payment' });
  if (existing) return existing;

  const buyerId = order.buyer._id || order.buyer;
  const activeItems = order.items.filter((i) => i.sellerStatus !== 'Rejected');

  const ack = await Acknowledgement.create({
    ackNumber: Acknowledgement.generateNumber('Payment'),
    type: 'Payment',
    order: order._id,
    payment: payment ? payment._id : undefined,
    issuedTo: buyerId,
    issuedToName: await nameOf(buyerId),
    items: toLines(activeItems),
    amounts: {
      itemsTotal: order.itemsTotal,
      shippingFee: order.shippingFee,
      totalAmount: order.totalAmount,
    },
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    receiptNumber: payment ? payment.receiptNumber : undefined,
    deliveryAddress: formatAddress(order.shippingAddress),
    title: 'Payment Acknowledgement',
    note:
      order.paymentMethod === 'COD'
        ? `Cash of ₹${order.totalAmount} collected on delivery for order ${order._id}.`
        : `We have received ₹${order.totalAmount} via ${order.paymentMethod} for order ${order._id}. This is your official payment receipt.`,
  });

  order.acknowledgements = order.acknowledgements || {};
  order.acknowledgements.paymentIssuedAt = new Date();

  await notify(buyerId, `Payment of ₹${order.totalAmount} received. Receipt ${ack.ackNumber} is ready.`, '/dashboard/acknowledgements');

  return ack;
};

// ---------------------------------------------------------------------------
// 2. Sale acknowledgement — one per seller, listing only that seller's lines
// ---------------------------------------------------------------------------
const issueSaleAcknowledgements = async (order) => {
  if (order.acknowledgements && order.acknowledgements.saleIssuedAt) return [];

  const buyerId = order.buyer._id || order.buyer;
  const buyerName = await nameOf(buyerId);
  const sold = order.items.filter((i) => i.sellerStatus === 'Confirmed');
  if (sold.length === 0) return [];

  const sellerIds = [...new Set(sold.map((i) => i.seller.toString()))];
  const created = [];

  for (const sellerId of sellerIds) {
    const already = await Acknowledgement.findOne({ order: order._id, type: 'Sale', issuedTo: sellerId });
    if (already) {
      created.push(already);
      continue;
    }

    const lines = toLines(sold.filter((i) => i.seller.toString() === sellerId));
    const itemsTotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);

    const ack = await Acknowledgement.create({
      ackNumber: Acknowledgement.generateNumber('Sale'),
      type: 'Sale',
      order: order._id,
      payment: order.payment,
      issuedTo: sellerId,
      issuedToName: await nameOf(sellerId),
      counterpartyName: buyerName,
      items: lines,
      amounts: { itemsTotal, shippingFee: 0, totalAmount: itemsTotal },
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      receiptNumber: order.paymentResult ? order.paymentResult.receiptNumber : undefined,
      deliveryAddress: formatAddress(order.shippingAddress),
      title: 'Grocery Sale Acknowledgement',
      note: `${lines.length} grocery item(s) worth ₹${itemsTotal} were sold and delivered to ${buyerName || 'the buyer'} under order ${order._id}.`,
    });

    created.push(ack);
    await notify(sellerId, `Sale acknowledgement ${ack.ackNumber} issued for ₹${itemsTotal}.`, '/seller/acknowledgements');
  }

  order.acknowledgements = order.acknowledgements || {};
  order.acknowledgements.saleIssuedAt = new Date();

  return created;
};

// ---------------------------------------------------------------------------
// 3. Purchase acknowledgement — issued to the buyer once goods are received
// ---------------------------------------------------------------------------
const issuePurchaseAcknowledgement = async (order) => {
  const existing = await Acknowledgement.findOne({ order: order._id, type: 'Purchase' });
  if (existing) return existing;

  const buyerId = order.buyer._id || order.buyer;
  const bought = order.items.filter((i) => i.sellerStatus === 'Confirmed');
  if (bought.length === 0) return null;

  const sellerNames = [];
  for (const sellerId of [...new Set(bought.map((i) => i.seller.toString()))]) {
    sellerNames.push(await nameOf(sellerId));
  }

  const ack = await Acknowledgement.create({
    ackNumber: Acknowledgement.generateNumber('Purchase'),
    type: 'Purchase',
    order: order._id,
    payment: order.payment,
    issuedTo: buyerId,
    issuedToName: await nameOf(buyerId),
    counterpartyName: sellerNames.filter(Boolean).join(', '),
    items: toLines(bought),
    amounts: {
      itemsTotal: order.itemsTotal,
      shippingFee: order.shippingFee,
      totalAmount: order.totalAmount,
    },
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    receiptNumber: order.paymentResult ? order.paymentResult.receiptNumber : undefined,
    deliveryAddress: formatAddress(order.shippingAddress),
    title: 'Grocery Purchase Acknowledgement',
    note: `You received ${bought.length} grocery item(s) worth ₹${order.totalAmount} under order ${order._id}. Keep this acknowledgement for returns or complaints.`,
  });

  order.acknowledgements = order.acknowledgements || {};
  order.acknowledgements.purchaseIssuedAt = new Date();

  await notify(buyerId, `Purchase acknowledgement ${ack.ackNumber} is ready for your delivered order.`, '/dashboard/acknowledgements');

  return ack;
};

// Convenience wrapper used when an order is marked Delivered.
const issueDeliveryAcknowledgements = async (order) => {
  const sale = await issueSaleAcknowledgements(order);
  const purchase = await issuePurchaseAcknowledgement(order);
  return { sale, purchase };
};

module.exports = {
  issuePaymentAcknowledgement,
  issueSaleAcknowledgements,
  issuePurchaseAcknowledgement,
  issueDeliveryAcknowledgements,
};
