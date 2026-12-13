const express = require('express');
const { getAllProducts, getProductDetail, createProduct, deleteProduct, updateStock } = require('../controller/productController');
const upload = require('../middleware/upload');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getAllProducts);
router.get('/:id', getProductDetail);

// Hanya admin yang boleh menambah / menghapus produk
router.post('/', protect, adminOnly, upload.array('images', 5), createProduct);
router.delete('/:id', protect, adminOnly, deleteProduct);
router.patch('/:id/stock', protect, adminOnly, updateStock);

module.exports = router;
