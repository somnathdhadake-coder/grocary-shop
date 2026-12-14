require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

// Usage: npm run create-admin -- "Name" email@x.com Password123
(async () => {
  const [name = process.env.ADMIN_NAME || 'Admin', email = process.env.ADMIN_EMAIL || 'admin@freshcart.com', password = process.env.ADMIN_PASSWORD || 'admin123'] =
    process.argv.slice(2);
  try {
    await connectDB();
    const cleanEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: cleanEmail });
    if (user) {
      user.role = 'admin';
      user.isBlocked = false;
      user.password = password;
      await user.save();
      console.log(`Existing user promoted to admin and password reset: ${cleanEmail}`);
    } else {
      await User.create({ name, email: cleanEmail, password, role: 'admin', isVerified: true });
      console.log(`Admin created: ${cleanEmail}`);
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
