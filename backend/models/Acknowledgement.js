const mongoose = require('mongoose');
const crypto = require('crypto');

// Three kinds of acknowledgement are issued by the system:
//   Payment  -> "we received ₹X from you for order #..."   (issued to buyer)
//   Sale     -> "you sold these groceries"                 (issued to seller)
//   Purchase -> "you bought & received these groceries"    (issued to buyer)
const TYPES = ['Payment', 'Sale', 'Purchase'];

const ackLineSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    title: String,
    brand: String,
    packLabel: String,
    quantity: Number,
    price: Number,
    lineTotal: Number,
  },
  { _id: false }
);

const acknowledgementSchema = new mongoose.Schema(
  {
    ackNumber: { type: String, unique: true, index: true },
    type: { type: String, enum: TYPES, required: true, index: true },

    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },

    // Who this document is addressed to (buyer for Payment/Purchase, seller
    // for Sale). Indexed because every dashboard query filters on it.
    issuedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    issuedToName: String,
    counterpartyName: String, // seller name on a purchase doc, buyer name on a sale doc

    items: [ackLineSchema],

    amounts: {
      itemsTotal: Number,
      shippingFee: { type: Number, default: 0 },
      totalAmount: Number,
    },

    paymentMethod: String,
    paymentStatus: String,
    receiptNumber: String,
    deliveryAddress: String,

    title: String, // human-readable heading, e.g. "Payment Acknowledgement"
    note: String,
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const PREFIX = { Payment: 'PAY', Sale: 'SAL', Purchase: 'PUR' };

acknowledgementSchema.statics.generateNumber = function (type) {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `FC-${PREFIX[type] || 'ACK'}-${stamp}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

acknowledgementSchema.statics.TYPES = TYPES;

module.exports = mongoose.model('Acknowledgement', acknowledgementSchema);
