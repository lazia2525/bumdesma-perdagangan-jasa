const mongoose = require('mongoose');
const Transaction = require('../models/transaction');
const Product = require('../models/product');
const snap = require('../utils/midtrans');

const ORDER_STATUSES = Transaction.ORDER_STATUSES;
// Masa berlaku default pembayaran Snap = 24 jam; beri jeda 1 jam sebelum dianggap kedaluwarsa
const STALE_PENDING_MS = 25 * 60 * 60 * 1000;

// Terjemahkan status Midtrans -> paymentStatus internal
const mapPaymentStatus = (transactionStatus, fraudStatus) => {
  switch (transactionStatus) {
    case 'capture':
      return fraudStatus === 'accept' ? 'settlement' : 'pending';
    case 'settlement':
      return 'settlement';
    case 'pending':
      return 'pending';
    case 'cancel':
      return 'cancel';
    case 'expire':
      return 'expire';
    case 'deny':
    case 'failure':
      return 'failure';
    default:
      return null;
  }
};

// ---------------------------------------------------------------- STOK
// Kembalikan stok item yang sebelumnya dikunci
const releaseItems = async (items) => {
  for (const it of items) {
    if (it.trackStock) {
      await Product.updateOne({ _id: it.product }, { $inc: { stock: it.quantity } });
    }
  }
};

// Kunci stok secara atomik: hanya berhasil bila stok masih cukup saat itu juga,
// sehingga dua pembeli tidak bisa mengambil stok yang sama.
const reserveStock = async (items) => {
  const reserved = [];
  for (const it of items) {
    if (!it.trackStock) continue;
    const updated = await Product.findOneAndUpdate(
      { _id: it.product, stock: { $gte: it.quantity } },
      { $inc: { stock: -it.quantity } },
      { new: true }
    );
    if (!updated) {
      await releaseItems(reserved); // batalkan kunci item sebelumnya
      return { ok: false, failedItem: it };
    }
    reserved.push(it);
  }
  return { ok: true };
};

// Kembalikan stok sebuah transaksi SATU KALI saja (aman bila webhook dan sync datang bersamaan)
const releaseStockFor = async (transaction) => {
  const claimed = await Transaction.findOneAndUpdate(
    { _id: transaction._id, stockReleased: { $ne: true } },
    { $set: { stockReleased: true } }
  );
  if (!claimed) return false;
  await releaseItems(transaction.items);
  transaction.stockReleased = true;
  return true;
};

// Terapkan hasil status Midtrans ke dokumen transaksi (dipakai webhook, sync, dan sweeper)
const applyPaymentUpdate = async (transaction, statusResponse) => {
  const next = mapPaymentStatus(statusResponse.transaction_status, statusResponse.fraud_status);
  if (!next || next === transaction.paymentStatus) return transaction;

  transaction.paymentStatus = next;
  if (next === 'settlement' && !transaction.paidAt) transaction.paidAt = new Date();
  const failed = ['cancel', 'expire', 'failure'].includes(next);
  // Pembayaran gagal/kedaluwarsa pada pesanan yang belum diproses -> otomatis dibatalkan
  if (failed && transaction.orderStatus === 'baru') {
    transaction.orderStatus = 'dibatalkan';
  }
  await transaction.save();
  if (failed) await releaseStockFor(transaction);
  return transaction;
};

