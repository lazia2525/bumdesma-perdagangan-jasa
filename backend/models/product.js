const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  stock: { type: Number, default: 0 },
  category: { type: String, required: true },
  // 'barang' untuk komoditas & UMKM, 'jasa' untuk layanan BUMDesma
  type: { type: String, enum: ['barang', 'jasa'], default: 'barang' },
  // Satuan komoditas (field "tipe" pada form upload, mis. "kg", "pcs")
  unit: { type: String, default: '' },
  condition: { type: String, default: 'new' },
  // Dipertahankan agar data lama (single image) tetap terbaca
  image: { type: String, default: '' },
  images: { type: [String], default: [] },
  isAvailable: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
