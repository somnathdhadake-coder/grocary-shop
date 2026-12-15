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
mongoose.set('bufferCommands', false); // Fail fast when MongoDB is offline

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    console.warn('[AI Studio] MONGO_URI not set — running with offline database fallback');
    return null;
  }
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.warn(`[AI Studio] MongoDB not connected (${error.message}) — running with offline database fallback`);
    return null;
  }
};

module.exports = connectDB;