// 1. Buat transaksi baru + Snap Token Midtrans
//    Harga & total SELALU dihitung ulang dari database; stok dikunci saat checkout
exports.createTransaction = async (req, res) => {
  let reservedOk = false;
  let orderItems = [];
  try {
    const { items, shippingAddress, contactPhone, note } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Keranjang pesanan kosong' });
    }
    if (!shippingAddress || !String(shippingAddress).trim()) {
      return res.status(400).json({ success: false, message: 'Alamat pengiriman wajib diisi' });
    }

    // Validasi item, lalu gabungkan item yang produknya sama
    const merged = new Map();
    for (const it of items) {
      const qty = Number(it.quantity);
      if (!mongoose.isValidObjectId(it.product) || !Number.isInteger(qty) || qty < 1 || qty > 100) {
        return res.status(400).json({ success: false, message: 'Data item pesanan tidak valid' });
      }
      const key = String(it.product);
      merged.set(key, (merged.get(key) || 0) + qty);
    }

    const products = await Product.find({ _id: { $in: [...merged.keys()] } });
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    for (const [productId, quantity] of merged) {
      const product = productMap.get(productId);
      if (!product) {
        return res.status(400).json({ success: false, message: 'Produk tidak ditemukan' });
      }
      if (product.isAvailable === false) {
        return res.status(400).json({ success: false, message: `Produk "${product.name}" sedang tidak tersedia` });
      }
      const trackStock = product.type !== 'jasa';
      if (trackStock && (product.stock || 0) < quantity) {
        const sisa = Math.max(product.stock || 0, 0);
        return res.status(409).json({
          success: false,
          message: sisa === 0
            ? `Stok "${product.name}" sudah habis`
            : `Stok "${product.name}" tidak mencukupi (tersisa ${sisa})`
        });
      }
      orderItems.push({
        product: product._id,
        name: product.name,
        quantity,
        price: Math.round(product.price), // Midtrans butuh bilangan bulat (Rupiah)
        trackStock
      });
    }

    // Kunci stok secara atomik (pengecekan di atas hanya pesan ramah; ini yang menjamin)
    const reservation = await reserveStock(orderItems);
    if (!reservation.ok) {
      return res.status(409).json({
        success: false,
        message: `Stok "${reservation.failedItem.name}" tidak mencukupi, mungkin baru saja dibeli pelanggan lain`
      });
    }
    reservedOk = true;

    const totalAmount = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const orderId = `TRX-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const phone = (contactPhone || req.user.phone || '').trim();

    const newTransaction = new Transaction({
      orderId,
      user: req.user._id,
      items: orderItems,
      totalAmount,
      shippingAddress: String(shippingAddress).trim(),
      contactPhone: phone,
      note: note ? String(note).trim() : '',
      paymentStatus: 'pending',
      orderStatus: 'baru'
    });

    const parameter = {
      transaction_details: { order_id: orderId, gross_amount: totalAmount },
      item_details: orderItems.map((i) => ({
        id: i.product.toString(),
        price: i.price,
        quantity: i.quantity,
        name: i.name.slice(0, 50) // batas Midtrans: 50 karakter
      })),
      customer_details: {
        first_name: req.user.name || 'Pelanggan BUMDesma',
        email: req.user.email,
        phone: phone || undefined
      }
    };

    const snapTransaction = await snap.createTransaction(parameter);
    newTransaction.snapToken = snapTransaction.token;
    newTransaction.snapRedirectUrl = snapTransaction.redirect_url;
    await newTransaction.save();

    return res.status(201).json({
      success: true,
      message: 'Transaksi berhasil dibuat',
      data: newTransaction
    });
  } catch (error) {
    // Gagal di tengah jalan (Midtrans/DB): kembalikan stok yang sudah dikunci
    if (reservedOk) {
      try {
        await releaseItems(orderItems);
      } catch (e) {
        console.error('GAGAL MENGEMBALIKAN STOK:', e.message);
      }
    }
    console.error('DETAIL ERROR CREATE TRANSACTION:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat transaksi',
      error: error.message
    });
  }
};

// 2. Webhook dari Midtrans (hanya jalan jika backend dapat diakses publik)
exports.handleNotification = async (req, res) => {
  try {
    // notification() memverifikasi status langsung ke server Midtrans
    const statusResponse = await snap.transaction.notification(req.body);
    const transaction = await Transaction.findOne({ orderId: statusResponse.order_id });
    if (!transaction) {
      return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    }
    await applyPaymentUpdate(transaction, statusResponse);
    return res.status(200).json({ status: 'OK' });
  } catch (error) {
    console.error('DETAIL ERROR NOTIFICATION:', error);
    return res.status(500).json({ message: 'Gagal memproses notifikasi', error: error.message });
  }
};

// 3. Sinkronisasi manual status pembayaran ke Midtrans.
//    Dipakai frontend setelah pop-up Snap ditutup, sehingga status tetap ter-update
//    di localhost / saat webhook belum terpasang.
exports.syncPaymentStatus = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ orderId: req.params.orderId });
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    }
    const isOwner = transaction.user.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Bukan pesanan Anda' });
    }

    try {
      const statusResponse = await snap.transaction.status(transaction.orderId);
      await applyPaymentUpdate(transaction, statusResponse);
    } catch (midtransErr) {
      // 404 = pelanggan belum memilih metode bayar -> status tetap "pending"
      if (Number(midtransErr.httpStatusCode) !== 404) {
        console.error('SYNC MIDTRANS ERROR:', midtransErr.message);
        return res.status(502).json({ success: false, message: 'Gagal menghubungi Midtrans' });
      }
    }

    return res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    console.error('DETAIL ERROR SYNC:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Daftar transaksi: admin melihat SEMUA pesanan, customer hanya miliknya
exports.getTransactions = async (req, res) => {
  try {
    const query = {};
    if (req.user.role !== 'admin') query.user = req.user._id;

    if (req.query.orderStatus && ORDER_STATUSES.includes(req.query.orderStatus)) {
      query.orderStatus = req.query.orderStatus;
    }
    if (req.query.paymentStatus) query.paymentStatus = req.query.paymentStatus;

    const transactions = await Transaction.find(query)
      .populate('user', 'name full_name email phone')
      .populate('items.product', 'name price image images')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    console.error('DETAIL ERROR GET TRANSACTIONS:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Admin mengubah status pesanan (baru -> diproses -> dikirim -> selesai, atau dibatalkan)
exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus } = req.body;
    if (!ORDER_STATUSES.includes(orderStatus)) {
      return res.status(400).json({ success: false, message: 'Status pesanan tidak valid' });
    }

    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    // Stok pesanan batal sudah dikembalikan, jadi pesanan tidak boleh dihidupkan lagi
    if (transaction.orderStatus === 'dibatalkan' && orderStatus !== 'dibatalkan') {
      return res.status(400).json({
        success: false,
        message: 'Pesanan yang sudah dibatalkan tidak dapat diaktifkan kembali'
      });
    }

    if (['diproses', 'dikirim', 'selesai'].includes(orderStatus) && transaction.paymentStatus !== 'settlement') {
      return res.status(400).json({
        success: false,
        message: 'Pesanan belum dibayar lunas, tidak bisa diproses/dikirim'
      });
    }

    const cancelling = orderStatus === 'dibatalkan' && transaction.orderStatus !== 'dibatalkan';
    transaction.orderStatus = orderStatus;
    await transaction.save();

    if (cancelling) {
      // Pesanan yang belum dibayar: tutup juga pembayarannya di Midtrans agar tidak dibayar belakangan
      if (transaction.paymentStatus === 'pending' && typeof snap.transaction.cancel === 'function') {
        try {
          await snap.transaction.cancel(transaction.orderId);
        } catch (e) {
          console.error('CANCEL MIDTRANS (diabaikan):', e.message);
        }
      }
      await releaseStockFor(transaction);
    }

    await transaction.populate('user', 'name full_name email phone');
    return res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    console.error('DETAIL ERROR UPDATE ORDER STATUS:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 6. Sapu pesanan "menunggu bayar" yang sudah melewati masa berlaku pembayaran,
//    agar stok yang dikunci tidak tertahan selamanya. Dijalankan berkala oleh server.js.
exports.expireStalePending = async () => {
  const cutoff = new Date(Date.now() - STALE_PENDING_MS);
  const stale = await Transaction.find({ paymentStatus: 'pending', createdAt: { $lt: cutoff } });
  let released = 0;
  for (const trx of stale) {
    try {
      const statusResponse = await snap.transaction.status(trx.orderId);
      await applyPaymentUpdate(trx, statusResponse); // bisa saja ternyata sudah lunas
    } catch (e) {
      if (Number(e.httpStatusCode) === 404) {
        // Tidak pernah dibayar dan tidak dikenal Midtrans -> kedaluwarsa
        trx.paymentStatus = 'expire';
        if (trx.orderStatus === 'baru') trx.orderStatus = 'dibatalkan';
        await trx.save();
        await releaseStockFor(trx);
        released += 1;
      } else {
        console.error('SWEEP MIDTRANS ERROR:', trx.orderId, e.message);
      }
    }
  }
  return released;
};
