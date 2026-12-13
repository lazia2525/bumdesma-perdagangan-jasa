const express = require('express');
const router = express.Router();
const { getStats, getCustomers } = require('../controller/adminController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.use(protect, adminOnly);

router.get('/stats', getStats);
router.get('/customers', getCustomers);

module.exports = router;
