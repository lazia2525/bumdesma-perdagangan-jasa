const mongoose = require('mongoose');
const Transaction = require('../models/transaction');
const Product = require('../models/product');
const snap = require('../utils/midtrans');

// ================================================================
// KONSTANTA
// ================================================================
const ORDER_STATUSES = Transaction.ORDER_STATUSES;
const PAYMENT_STATUSES = ['pending', 'settlement', 'cancel', 'expire', 'failure'];

// Masa berlaku default pembayaran Snap = 24 jam; beri jeda 1 jam sebelum dianggap kedaluwarsa
const STALE_PENDING_MS = 25 * 60 * 60 * 1000;

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000; // WIB = UTC+7
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ================================================================
// HELPER: PEMBAYARAN MIDTRANS
// ================================================================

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

// ================================================================
// HELPER: STOK
// ================================================================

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

// ================================================================
// HELPER: FILTER DAFTAR TRANSAKSI (dipakai daftar + ekspor CSV)
// ================================================================

// Error validasi input -> dibalas 400
const badRequest = (message) => {
  const err = new Error(message);
  err.status = 400;
  return err;
};

// Balas error: 400 untuk kesalahan input, 500 untuk sisanya
const sendError = (res, error, logLabel) => {
  if (error.status === 400) {
    return res.status(400).json({ success: false, message: error.message });
  }
  console.error(logLabel, error);
  return res.status(500).json({ success: false, message: error.message });
};

// Apakah `date` jatuh pada tanggal `value` (yyyy-mm-dd) menurut WIB?
// Dipakai untuk menolak tanggal yang tidak ada, misalnya 2026-02-31.
const isSameWibDay = (date, value) =>
  new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10) === value;

// Ubah "yyyy-mm-dd" menjadi Date (WIB). endOfDay=true -> 23:59:59.999
const parseDateParam = (value, name, endOfDay = false) => {
  if (!DATE_RE.test(value)) {
    throw badRequest(`Format "${name}" harus yyyy-mm-dd`);
  }
  const time = endOfDay ? '23:59:59.999' : '00:00:00.000';
  const date = new Date(`${value}T${time}+07:00`);
  if (isNaN(date.getTime()) || !isSameWibDay(date, value)) {
    throw badRequest(`Tanggal "${name}" tidak valid`);
  }
  return date;
};

// Susun query Mongoose dari hak akses + query string:
//   ?orderStatus=&paymentStatus=&dari=yyyy-mm-dd&sampai=yyyy-mm-dd
const buildTransactionQuery = (req) => {
  const { orderStatus, paymentStatus, dari, sampai } = req.query;
  const query = {};

  // Admin melihat semua pesanan, customer hanya miliknya
  if (req.user.role !== 'admin') query.user = req.user._id;

  // Filter field: status pesanan
  if (orderStatus) {
    if (!ORDER_STATUSES.includes(orderStatus)) {
      throw badRequest(`orderStatus tidak valid. Pilihan: ${ORDER_STATUSES.join(', ')}`);
    }
    query.orderStatus = orderStatus;
  }

  // Filter status pembayaran (dipertahankan agar frontend lama tetap jalan)
  if (paymentStatus) {
    if (!PAYMENT_STATUSES.includes(paymentStatus)) {
      throw badRequest(`paymentStatus tidak valid. Pilihan: ${PAYMENT_STATUSES.join(', ')}`);
    }
    query.paymentStatus = paymentStatus;
  }

  // Filter rentang tanggal (berdasarkan createdAt)
  if (dari || sampai) {
    const from = dari ? parseDateParam(dari, 'dari') : null;
    const to = sampai ? parseDateParam(sampai, 'sampai', true) : null;
    if (from && to && from > to) {
      throw badRequest('Tanggal "dari" tidak boleh lebih besar dari "sampai"');
    }
    query.createdAt = {};
    if (from) query.createdAt.$gte = from;
    if (to) query.createdAt.$lte = to;
  }

  return query;
};

// ================================================================
// HELPER: CSV
// ================================================================

// Bungkus sel dengan tanda kutip; lindungi dari injeksi formula Excel (=, +, -, @)
const csvCell = (value) => {
  let text = value === undefined || value === null ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

// Format tanggal ke "yyyy-mm-dd hh:mm" waktu WIB
const formatWib = (date) =>
  new Date(new Date(date).getTime() + WIB_OFFSET_MS)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

const CSV_HEADER = [
  'Order ID',
  'Tanggal (WIB)',
  'Customer',
  'Email',
  'Telepon',
  'Item',
  'Total (Rp)',
  'Status Pesanan',
  'Status Pembayaran',
  'Alamat Pengiriman'
];

const toCsvRow = (t) => [
  t.orderId,
  formatWib(t.createdAt),
  t.user?.name || t.user?.full_name,
  t.user?.email,
  t.contactPhone || t.user?.phone,
  (t.items || []).map((i) => `${i.name} x${i.quantity}`).join('; '),
  t.totalAmount,
  t.orderStatus,
  t.paymentStatus,
  t.shippingAddress
];

// ================================================================
// ENDPOINT
// ================================================================

// 1. Buat transaksi baru + Snap Token Midtrans
//    Harga & total SELALU dihitung ulang dari database; stok dikunci saat checkout
exports.createTransaction = async (req, res) => {
  let reservedOk = false;
  const orderItems = [];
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
//    Filter: ?orderStatus=&paymentStatus=&dari=yyyy-mm-dd&sampai=yyyy-mm-dd
exports.getTransactions = async (req, res) => {
  try {
    const query = buildTransactionQuery(req);

    const transactions = await Transaction.find(query)
      .populate('user', 'name full_name email phone')
      .populate('items.product', 'name price image images')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    return sendError(res, error, 'DETAIL ERROR GET TRANSACTIONS:');
  }
};

// 5. Ekspor CSV dengan filter yang SAMA persis dengan getTransactions
exports.exportTransactionsCsv = async (req, res) => {
  try {
    const query = buildTransactionQuery(req);

    const transactions = await Transaction.find(query)
      .populate('user', 'name full_name email phone')
      .sort({ createdAt: -1 })
      .lean();

    const csv = [CSV_HEADER, ...transactions.map(toCsvRow)]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n');

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="transaksi-${stamp}.csv"`);
    return res.status(200).send('\uFEFF' + csv); // BOM agar Excel membaca UTF-8
  } catch (error) {
    return sendError(res, error, 'DETAIL ERROR EXPORT CSV:');
  }
};

// 6. Admin mengubah status pesanan (baru -> diproses -> dikirim -> selesai, atau dibatalkan)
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

// 7. Sapu pesanan "menunggu bayar" yang sudah melewati masa berlaku pembayaran,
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