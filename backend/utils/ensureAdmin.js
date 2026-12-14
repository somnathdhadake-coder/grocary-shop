const User = require('../models/User');

// Creates (or repairs) the default admin account WITHOUT touching other data.
// Credentials come from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME in .env.
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@freshcart.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const name = process.env.ADMIN_NAME || 'Admin';

  let admin = await User.findOne({ email }).select('+password');
  if (!admin) {
    await User.create({ name, email, password, role: 'admin', isVerified: true });
    console.log(`Admin account created: ${email}`);
    return;
  }
  let changed = false;
  if (admin.role !== 'admin') { admin.role = 'admin'; changed = true; }
  if (admin.isBlocked) { admin.isBlocked = false; changed = true; }
  if (changed) {
    await admin.save();
    console.log(`Admin account repaired: ${email}`);
  }
}

module.exports = ensureAdmin;
