import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import NavbarComponent from '../../components/NavbarComponent';
import { useAuth } from '../../contexts/AuthContext';
import { API_URL, resolveImage } from '../../config';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isLoved, setIsLoved] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [showFullscreenCarousel, setShowFullscreenCarousel] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [qty, setQty] = useState(1);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [checkoutError, setCheckoutError] = useState('');

  useEffect(() => {
    const fetchProduct = async () => {
      if (!id) {
        setError('ID produk tidak ditemukan');
        setLoading(false);
        return;
      }

      try {
        const res = await axios.get(`${API_URL}/api/products/${id}`);
        setProduct(res.data);
        setLoading(false);
      } catch (err) {
        console.error('Gagal mengambil data produk:', err);
        setError('Produk tidak ditemukan atau terjadi kesalahan');
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  // Format mata uang Rupiah
  const formatPrice = (price) => {
    if (!price && price !== 0) return 'Rp 0';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  // Buka form checkout (alamat dipakai dari profil jika sudah diisi)
  const openCheckout = () => {
    if (!token) {
      alert('Silakan login terlebih dahulu untuk melakukan pembelian.');
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    setAddress((prev) => prev || user?.address || '');
    setPhone((prev) => prev || user?.phone || '');
    setCheckoutError('');
    setShowCheckout(true);
  };

  // Minta backend memeriksa status bayar ke Midtrans (webhook tidak jalan di localhost)
  const syncStatus = async (orderId) => {
    try {
      await axios.get(`${API_URL}/api/transactions/${orderId}/sync`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error('Gagal sinkron status pembayaran:', err);
    }
  };

  // Buat pesanan (harga dihitung server) lalu buka pop-up pembayaran Midtrans Snap
  const submitCheckout = async () => {
    if (!address.trim()) {
      setCheckoutError('Alamat pengiriman wajib diisi.');
      return;
    }
    setIsProcessing(true);
    setCheckoutError('');

    try {
      const response = await axios.post(
        `${API_URL}/api/transactions/create`,
        {
          items: [{ product: product._id, quantity: qty }],
          shippingAddress: address.trim(),
          contactPhone: phone.trim(),
          note: note.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const order = response.data.data;
      setShowCheckout(false);

      // Apa pun hasil pop-up, pesanan sudah tersimpan -> lihat statusnya di "Pesanan Saya"
      const finish = async () => {
        await syncStatus(order.orderId);
        navigate('/my-orders');
      };

      if (window.snap && order.snapToken) {
        window.snap.pay(order.snapToken, {
          onSuccess: finish,
          onPending: finish,
          onError: finish,
          onClose: finish,
        });
      } else {
        alert('Script Midtrans belum dimuat. Pesanan tersimpan, selesaikan pembayaran dari menu Pesanan Saya.');
        navigate('/my-orders');
      }
    } catch (err) {
      console.error('Gagal membuat transaksi:', err);
      setCheckoutError(err.response?.data?.message || 'Terjadi kesalahan saat memproses transaksi.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Fungsi Kontak WhatsApp Penjual / Admin BUMDesma
  const handleBuyWA = () => {
    const rawPhone = product?.seller_id?.phone || product?.phone || '081234567890';
    const phone = rawPhone.replace(/^0/, '62');
    
    const message = `Halo, saya tertarik dengan produk *${product.name}* (Harga: ${formatPrice(product.price)}) di BUMDesma Rusa Emas. Apakah produk ini masih tersedia?`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const toggleWishlist = () => {
    setIsLoved(!isLoved);
  };

  if (error) {
    return (
      <div className="min-h-screen bg-white text-gray-800 relative">
        <NavbarComponent />
        <div className="flex items-center justify-center pt-24 px-6 pb-12 bg-[#FFF5E4]">
          <div className="w-full max-w-5xl bg-white rounded-2xl shadow-xl p-10 space-y-6 text-center">
            <h2 className="text-2xl font-semibold text-red-500">{error}</h2>
            <p>Pastikan URL yang Anda akses sudah benar.</p>
            <button
              onClick={() => navigate('/product-list')}
              className="bg-amber-500 hover:bg-amber-600 text-white px-6 py-2 rounded-md transition-all duration-300"
            >
              Kembali ke Daftar Produk
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !product) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#FFF5E4]">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-700 font-medium">Memuat detail produk...</p>
      </div>
    );
  }

  const FALLBACK_IMG = 'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=800&q=80';
  const productImages = (() => {
    const list = (Array.isArray(product.images) ? product.images : []).filter(Boolean);
    if (list.length === 0 && product.image && product.image.trim() !== '') list.push(product.image);
    return list.length > 0 ? list.map(resolveImage) : [FALLBACK_IMG];
  })();

  return (
    <div className="min-h-screen bg-white text-gray-800 relative">
      <NavbarComponent />

      <div className="pt-24 px-6 pb-12 bg-[#FFF5E4]">
        <div className="w-full max-w-6xl mx-auto bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="p-6 md:p-10">
            {/* Breadcrumb Navigation */}
            <div className="flex items-center text-sm text-gray-500 mb-6">
              <span className="hover:text-amber-500 cursor-pointer" onClick={() => navigate('/')}>Beranda</span>
              <span className="mx-2">/</span>
              <span className="hover:text-amber-500 cursor-pointer" onClick={() => navigate('/product-list')}>Produk</span>
              <span className="mx-2">/</span>
              <span className="text-amber-500 font-medium">{product.name}</span>
            </div>

            <div className="grid md:grid-cols-2 gap-10 items-start">
              {/* Main Image Carousel */}
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-xl shadow-md bg-gray-100 aspect-square">
                  <img
                    src={productImages[activeImage]}
                    alt={product.name}
                    className="object-cover w-full h-full transition-transform duration-500 hover:scale-105 cursor-pointer"
                    onClick={() => setShowFullscreenCarousel(true)}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = 'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=800&q=80';
                    }}
                  />

                  {productImages.length > 1 && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImage((prev) => (prev === 0 ? productImages.length - 1 : prev - 1));
                        }}
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-white bg-opacity-80 hover:bg-opacity-100 rounded-full p-2 text-gray-800 shadow-md"
                      >
                        ❮
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImage((prev) => (prev === productImages.length - 1 ? 0 : prev + 1));
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-white bg-opacity-80 hover:bg-opacity-100 rounded-full p-2 text-gray-800 shadow-md"
                      >
                        ❯
                      </button>
                    </>
                  )}
                </div>

                {/* Thumbnail Gallery */}
                {productImages.length > 1 && (
                  <div className="flex space-x-2 overflow-x-auto pb-2">
                    {productImages.map((img, index) => (
                      <div
                        key={index}
                        onClick={() => setActiveImage(index)}
                        className={`cursor-pointer rounded-lg overflow-hidden w-20 h-20 flex-shrink-0 border-2 transition-all ${
                          activeImage === index ? 'border-amber-500 scale-105' : 'border-gray-200 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img 
                          src={img} 
                          alt={`${product.name} view ${index + 1}`} 
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=500&q=80';
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Info */}
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between">
                    <h1 className="text-3xl font-bold text-gray-900">{product.name}</h1>
                    <button
                      onClick={toggleWishlist}
                      className={`p-3 rounded-full transition-all ${
                        isLoved ? 'bg-red-50 text-red-500' : 'bg-gray-100 text-gray-400 hover:text-red-500'
                      }`}
                    >
                      ❤️
                    </button>
                  </div>
                  <div className="flex items-center mt-2 text-sm text-gray-500">
                    <span className="text-amber-500 font-medium">★ {product.rating || '4.8'}</span>
                    <span className="mx-2">|</span>
                    <span>Terjual {product.sold || '50'}+</span>
                  </div>
                </div>

                <div className="py-4 border-t border-b border-gray-100">
                  <div className="text-3xl font-bold text-amber-600">
                    {formatPrice(product.price)}
                  </div>
                </div>

                {/* Deskripsi Produk */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-lg text-gray-900">Deskripsi Produk</h3>
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                    <p className="text-gray-700 whitespace-pre-line leading-relaxed text-sm">
                      {product.description || 'Tidak ada deskripsi produk.'}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-6 border-t border-gray-100">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <button
                      onClick={openCheckout}
                      disabled={isProcessing || product.isAvailable === false}
                      className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-3 rounded-lg text-base font-medium w-full transition-all shadow-sm flex items-center justify-center disabled:bg-gray-400"
                    >
                      {product.isAvailable === false ? 'Stok Tidak Tersedia' : isProcessing ? 'Memproses...' : 'Beli Sekarang'}
                    </button>

                    <button
                      onClick={handleBuyWA}
                      className="border border-amber-500 text-amber-600 hover:bg-amber-50 px-4 py-3 rounded-lg text-base font-medium w-full transition-all flex items-center justify-center"
                    >
                      Tanya Penjual (WhatsApp)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Checkout */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-60 flex items-center justify-center p-4" onClick={() => !isProcessing && setShowCheckout(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Konfirmasi Pesanan</h3>
                <p className="text-sm text-gray-500 line-clamp-1">{product.name}</p>
              </div>
              <button onClick={() => setShowCheckout(false)} className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
            </div>

            <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
              <span className="text-sm font-semibold text-gray-700">Jumlah</span>
              <div className="flex items-center space-x-3">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-8 h-8 rounded-lg border border-gray-300 font-bold hover:bg-gray-100">−</button>
                <span className="w-6 text-center font-bold">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(100, q + 1))} className="w-8 h-8 rounded-lg border border-gray-300 font-bold hover:bg-gray-100">+</button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Alamat Pengiriman <span className="text-red-500">*</span></label>
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={3}
                placeholder="Nama jalan, RT/RW, desa, kecamatan, kabupaten"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">No. WhatsApp / Telepon</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Catatan (opsional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
              <span className="text-sm text-gray-600">Total</span>
              <span className="text-xl font-extrabold text-amber-600">{formatPrice((product.price || 0) * qty)}</span>
            </div>

            {checkoutError && <div className="p-2.5 bg-red-50 text-red-600 rounded-lg text-xs">{checkoutError}</div>}

            <button
              onClick={submitCheckout}
              disabled={isProcessing}
              className="w-full bg-amber-500 hover:bg-amber-600 disabled:bg-gray-400 text-white py-3 rounded-xl font-bold transition-all"
            >
              {isProcessing ? 'Memproses...' : 'Lanjut ke Pembayaran'}
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Image Modal */}
      {showFullscreenCarousel && (
        <div 
          className="fixed inset-0 z-50 bg-black bg-opacity-90 flex items-center justify-center p-4"
          onClick={() => setShowFullscreenCarousel(false)}
        >
          <button
            onClick={() => setShowFullscreenCarousel(false)}
            className="absolute top-6 right-6 text-white text-3xl font-bold hover:text-amber-400"
          >
            ✕
          </button>
          <img
            src={productImages[activeImage]}
            alt={product.name}
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
}