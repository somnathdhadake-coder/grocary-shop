 
require('dotenv').config();

const fs = require('fs');
const path = require('path');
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

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
    frameguard: false,
  })
);

const extraOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOriginRegex = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|.*\.run\.app)(:\d+)?$/;

const corsOptions = {
  origin(origin, callback) {
    // No Origin header (curl, Postman, same-origin) -> allow
    if (!origin) return callback(null, true);
    if (allowedOriginRegex.test(origin) || extraOrigins.includes(origin)) {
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

app.get('/api/health', (req, res) => {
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

// Graceful fallback when MongoDB is offline
app.use('/api', (err, req, res, next) => {
  const msg = (err && err.message) || '';
  const isDbOffline =
    err &&
    (err.name === 'MongooseError' ||
      err.name === 'MongoNetworkError' ||
      err.name === 'MongoServerSelectionError' ||
      msg.includes('buffering timed out') ||
      msg.includes('Client must be connected') ||
      msg.includes('before initial connection'));

  if (isDbOffline) {
    console.warn('[AI Studio] Database offline — returning mock empty response');
    if (req.method === 'GET') {
      const cleanPath = req.path.replace(/\/+$/, '');
      const isList =
        cleanPath.endsWith('s') ||
        cleanPath.endsWith('listings') ||
        cleanPath.endsWith('reviews');
      return res.json(
        isList
          ? { success: true, count: 0, total: 0, page: 1, pages: 1, data: [] }
          : { success: true, data: {} }
      );
    }
    return res.status(503).json({
      success: false,
      message: 'Service temporarily unavailable (database offline)',
    });
  }
  return next(err);
});

app.use('/api', notFound);

const frontendDist = path.resolve(__dirname, '../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      success: true,
      message: 'FreshCart API is running'
    });
  });
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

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

async function initDatabase() {
  try {
    const conn = await connectDB();
    if (conn) {
      await ensureAdmin();
    }
  } catch (error) {
    console.warn(`DB initialization skipped: ${error.message}`);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason && reason.message ? reason.message : reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err && err.stack ? err.stack : err);
});

if (require.main === module) {
  const server = app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST}:${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\nPort ${PORT} is already in use (an old server is still running).`);
    } else {
      console.error('Server error:', err.message);
    }
    process.exit(1);
  });

  initDatabase();
} else {
  initDatabase();
}

module.exports = app;
