 
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const User = require('./models/User');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const acknowledgementRoutes = require('./routes/acknowledgementRoutes');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const extraOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const localhostRegex = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

const corsOptions = {
  origin(origin, callback) {
    // No Origin header (curl, Postman, same-origin) -> allow
    if (!origin) return callback(null, true);
    if (localhostRegex.test(origin) || extraOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200
});

app.use('/api', limiter);

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'FreshCart API is running'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/acknowledgements', acknowledgementRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Creates (or repairs) the default admin account without touching other data.
// Credentials come from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME in .env.
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@freshcart.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const name = process.env.ADMIN_NAME || 'Admin';

  const admin = await User.findOne({ email }).select('+password');
  if (!admin) {
    await User.create({ name, email, password, role: 'admin', isVerified: true });
    console.log(`Admin account created: ${email}`);
    return;
  }
  let changed = false;
  if (admin.role !== 'admin') { admin.role = 'admin'; changed = true; }
  if (admin.isBlocked) { admin.isBlocked = false; changed = true; }
  if (changed) await admin.save();
}

async function connectWithRetry(attempt = 1) {
  try {
    await connectDB();
    await ensureAdmin();
  } catch (error) {
    const delay = Math.min(5000 * attempt, 30000);
    console.error(`DB connection failed (attempt ${attempt}): ${error.message}`);
    console.error(`Retrying in ${delay / 1000}s...`);
    setTimeout(() => connectWithRetry(attempt + 1), delay);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason && reason.message ? reason.message : reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err && err.stack ? err.stack : err);
});

if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\nPort ${PORT} is already in use (an old server is still running).`);
      console.error('Fix: close the other terminal running the backend, or free the port:');
      console.error(`  Windows : netstat -ano | findstr :${PORT}   then   taskkill /PID <pid> /F`);
      console.error(`  Mac/Linux: lsof -ti:${PORT} | xargs kill -9`);
      console.error('Or change PORT in backend/.env (and VITE_API_BASE_URL in frontend/.env).\n');
    } else {
      console.error('Server error:', err.message);
    }
    process.exit(1);
  });

  connectWithRetry();
} else {
  connectWithRetry();
}

module.exports = app;
