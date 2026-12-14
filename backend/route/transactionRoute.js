const express = require('express');
const router = express.Router();
const ctrl = require('../controller/transactionController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Webhook Midtrans (publik, diverifikasi ke server Midtrans)
router.post('/notification', ctrl.handleNotification);

// Customer
router.post('/create', protect, ctrl.createTransaction);
router.get('/:orderId/sync', protect, ctrl.syncPaymentStatus);

// Customer: pesanan miliknya | Admin: semua pesanan
router.get('/', protect, ctrl.getTransactions);

// Admin: ubah status pesanan
router.patch('/:id/status', protect, adminOnly, ctrl.updateOrderStatus);

router.get('/export/csv', protect, ctrl.exportTransactionsCsv);
router.get('/', protect, ctrl.getTransactions);

module.exports = router;