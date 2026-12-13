const mongoose = require('mongoose');

// Status pesanan dari sisi pengelola (terpisah dari status pembayaran Midtrans)
const ORDER_STATUSES = ['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];

const transactionSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [
    {
      product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      // Snapshot nama produk, supaya riwayat pesanan tetap utuh walau produk diubah/dihapus
      name: { type: String, default: '' },
      quantity: { type: Number, required: true },
      price: { type: Number, required: true },
      // true = stok barang ini sudah dikunci saat checkout (produk jasa tidak dibatasi stok)
      trackStock: { type: Boolean, default: false }
    }
  ],
  totalAmount: { type: Number, required: true },
  shippingAddress: { type: String, required: true },
  contactPhone: { type: String, default: '' },
  note: { type: String, default: '' },

  paymentStatus: {
    type: String,
    enum: ['pending', 'settlement', 'cancel', 'expire', 'failure'],
    default: 'pending'
  },
  paidAt: { type: Date },

  orderStatus: { type: String, enum: ORDER_STATUSES, default: 'baru' },

  // Penanda agar stok yang dikunci hanya dikembalikan satu kali
  stockReleased: { type: Boolean, default: false },

  snapToken: { type: String },
  snapRedirectUrl: { type: String }
}, { timestamps: true });

transactionSchema.statics.ORDER_STATUSES = ORDER_STATUSES;

module.exports = mongoose.model('Transaction', transactionSchema);
