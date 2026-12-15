const crypto = require('crypto');

const OTP_TTL_MS = 48 * 60 * 60 * 1000; // valid for 48 hours
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30 * 1000;

const generateOtp = () => String(crypto.randomInt(100000, 1000000)); // 6 digits

const hashOtp = (orderId, otp) =>
  crypto
    .createHash('sha256')
    .update(`${orderId}:${otp}:${process.env.JWT_SECRET || ''}`)
    .digest('hex');

const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Sends the OTP by e-mail when EMAIL_USER / EMAIL_PASS are set in .env.
// Never throws: returns true if an e-mail was sent, otherwise false.
async function sendOtpEmail(to, otp, orderRef) {
  if (!to || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) return false;
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: false,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
    await transporter.sendMail({
      from: `"FreshCart" <${process.env.EMAIL_USER}>`,
      to,
      subject: `Your delivery OTP for order #${orderRef}`,
      text:
        `Your delivery OTP is ${otp}.\n\n` +
        `Give this code to the delivery person ONLY when you have received your order. ` +
        `It is valid for 48 hours.`,
    });
    return true;
  } catch (err) {
    console.error('OTP email error:', err.message);
    return false;
  }
}

module.exports = { OTP_TTL_MS, MAX_ATTEMPTS, RESEND_COOLDOWN_MS, generateOtp, hashOtp, safeEqual, sendOtpEmail };
