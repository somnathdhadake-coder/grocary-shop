const mongoose = require('mongoose');
const crypto = require('crypto');

const ONLINE_METHODS = ['UPI', 'Card', 'NetBanking', 'Wallet'];
const ALL_METHODS = [...ONLINE_METHODS, 'COD'];

const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    method: { type: String, enum: ALL_METHODS, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },

    // Simulated gateway ("FreshPay"). In production these would come back from
    // Razorpay/Stripe/PhonePe; the flow and the verification step are the same.
    gateway: { type: String, default: 'FreshPay' },
    gatewayOrderId: { type: String, index: true },
    gatewayPaymentId: { type: String },
    gatewaySignature: { type: String },

    status: {
      type: String,
      enum: ['Created', 'Pending', 'Paid', 'Failed', 'Refunded'],
      default: 'Created',
      index: true,
    },

    // Only non-sensitive fragments are ever stored — never a full card number.
    instrument: {
      upiId: String,
      cardLast4: String,
      cardNetwork: String,
      cardHolder: String,
      bank: String,
      wallet: String,
    },

    receiptNumber: { type: String, unique: true, sparse: true },
    attempts: { type: Number, default: 0 },
    failureReason: String,
    paidAt: Date,

    refund: {
      refundId: String,
      amount: Number,
      reason: String,
      at: Date,
    },
  },
  { timestamps: true }
);

// ---------------------------------------------------------------------------
// Gateway helpers (simulated)
// ---------------------------------------------------------------------------

const secret = () => process.env.PAYMENT_SECRET || 'freshcart_dev_payment_secret';

paymentSchema.statics.newGatewayOrderId = () =>
  `fpay_order_${crypto.randomBytes(8).toString('hex')}`;

paymentSchema.statics.newGatewayPaymentId = () =>
  `fpay_pay_${crypto.randomBytes(8).toString('hex')}`;

// The gateway signs "<orderId>|<paymentId>" with a shared secret; the server
// recomputes it before trusting any "payment succeeded" callback.
paymentSchema.statics.sign = (gatewayOrderId, gatewayPaymentId) =>
  crypto.createHmac('sha256', secret()).update(`${gatewayOrderId}|${gatewayPaymentId}`).digest('hex');

paymentSchema.statics.verifySignature = function (gatewayOrderId, gatewayPaymentId, signature) {
  const expected = this.sign(gatewayOrderId, gatewayPaymentId);
  if (!signature || signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
};

paymentSchema.methods.generateReceiptNumber = function () {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  this.receiptNumber = `FC-RCPT-${stamp}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  return this.receiptNumber;
};

paymentSchema.statics.ONLINE_METHODS = ONLINE_METHODS;
paymentSchema.statics.ALL_METHODS = ALL_METHODS;

module.exports = mongoose.model('Payment', paymentSchema);
