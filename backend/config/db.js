const dns = require('dns');
const mongoose = require('mongoose');

// Some ISPs/routers refuse SRV lookups needed by mongodb+srv:// URIs
// (error: querySrv ECONNREFUSED). Use public DNS only as a fallback.
if (process.env.MONGO_URI && process.env.MONGO_URI.startsWith('mongodb+srv://')) {
  try {
    dns.setServers(['1.1.1.1', '8.8.8.8', ...dns.getServers()]);
  } catch (e) {
    /* ignore */
  }
}

mongoose.set('strictQuery', true);

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing in backend/.env');
  }
  const conn = await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`MongoDB Connected: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;
