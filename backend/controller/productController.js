const fs = require('fs');
const path = require('path');
const Product = require('../models/product');
const { UPLOAD_DIR } = require('../middleware/upload');

// 1. Ambil semua produk
const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// 2. Detail produk
const getProductDetail = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    console.error('Error fetching product detail:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// 3. Tambah produk (admin). Field form: tipe = satuan komoditas
const createProduct = async (req, res) => {
  try {
    const { name, price, category, condition, tipe, description, stock } = req.body;

    // Simpan sebagai URL relatif yang disajikan oleh express.static('/uploads')
    const imagePaths = (req.files || []).map((file) => `/uploads/${file.filename}`);

    // Stok hanya berlaku untuk barang; produk jasa tidak dibatasi stok
    const isJasa = category === 'Jasa & Layanan';
    let stockValue = 0;
    if (!isJasa) {
      stockValue = stock === undefined || stock === '' ? 0 : Number(stock);
      if (!Number.isInteger(stockValue) || stockValue < 0 || stockValue > 1000000) {
        return res.status(400).json({ message: 'Stok harus berupa bilangan bulat 0 atau lebih' });
      }
    }

    const newProduct = new Product({
      name,
      price,
      category,
      condition: condition || 'new',
      unit: tipe || '',
      type: category === 'Jasa & Layanan' ? 'jasa' : 'barang',
      description,
      stock: stockValue,
      images: imagePaths,
      image: imagePaths[0] || ''
    });

    const savedProduct = await newProduct.save();
    res.status(201).json(savedProduct);
  } catch (err) {
    console.error('Error creating product:', err);
    const status = err.name === 'ValidationError' ? 400 : 500;
    res.status(status).json({ message: 'Gagal menyimpan produk ke database', error: err.message });
  }
};

// 4. Hapus produk (admin) + file gambarnya
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    (product.images || []).forEach((img) => {
      if (typeof img === 'string' && img.startsWith('/uploads/')) {
        fs.unlink(path.join(UPLOAD_DIR, path.basename(img)), () => {});
      }
    });

    res.json({ message: 'Produk dihapus' });
  } catch (err) {
    console.error('Error deleting product:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// 5. Ubah stok produk (admin)
const updateStock = async (req, res) => {
  try {
    const raw = req.body.stock;
    // null/kosong harus ditolak (Number(null) bernilai 0 dan akan lolos tanpa pengecekan ini)
    const stock = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
    if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
      return res.status(400).json({ message: 'Stok harus berupa bilangan bulat 0 atau lebih' });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, { stock }, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    console.error('Error updating stock:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { getAllProducts, getProductDetail, createProduct, deleteProduct, updateStock };
