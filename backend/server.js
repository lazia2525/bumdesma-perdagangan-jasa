const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Impor Route
const authRoutes = require('./route/authRoutes');
const userRoutes = require('./route/userRoutes');
const productRoutes = require('./route/productRoutes');
const transactionRoute = require('./route/transactionRoute');
const adminRoutes = require('./route/adminRoutes');
const { expireStalePending } = require('./controller/transactionController');

if (!process.env.JWT_SECRET) {
  console.error('❌ JWT_SECRET belum diisi di file .env');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Middleware
app.use(cors({
  origin: FRONTEND_URL,
  credentials: true,
}));
app.use(express.json());

// Sajikan gambar produk yang diupload admin -> http://localhost:5000/uploads/xxx.jpg
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Connect ke MongoDB
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/bumdesma_ecommerce')
  .then(() => {
    console.log('✅ Connected to MongoDB');
    // Pesanan "menunggu bayar" yang sudah lewat masa berlaku Midtrans (24 jam) dilepas stoknya
    const sweep = () => expireStalePending().catch((e) => console.error('Sweep error:', e.message));
    sweep();
    setInterval(sweep, 30 * 60 * 1000).unref();
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/transactions', transactionRoute);
app.use('/api/admin', adminRoutes);

// Global error handler (termasuk error upload dari multer)
app.use((err, req, res, next) => {
  console.error('Server Error:', err.stack);
  if (err.name === 'MulterError' || /gambar/i.test(err.message || '')) {
    return res.status(400).json({ message: err.message });
  }
  res.status(500).json({ message: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
