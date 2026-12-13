import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { 
  HiOutlineShoppingBag, 
  HiOutlineClock, 
  HiOutlineCheckCircle, 
  HiOutlineUser, 
  HiOutlineArrowRight,
  HiOutlineCreditCard
} from 'react-icons/hi';
import NavbarComponent from '../components/NavbarComponent';
import { useAuth } from '../contexts/AuthContext';
import { API_URL, ORDER_LABEL } from '../config';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Ambil data transaksi/pesanan pengguna dari Backend
  useEffect(() => {
    const fetchUserTransactions = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await axios.get(`${API_URL}/api/transactions`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTransactions(res.data.data || res.data || []);
      } catch (err) {
        console.error('Gagal mengambil data transaksi:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserTransactions();
  }, []);

  // Format mata uang Rupiah
  const formatPrice = (price) => {
    if (!price && price !== 0) return 'Rp 0';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  // Ringkasan Statistik Pesanan
  const totalOrders = transactions.length;
  const pendingOrders = transactions.filter(t => t.paymentStatus === 'pending').length;
  const completedOrders = transactions.filter(t => t.paymentStatus === 'settlement').length;

  return (
    <div className="min-h-screen bg-emerald-50/30 text-gray-800">
      <NavbarComponent />

      {/* Header Banner Dashboard */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white pt-24 pb-12 px-4 shadow-md">
        <div className="container mx-auto max-w-7xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="bg-amber-400/20 text-amber-300 text-xs font-semibold px-3 py-1 rounded-full border border-amber-400/30 tracking-wide uppercase">
              Panel Pengguna & Mitra
            </span>
            <h1 className="text-2xl md:text-4xl font-extrabold mt-2">
              Selamat Datang, {user?.username || 'Pelanggan BUMDesma'}! 👋
            </h1>
            <p className="text-emerald-200 text-xs md:text-sm mt-1">
              Pantau transaksi belanja produk komoditas dan aktivitas akun BUMDesma Rusa Emas Rancakalong Anda.
            </p>
          </div>

          <Link
            to="/product-list"
            className="bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs md:text-sm font-bold px-5 py-2.5 rounded-xl transition-all shadow-md flex items-center space-x-2"
          >
            <span>Jelajahi Katalog Produk</span>
            <HiOutlineArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Main Content Dashboard */}
      <div className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
        
        {/* Ringkasan Kartu Statistik */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm flex items-center space-x-4">
            <div className="p-3.5 bg-emerald-100 text-emerald-800 rounded-xl">
              <HiOutlineShoppingBag className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Total Pesanan</p>
              <h3 className="text-2xl font-black text-gray-800">{totalOrders}</h3>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm flex items-center space-x-4">
            <div className="p-3.5 bg-amber-100 text-amber-800 rounded-xl">
              <HiOutlineClock className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Menunggu Pembayaran</p>
              <h3 className="text-2xl font-black text-amber-600">{pendingOrders}</h3>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm flex items-center space-x-4">
            <div className="p-3.5 bg-teal-100 text-teal-800 rounded-xl">
              <HiOutlineCheckCircle className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Transaksi Selesai</p>
              <h3 className="text-2xl font-black text-teal-700">{completedOrders}</h3>
            </div>
          </div>
        </div>

        {/* Tabel Riwayat Transaksi Terbaru */}
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Riwayat Pesanan Terbaru</h2>
              <p className="text-xs text-gray-500">Daftar transaksi produk lokal & komoditas Rancakalong</p>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/my-orders" className="text-xs text-emerald-700 font-bold hover:underline">Lihat Semua</Link>
              <Link to="/product-list" className="text-xs text-emerald-700 font-bold hover:underline">+ Belanja Lagi</Link>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-emerald-800 font-semibold text-sm">
              <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              Memuat data transaksi...
            </div>
          ) : transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-emerald-50/60 text-emerald-900 uppercase text-[11px] font-bold tracking-wider border-b border-emerald-100">
                    <th className="py-3.5 px-6">ID Transaksi</th>
                    <th className="py-3.5 px-6">Tanggal</th>
                    <th className="py-3.5 px-6">Total Tagihan</th>
                    <th className="py-3.5 px-6">Status Pembayaran</th>
                    <th className="py-3.5 px-6 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                  {transactions.slice(0, 5).map((item) => {
                    const isSuccess = item.paymentStatus === 'settlement';
                    const isPending = item.paymentStatus === 'pending';

                    return (
                      <tr key={item._id || item.id} className="hover:bg-emerald-50/30 transition-colors">
                        <td className="py-4 px-6 font-mono text-xs font-bold text-gray-800">
                          {item.orderId || item._id?.substring(0, 8)}
                        </td>
                        <td className="py-4 px-6 text-xs text-gray-500">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString('id-ID') : '-'}
                        </td>
                        <td className="py-4 px-6 font-extrabold text-emerald-800">
                          {formatPrice(item.totalAmount || item.gross_amount || item.price)}
                        </td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isSuccess 
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                              : isPending 
                              ? 'bg-amber-100 text-amber-800 border border-amber-200' 
                              : 'bg-red-100 text-red-800 border border-red-200'
                          }`}>
                            {isSuccess ? 'Lunas' : isPending ? 'Menunggu Bayar' : 'Gagal / Batal'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          {isPending ? (
                            <button
                              onClick={() => navigate('/my-orders')}
                              className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all flex items-center justify-center mx-auto space-x-1"
                            >
                              <HiOutlineCreditCard className="w-4 h-4" />
                              <span>Bayar</span>
                            </button>
                          ) : (
                            <Link to="/my-orders" className="text-xs text-emerald-700 font-bold hover:underline">{ORDER_LABEL[item.orderStatus]?.text || 'Detail'}</Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center text-gray-500">
              <p className="font-semibold text-base">Belum Ada Transaksi</p>
              <p className="text-xs text-gray-400 mt-1 mb-4">Anda belum pernah melakukan pemesanan produk di BUMDesma.</p>
              <Link
                to="/product-list"
                className="bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all inline-block"
              >
                Mulai Belanja Produk Desa
              </Link>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}