const User = require('../models/User');
const Product = require('../models/product');
const Transaction = require('../models/transaction');

// GET /api/admin/stats  -> angka ringkasan dashboard (semua dari database)
exports.getStats = async (req, res) => {
  try {
    const [revenueAgg, totalOrders, newOrders, totalCustomers, totalProducts, topProducts, lowStock] = await Promise.all([
      Transaction.aggregate([
        { $match: { paymentStatus: 'settlement' } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]),
      Transaction.countDocuments(),
      // Pesanan sudah dibayar & belum disentuh admin = "perlu diproses"
      Transaction.countDocuments({ paymentStatus: 'settlement', orderStatus: 'baru' }),
      User.countDocuments({ role: 'customer' }),
      Product.countDocuments(),
      Transaction.aggregate([
        { $match: { paymentStatus: 'settlement' } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.product',
            name: { $first: '$items.name' },
            sales: { $sum: '$items.quantity' },
            revenue: { $sum: { $multiply: ['$items.quantity', '$items.price'] } }
          }
        },
        { $sort: { sales: -1 } },
        { $limit: 5 }
      ]),
      // Barang dengan stok menipis (5 atau kurang), termasuk yang sudah habis
      Product.countDocuments({ type: { $ne: 'jasa' }, stock: { $lte: 5 } })
    ]);

    res.json({
      success: true,
      data: {
        totalRevenue: revenueAgg[0]?.total || 0,
        totalOrders,
        newOrders,
        totalCustomers,
        totalProducts,
        topProducts,
        lowStock
      }
    });
  } catch (err) {
    console.error('Error getStats:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat statistik' });
  }
};

// GET /api/admin/customers -> daftar pelanggan + jumlah pesanan
exports.getCustomers = async (req, res) => {
  try {
    const [users, orderAgg] = await Promise.all([
      User.find({ role: 'customer' })
        .select('name full_name username email phone address isVerified createdAt')
        .sort({ createdAt: -1 }),
      Transaction.aggregate([
        {
          $group: {
            _id: '$user',
            orders: { $sum: 1 },
            spent: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'settlement'] }, '$totalAmount', 0] } }
          }
        }
      ])
    ]);

    const byUser = new Map(orderAgg.map((o) => [o._id.toString(), o]));
    const data = users.map((u) => {
      const agg = byUser.get(u._id.toString());
      return { ...u.toObject(), orders: agg?.orders || 0, spent: agg?.spent || 0 };
    });

    res.json({ success: true, data });
  } catch (err) {
    console.error('Error getCustomers:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat data pelanggan' });
  }
};
