const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Product = require('./models/product'); // Sesuaikan jika nama file model produk kamu berbeda (misal: Product.js)

dotenv.config();

const sampleProducts = [
  {
    name: 'Kemeja Pria Slim Fit Premium',
    price: 349000,
    category: 'Men Fashion',
    condition: 'new',
    tipe: 'pakaian',
    description: 'Kemeja pria berkualitas tinggi dengan bahan katun premium yang sangat nyaman dipakai.',
    images: ['https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=500'],
    rating: 4.8,
    sold: 120
  },
  {
    name: 'Dress Wanita Modern',
    price: 425000,
    category: 'Women Fashion',
    condition: 'new',
    tipe: 'pakaian',
    description: 'Dress wanita elegan dengan bahan jatuh dan adem, cocok untuk acara formal maupun kasual.',
    images: ['https://images.unsplash.com/photo-1539008835657-9e8e9680e956?w=500'],
    rating: 4.7,
    sold: 85
  },
  {
    name: 'Smartphone Flagship 2026',
    price: 12999000,
    category: 'Gadget',
    condition: 'new',
    tipe: 'elektronik',
    description: 'Smartphone layar AMOLED 120Hz dengan performa chipset terbaik dan kamera jernih.',
    images: ['https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?w=500'],
    rating: 4.9,
    sold: 42
  },
  {
    name: 'Set Skincare Lengkap',
    price: 899000,
    category: 'Health And Beauty',
    condition: 'new',
    tipe: 'kecantikan',
    description: 'Paket perawatan wajah lengkap untuk mencerahkan dan menjaga kelembaban kulit.',
    images: ['https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=500'],
    rating: 4.6,
    sold: 64
  },
  {
    name: 'Sepatu Running Premium',
    price: 1250000,
    category: 'Sport',
    condition: 'new',
    tipe: 'sepatu',
    description: 'Sepatu lari sol empuk dengan sirkulasi udara maksimal untuk kenyamanan berolahraga.',
    images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500'],
    rating: 4.8,
    sold: 95
  }
];

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/bumdesma_ecommerce');
    console.log('✅ Connected to MongoDB...');

    // Membersihkan data produk lama (jika ada)
    await Product.deleteMany();
    console.log('🗑️  Data produk lama dibersihkan.');

    // Memasukkan produk baru
    await Product.insertMany(sampleProducts);
    console.log('🎉 Berhasil menambahkan 5 produk sampel ke database!');

    process.exit();
  } catch (error) {
    console.error('❌ Gagal memasukkan data sampel:', error);
    process.exit(1);
  }
};

seedData();