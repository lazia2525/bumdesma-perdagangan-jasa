import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { HiSearch, HiOutlineHeart, HiOutlineShoppingCart, HiOutlineEye, HiOutlineCheckCircle } from 'react-icons/hi';
import NavbarComponent from '../../components/NavbarComponent';
import { API_URL, PRODUCT_CATEGORIES, productImage, formatRupiah } from '../../config';

const ProductCatalog = () => {
    const navigate = useNavigate();

    // State data produk dari backend
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    // Kategori Khas BUMDesma Rancakalong
    const categories = [{ name: 'All', icon: '🛍️', label: 'Semua Produk' }, ...PRODUCT_CATEGORIES];

    // State untuk Pencarian & Filter
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');

    // Ambil data produk dari Backend MongoDB
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const res = await axios.get(`${API_URL}/api/products`);
                let productData = [];
                if (Array.isArray(res.data)) {
                    productData = res.data;
                } else if (res.data && Array.isArray(res.data.data)) {
                    productData = res.data.data;
                } else if (res.data && Array.isArray(res.data.products)) {
                    productData = res.data.products;
                }
                setProducts(productData);
            } catch (err) {
                console.error('Gagal mengambil data produk dari backend:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, []);

    const formatPrice = formatRupiah;

    // Filter produk berdasarkan Kategori dan Pencarian Text
    const filteredProducts = products.filter((p) => {
        const matchesCategory =
            selectedCategory === 'All' ||
            (p.category && p.category.toLowerCase() === selectedCategory.toLowerCase());

        const matchesSearch =
            !searchQuery ||
            (p.name && p.name.toLowerCase().includes(searchQuery.toLowerCase()));

        return matchesCategory && matchesSearch;
    });

    return (
        <div className="min-h-screen bg-emerald-50/30 text-gray-800">
            <NavbarComponent />

            {/* Banner Utama Identitas BUMDesma */}
            <section className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white pt-28 pb-12 px-4 shadow-lg">
                <div className="container mx-auto text-center max-w-4xl">
                    <span className="inline-block bg-amber-400/20 text-amber-300 text-xs font-semibold px-3 py-1 rounded-full border border-amber-400/30 mb-3 tracking-wide uppercase">
                        Unit Perdagangan & Jasa
                    </span>
                    <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-tight">
                        Katalog Produk BUMDesma Rusa Emas
                    </h1>
                    <p className="mt-3 text-emerald-100 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
                        Pusat komoditas unggulan, hasil tani, kuliner, dan produk kreatif karya masyarakat Kecamatan Rancakalong.
                    </p>
                    
                    {/* Ringkasan Keunggulan */}
                    <div className="mt-8 grid grid-cols-2 md:grid-cols-3 gap-4 border-t border-emerald-700/50 pt-6 max-w-2xl mx-auto text-xs md:text-sm">
                        <div className="flex items-center justify-center space-x-2 text-emerald-100">
                            <HiOutlineCheckCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                            <span>100% Produk Asli Desa</span>
                        </div>
                        <div className="flex items-center justify-center space-x-2 text-emerald-100">
                            <HiOutlineCheckCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                            <span>Pemberdayaan UMKM</span>
                        </div>
                        <div className="flex items-center justify-center space-x-2 text-emerald-100 col-span-2 md:col-span-1">
                            <HiOutlineCheckCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                            <span>Transaksi Aman & Resmi</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Content Area */}
            <div className="container mx-auto px-4 py-8 max-w-7xl">
                
                {/* Search Bar & Dropdown Filter */}
                <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-emerald-100/80 mb-8 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:flex-1">
                        <HiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-emerald-600 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="Cari produk komoditas, kuliner, atau kerajinan..."
                            className="w-full pl-11 pr-4 py-2.5 bg-emerald-50/40 border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-sm transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="w-full md:w-auto flex items-center space-x-3">
                        <label className="text-xs font-semibold text-gray-500 whitespace-nowrap">Filter Kategori:</label>
                        <select
                            className="w-full md:w-auto bg-emerald-50/40 border border-emerald-200 text-gray-700 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                        >
                            {categories.map((cat) => (
                                <option key={cat.name} value={cat.name}>
                                    {cat.icon} {cat.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Horizontal Category Quick Filter */}
                <div className="mb-10 overflow-x-auto pb-2 scrollbar-none">
                    <div className="flex space-x-3">
                        {categories.map((cat) => (
                            <button
                                key={cat.name}
                                onClick={() => setSelectedCategory(cat.name)}
                                className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap flex-shrink-0 ${
                                    selectedCategory === cat.name
                                        ? 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20 scale-105'
                                        : 'bg-white text-gray-600 hover:bg-emerald-50 hover:text-emerald-800 border border-emerald-100 shadow-sm'
                                }`}
                            >
                                <span className="text-base">{cat.icon}</span>
                                <span>{cat.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Loading State */}
                {loading ? (
                    <div className="flex flex-col justify-center items-center py-24">
                        <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                        <p className="mt-4 text-emerald-800 font-semibold text-sm">Memuat katalog BUMDesma...</p>
                    </div>
                ) : filteredProducts.length > 0 ? (
                    /* Product Grid */
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {filteredProducts.map((product) => {
                            const productId = product._id || product.id;
                            
                            const imgSrc = productImage(product);

                            return (
                                <div
                                    key={productId}
                                    className="group bg-white rounded-2xl border border-emerald-100/80 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden"
                                >
                                    <div>
                                        {/* Card Header Image */}
                                        <div
                                            className="relative overflow-hidden bg-gray-100 aspect-square cursor-pointer"
                                            onClick={() => navigate(`/products/${productId}`)}
                                        >
                                            <img
                                                src={imgSrc}
                                                alt={product.name}
                                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                                                onError={(e) => {
                                                    e.target.onerror = null;
                                                    e.target.src = 'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=500&q=80';
                                                }}
                                            />
                                            {/* Badge Khas Desa */}
                                            <span className="absolute top-3 left-3 bg-emerald-800/90 text-emerald-50 text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm backdrop-blur-sm">
                                                UMKM Rancakalong
                                            </span>

                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    alert('Item ditambahkan ke favorit');
                                                }}
                                                className="absolute top-3 right-3 p-2 bg-white/80 hover:bg-white rounded-full text-gray-400 hover:text-red-500 transition-colors shadow-sm backdrop-blur-sm"
                                            >
                                                <HiOutlineHeart className="w-4 h-4" />
                                            </button>
                                        </div>

                                        {/* Info Produk */}
                                        <div className="p-4">
                                            <div className="flex items-center justify-between text-[11px] text-emerald-700 font-semibold uppercase tracking-wider mb-1">
                                                <span>{product.category || 'Komoditas Desa'}</span>
                                            </div>
                                            <h3
                                                className="font-bold text-gray-800 text-base cursor-pointer hover:text-emerald-700 line-clamp-1 transition-colors"
                                                onClick={() => navigate(`/products/${productId}`)}
                                            >
                                                {product.name}
                                            </h3>
                                            <div className="mt-3 flex items-baseline justify-between">
                                                <p className="font-extrabold text-amber-600 text-lg">
                                                    {formatPrice(product.price)}
                                                </p>
                                                <span className="text-[11px] text-gray-400">Stok Tersedia</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="p-4 pt-0 grid grid-cols-2 gap-2">
                                        <Link
                                            to={`/products/${productId}`}
                                            className="flex items-center justify-center text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl py-2.5 transition-colors shadow-sm"
                                        >
                                            <HiOutlineShoppingCart className="mr-1.5 w-4 h-4" />
                                            Beli
                                        </Link>
                                        <Link
                                            to={`/products/${productId}`}
                                            className="flex items-center justify-center text-xs border border-emerald-200 hover:bg-emerald-50 text-emerald-800 font-semibold rounded-xl py-2.5 transition-colors"
                                        >
                                            <HiOutlineEye className="mr-1.5 w-4 h-4" />
                                            Detail
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* Empty State */
                    <div className="text-center py-20 bg-white rounded-2xl border border-emerald-100 shadow-sm p-8 max-w-lg mx-auto">
                        <div className="text-4xl mb-3">🌾</div>
                        <h3 className="text-gray-800 font-bold text-lg">Produk Tidak Ditemukan</h3>
                        <p className="text-gray-500 text-sm mt-1">
                            Belum ada produk untuk kategori atau pencarian yang dipilih.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProductCatalog;