const mongoose = require('mongoose');

// One active delivery OTP per order. Only a hash of the code is stored.
const deliveryOtpSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    hash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// MongoDB removes the document automatically after it expires.
deliveryOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('DeliveryOtp', deliveryOtpSchema);
