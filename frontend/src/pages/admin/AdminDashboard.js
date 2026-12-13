import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    HiShoppingBag, HiUsers, HiCash,
    HiOutlineViewGrid, HiOutlineCube, HiOutlineUserGroup,
    HiOutlineLogout, HiMenu, HiX, HiOutlineRefresh
} from 'react-icons/hi';
import { useAuth } from '../../contexts/AuthContext';
import {
    API_URL, formatRupiah, formatDate, productImage,
    PAYMENT_LABEL, ORDER_LABEL
} from '../../config';

const POLL_INTERVAL_MS = 30000; // cek pesanan baru tiap 30 detik
const ORDER_FLOW = ['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];

const customerName = (u) => u?.full_name || u?.name || '-';

function Badge({ map, value }) {
    const item = map[value] || { text: value, cls: 'bg-gray-100 text-gray-600 border-gray-200' };
    return (
        <span className={`px-2.5 py-1 inline-flex text-[10px] font-bold rounded-full border ${item.cls}`}>
            {item.text}
        </span>
    );
}

function SidebarLink({ icon, text, active, onClick, badge }) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center space-x-3 w-full px-4 py-2.5 rounded-xl text-left transition-all text-xs font-semibold
        ${active ? 'bg-amber-400 text-emerald-950 font-bold shadow-md' : 'text-emerald-100 hover:bg-emerald-900/60 hover:text-white'}`}
        >
            <span className={active ? 'text-emerald-950' : 'text-emerald-300'}>{icon}</span>
            <span className="flex-1">{text}</span>
            {badge > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold rounded-full px-2 py-0.5">{badge}</span>
            )}
        </button>
    );
}

function Th({ children }) {
    return <th className="px-6 py-3.5 text-left text-[11px] font-bold text-emerald-900 uppercase tracking-wider">{children}</th>;
}

function Card({ title, subtitle, action, children }) {
    return (
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm mb-8 overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-emerald-50/30">
                <div>
                    <h3 className="text-base font-bold text-gray-900">{title}</h3>
                    {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
                </div>
                {action}
            </div>
            <div className="overflow-x-auto">{children}</div>
        </div>
    );
}

const Empty = ({ text }) => <div className="p-10 text-center text-sm text-gray-400">{text}</div>;

function AdminDashboard() {
    const { token, user, logout } = useAuth();
    const navigate = useNavigate();
    const authHeaders = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [currentView, setCurrentView] = useState('dashboard');
    const [search, setSearch] = useState('');
    const [orderFilter, setOrderFilter] = useState('all');

    const [stats, setStats] = useState(null);
    const [orders, setOrders] = useState([]);
    const [products, setProducts] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [lastUpdated, setLastUpdated] = useState(null);

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [nextStatus, setNextStatus] = useState('');
    const [saving, setSaving] = useState(false);
    const [modalMsg, setModalMsg] = useState('');

    const fetchAll = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const [s, o, p, c] = await Promise.all([
                axios.get(`${API_URL}/api/admin/stats`, authHeaders),
                axios.get(`${API_URL}/api/transactions`, authHeaders),
                axios.get(`${API_URL}/api/products`),
                axios.get(`${API_URL}/api/admin/customers`, authHeaders),
            ]);
            setStats(s.data.data);
            setOrders(o.data.data || []);
            setProducts(Array.isArray(p.data) ? p.data : []);
            setCustomers(c.data.data || []);
            setLastUpdated(new Date());
            setError('');
        } catch (err) {
            console.error('Gagal memuat data admin:', err);
            if (err.response?.status === 401 || err.response?.status === 403) {
                setError('Sesi admin tidak valid. Silakan login ulang.');
            } else {
                setError('Gagal memuat data dari server. Pastikan backend berjalan.');
            }
        } finally {
            setLoading(false);
        }
    }, [authHeaders]);

    useEffect(() => {
        fetchAll();
        const timer = setInterval(() => fetchAll(true), POLL_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [fetchAll]);

    const openOrder = (order) => {
        setSelectedOrder(order);
        setNextStatus(order.orderStatus);
        setModalMsg('');
    };

    const saveOrderStatus = async () => {
        if (!selectedOrder || nextStatus === selectedOrder.orderStatus) return;
        setSaving(true);
        setModalMsg('');
        try {
            const res = await axios.patch(
                `${API_URL}/api/transactions/${selectedOrder._id}/status`,
                { orderStatus: nextStatus },
                authHeaders
            );
            const updated = res.data.data;
            setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
            setSelectedOrder(updated);
            setModalMsg('Status pesanan diperbarui.');
            fetchAll(true);
        } catch (err) {
            setModalMsg(err.response?.data?.message || 'Gagal memperbarui status.');
        } finally {
            setSaving(false);
        }
    };

    const deleteProduct = async (product) => {
        if (!window.confirm(`Hapus produk "${product.name}"?`)) return;
        try {
            await axios.delete(`${API_URL}/api/products/${product._id}`, authHeaders);
            setProducts((prev) => prev.filter((p) => p._id !== product._id));
            fetchAll(true);
        } catch (err) {
            alert(err.response?.data?.message || 'Gagal menghapus produk.');
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const q = search.trim().toLowerCase();
    const filteredOrders = orders.filter((o) => {
        if (orderFilter === 'unpaid' && o.paymentStatus !== 'pending') return false;
        if (orderFilter !== 'all' && orderFilter !== 'unpaid' && o.orderStatus !== orderFilter) return false;
        if (!q) return true;
        return o.orderId.toLowerCase().includes(q) || customerName(o.user).toLowerCase().includes(q);
    });
    const filteredProducts = products.filter((p) => !q || p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q));
    const filteredCustomers = customers.filter(
        (c) => !q || customerName(c).toLowerCase().includes(q) || c.email?.toLowerCase().includes(q)
    );

    const statCards = [
        { title: 'Total Pendapatan', value: formatRupiah(stats?.totalRevenue), note: 'dari pesanan lunas', icon: <HiCash className="h-6 w-6" />, color: 'bg-emerald-100 text-emerald-800' },
        { title: 'Total Pesanan', value: stats?.totalOrders ?? 0, note: `${stats?.newOrders ?? 0} perlu diproses`, icon: <HiShoppingBag className="h-6 w-6" />, color: 'bg-teal-100 text-teal-800' },
        { title: 'Pelanggan', value: stats?.totalCustomers ?? 0, note: 'akun terdaftar', icon: <HiUsers className="h-6 w-6" />, color: 'bg-amber-100 text-amber-800' },
        { title: 'Produk', value: stats?.totalProducts ?? 0, note: 'di katalog', icon: <HiOutlineCube className="h-6 w-6" />, color: 'bg-emerald-100 text-emerald-800' },
    ];

    const goView = (view) => {
        setCurrentView(view);
        setSidebarOpen(false);
    };

    const sidebar = (
        <>
            <nav className="flex-1 px-4 py-6 space-y-1.5">
                <SidebarLink icon={<HiOutlineViewGrid className="h-5 w-5" />} text="Dashboard Utama" active={currentView === 'dashboard'} onClick={() => goView('dashboard')} />
                <SidebarLink icon={<HiShoppingBag className="h-5 w-5" />} text="Pesanan Masuk" badge={stats?.newOrders} active={currentView === 'orders'} onClick={() => goView('orders')} />
                <SidebarLink icon={<HiOutlineCube className="h-5 w-5" />} text="Produk Komoditas" active={currentView === 'products'} onClick={() => goView('products')} />
                <SidebarLink icon={<HiOutlineUserGroup className="h-5 w-5" />} text="Pelanggan" active={currentView === 'customers'} onClick={() => goView('customers')} />
            </nav>
            <div className="px-4 py-4 border-t border-emerald-800 space-y-1">
                <Link to="/" className="flex items-center space-x-3 text-emerald-200 hover:text-amber-300 font-semibold text-sm w-full py-2 px-3 rounded-lg hover:bg-emerald-900/50 transition-all">
                    <HiOutlineViewGrid className="h-5 w-5" />
                    <span>Kembali ke Website</span>
                </Link>
                <button onClick={handleLogout} className="flex items-center space-x-3 text-red-300 hover:text-red-100 font-semibold text-sm w-full py-2 px-3 rounded-lg hover:bg-emerald-900/50 transition-all">
                    <HiOutlineLogout className="h-5 w-5" />
                    <span>Keluar</span>
                </button>
            </div>
        </>
    );

    const brand = (
        <div className="flex items-center space-x-3 px-6 py-5 border-b border-emerald-800">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-200 text-emerald-950 flex items-center justify-center font-black text-base shadow-md">RE</div>
            <div>
                <h1 className="text-base font-extrabold tracking-wide text-white">Admin BUMDesma</h1>
                <p className="text-[10px] text-emerald-300 font-medium tracking-wider uppercase -mt-0.5">Rancakalong • Sumedang</p>
            </div>
        </div>
    );

    const ordersTable = (list) =>
        list.length === 0 ? (
            <Empty text="Belum ada pesanan." />
        ) : (
            <table className="min-w-full divide-y divide-gray-100">
                <thead className="bg-emerald-50/60">
                    <tr>
                        <Th>ID Pesanan</Th><Th>Pelanggan</Th><Th>Tanggal</Th><Th>Total</Th><Th>Pembayaran</Th><Th>Pesanan</Th><Th>Aksi</Th>
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100 text-xs font-medium text-gray-700">
                    {list.map((order) => (
                        <tr key={order._id} className="hover:bg-emerald-50/20 transition-colors">
                            <td className="px-6 py-4 font-mono font-bold text-gray-900">{order.orderId}</td>
                            <td className="px-6 py-4 font-semibold">{customerName(order.user)}</td>
                            <td className="px-6 py-4 text-gray-500">{formatDate(order.createdAt)}</td>
                            <td className="px-6 py-4 font-extrabold text-amber-600">{formatRupiah(order.totalAmount)}</td>
                            <td className="px-6 py-4"><Badge map={PAYMENT_LABEL} value={order.paymentStatus} /></td>
                            <td className="px-6 py-4"><Badge map={ORDER_LABEL} value={order.orderStatus} /></td>
                            <td className="px-6 py-4">
                                <button onClick={() => openOrder(order)} className="text-emerald-700 font-bold hover:underline">Detail</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );

    const phoneForWA = selectedOrder
        ? (selectedOrder.contactPhone || selectedOrder.user?.phone || '').replace(/\D/g, '').replace(/^0/, '62')
        : '';
    const isPaid = selectedOrder?.paymentStatus === 'settlement';

    return (
        <div className="flex h-screen bg-emerald-50/20 font-poppins text-gray-800">
            {/* Sidebar mobile */}
            <div className={`fixed inset-0 z-40 md:hidden ${sidebarOpen ? 'block' : 'hidden'}`}>
                <div className="fixed inset-0 bg-emerald-950 bg-opacity-75" onClick={() => setSidebarOpen(false)}></div>
                <div className="relative flex flex-col w-72 max-w-xs h-full bg-emerald-950 text-white">
                    <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-4 text-emerald-300 hover:text-white">
                        <HiX className="h-6 w-6" />
                    </button>
                    {brand}
                    {sidebar}
                </div>
            </div>

            {/* Sidebar desktop */}
            <div className="hidden md:flex md:flex-shrink-0">
                <div className="flex flex-col w-72 border-r border-emerald-900/10 bg-emerald-950 text-white shadow-xl">
                    {brand}
                    {sidebar}
                </div>
            </div>

            {/* Konten utama */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className="bg-white border-b border-emerald-100 shadow-sm">
                    <div className="flex items-center justify-between px-6 py-3.5">
                        <button onClick={() => setSidebarOpen(true)} className="md:hidden text-emerald-950 focus:outline-none">
                            <HiMenu className="h-6 w-6" />
                        </button>
                        <div className="flex items-center justify-between w-full md:justify-end space-x-4">
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari pesanan, produk, atau pelanggan..."
                                className="pl-4 pr-4 py-2 border border-emerald-200 bg-emerald-50/30 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white w-56 md:w-80 transition-all"
                            />
                            <button
                                onClick={() => fetchAll()}
                                title="Muat ulang data"
                                className="p-2 rounded-lg text-emerald-800 hover:bg-emerald-50"
                            >
                                <HiOutlineRefresh className="h-5 w-5" />
                            </button>
                            <div className="flex items-center space-x-3 pl-2 border-l border-emerald-100">
                                <div className="w-8 h-8 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center font-bold text-xs shadow-sm">
                                    {(user?.username || 'A').charAt(0).toUpperCase()}
                                </div>
                                <span className="text-xs font-bold text-gray-800 hidden sm:inline">{user?.full_name || user?.username}</span>
                            </div>
                        </div>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6 bg-emerald-50/20">
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm flex items-center justify-between">
                            <span>{error}</span>
                            <button onClick={() => fetchAll()} className="font-bold underline">Coba lagi</button>
                        </div>
                    )}

                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-32">
                            <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                            <p className="mt-4 text-emerald-800 font-semibold text-sm">Memuat data pengelola...</p>
                        </div>
                    ) : (
                        <>
                            {currentView === 'dashboard' && (
                                <>
                                    <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-2">
                                        <div>
                                            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Ringkasan Pengelola BUMDesma</h2>
                                            <p className="text-xs text-gray-500">
                                                Data langsung dari database
                                                {lastUpdated && ` • diperbarui ${lastUpdated.toLocaleTimeString('id-ID')}`}
                                            </p>
                                        </div>
                                        <Link to="/upload-product" className="bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm w-fit">
                                            + Tambah Produk Komoditas
                                        </Link>
                                    </div>

                                    {stats?.newOrders > 0 && (
                                        <button
                                            onClick={() => { setOrderFilter('baru'); setCurrentView('orders'); }}
                                            className="w-full mb-6 text-left p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-sm font-semibold hover:bg-amber-100 transition-colors"
                                        >
                                            🔔 Ada {stats.newOrders} pesanan baru yang sudah dibayar dan menunggu diproses. Klik untuk melihat.
                                        </button>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                                        {statCards.map((stat) => (
                                            <div key={stat.title} className="bg-white rounded-2xl border border-emerald-100 shadow-sm p-5 hover:shadow-md transition-all">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{stat.title}</p>
                                                        <p className="text-xl font-black text-gray-900 mt-1">{stat.value}</p>
                                                        <p className="text-xs text-emerald-700 font-bold mt-1">{stat.note}</p>
                                                    </div>
                                                    <div className={`rounded-xl p-3 ${stat.color}`}>{stat.icon}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <Card
                                        title="Pesanan Masuk Terbaru"
                                        subtitle="Transaksi terkini dari pelanggan"
                                        action={<button onClick={() => { setOrderFilter('all'); setCurrentView('orders'); }} className="text-xs text-emerald-800 font-bold hover:underline">Lihat Semua Pesanan</button>}
                                    >
                                        {ordersTable(orders.slice(0, 5))}
                                    </Card>

                                    <Card title="Produk Terlaris" subtitle="Berdasarkan pesanan yang sudah lunas">
                                        {(stats?.topProducts || []).length === 0 ? (
                                            <Empty text="Belum ada penjualan lunas." />
                                        ) : (
                                            <table className="min-w-full divide-y divide-gray-100">
                                                <thead className="bg-emerald-50/60"><tr><Th>Nama Produk</Th><Th>Terjual</Th><Th>Omzet</Th></tr></thead>
                                                <tbody className="bg-white divide-y divide-gray-100 text-xs font-medium text-gray-700">
                                                    {stats.topProducts.map((p) => (
                                                        <tr key={p._id || p.name}>
                                                            <td className="px-6 py-4 font-bold text-gray-900">{p.name || '(produk dihapus)'}</td>
                                                            <td className="px-6 py-4 text-emerald-800 font-semibold">{p.sales} unit</td>
                                                            <td className="px-6 py-4 font-extrabold text-amber-600">{formatRupiah(p.revenue)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </Card>
                                </>
                            )}

                            {currentView === 'orders' && (
                                <>
                                    <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl font-bold text-gray-800">Manajemen Pesanan Masuk</h2>
                                            <p className="text-xs text-gray-500">Pantau pembayaran dan proses pengiriman pesanan pelanggan.</p>
                                        </div>
                                        <select
                                            value={orderFilter}
                                            onChange={(e) => setOrderFilter(e.target.value)}
                                            className="border border-emerald-200 rounded-xl text-xs px-3 py-2 bg-white focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                                        >
                                            <option value="all">Semua pesanan</option>
                                            <option value="unpaid">Menunggu pembayaran</option>
                                            {ORDER_FLOW.map((s) => (
                                                <option key={s} value={s}>{ORDER_LABEL[s].text}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <Card title={`${filteredOrders.length} pesanan`}>{ordersTable(filteredOrders)}</Card>
                                </>
                            )}

                            {currentView === 'products' && (
                                <>
                                    <div className="mb-4 flex items-center justify-between">
                                        <div>
                                            <h2 className="text-xl font-bold text-gray-800">Manajemen Produk Komoditas</h2>
                                            <p className="text-xs text-gray-500">Kelola katalog produk BUMDesma.</p>
                                        </div>
                                        <Link to="/upload-product" className="bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm">
                                            + Tambah Produk
                                        </Link>
                                    </div>
                                    <Card title={`${filteredProducts.length} produk`}>
                                        {filteredProducts.length === 0 ? <Empty text="Belum ada produk." /> : (
                                            <table className="min-w-full divide-y divide-gray-100">
                                                <thead className="bg-emerald-50/60"><tr><Th>Produk</Th><Th>Kategori</Th><Th>Harga</Th><Th>Aksi</Th></tr></thead>
                                                <tbody className="bg-white divide-y divide-gray-100 text-xs font-medium text-gray-700">
                                                    {filteredProducts.map((p) => (
                                                        <tr key={p._id} className="hover:bg-emerald-50/20">
                                                            <td className="px-6 py-3">
                                                                <div className="flex items-center space-x-3">
                                                                    <img src={productImage(p)} alt="" className="w-10 h-10 rounded-lg object-cover bg-gray-100" />
                                                                    <span className="font-bold text-gray-900">{p.name}</span>
                                                                </div>
                                                            </td>
                                                            <td className="px-6 py-3">{p.category}</td>
                                                            <td className="px-6 py-3 font-extrabold text-amber-600">{formatRupiah(p.price)}</td>
                                                            <td className="px-6 py-3 space-x-4">
                                                                <Link to={`/products/${p._id}`} className="text-emerald-700 font-bold hover:underline">Lihat</Link>
                                                                <button onClick={() => deleteProduct(p)} className="text-red-600 font-bold hover:underline">Hapus</button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </Card>
                                </>
                            )}

                            {currentView === 'customers' && (
                                <>
                                    <div className="mb-4">
                                        <h2 className="text-xl font-bold text-gray-800">Pelanggan Terdaftar</h2>
                                        <p className="text-xs text-gray-500">Daftar pembeli beserta riwayat pesanannya.</p>
                                    </div>
                                    <Card title={`${filteredCustomers.length} pelanggan`}>
                                        {filteredCustomers.length === 0 ? <Empty text="Belum ada pelanggan." /> : (
                                            <table className="min-w-full divide-y divide-gray-100">
                                                <thead className="bg-emerald-50/60"><tr><Th>Nama</Th><Th>Email</Th><Th>Telepon</Th><Th>Pesanan</Th><Th>Total Belanja</Th><Th>Verifikasi</Th></tr></thead>
                                                <tbody className="bg-white divide-y divide-gray-100 text-xs font-medium text-gray-700">
                                                    {filteredCustomers.map((c) => (
                                                        <tr key={c._id} className="hover:bg-emerald-50/20">
                                                            <td className="px-6 py-4 font-bold text-gray-900">{customerName(c)}<div className="text-[10px] text-gray-400 font-normal">@{c.username}</div></td>
                                                            <td className="px-6 py-4">{c.email}</td>
                                                            <td className="px-6 py-4">{c.phone || '-'}</td>
                                                            <td className="px-6 py-4">{c.orders}</td>
                                                            <td className="px-6 py-4 font-extrabold text-amber-600">{formatRupiah(c.spent)}</td>
                                                            <td className="px-6 py-4">{c.isVerified ? '✅' : '⏳'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </Card>
                                </>
                            )}
                        </>
                    )}
                </main>
            </div>

            {/* Modal detail pesanan */}
            {selectedOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setSelectedOrder(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="p-5 border-b border-gray-100 flex items-start justify-between">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Detail Pesanan</h3>
                                <p className="font-mono text-xs text-gray-500">{selectedOrder.orderId}</p>
                            </div>
                            <button onClick={() => setSelectedOrder(null)} className="text-gray-400 hover:text-gray-700"><HiX className="h-6 w-6" /></button>
                        </div>

                        <div className="p-5 space-y-5 text-sm">
                            <div className="flex flex-wrap gap-2">
                                <Badge map={PAYMENT_LABEL} value={selectedOrder.paymentStatus} />
                                <Badge map={ORDER_LABEL} value={selectedOrder.orderStatus} />
                                <span className="text-xs text-gray-500 self-center">{formatDate(selectedOrder.createdAt)}</span>
                            </div>

                            <div className="grid sm:grid-cols-2 gap-4">
                                <div className="bg-emerald-50/40 rounded-xl p-4">
                                    <p className="text-[11px] font-bold text-emerald-900 uppercase mb-1">Pelanggan</p>
                                    <p className="font-semibold">{customerName(selectedOrder.user)}</p>
                                    <p className="text-xs text-gray-600">{selectedOrder.user?.email}</p>
                                    <p className="text-xs text-gray-600">{selectedOrder.contactPhone || selectedOrder.user?.phone || 'No. telepon belum diisi'}</p>
                                    {phoneForWA && (
                                        <a href={`https://wa.me/${phoneForWA}?text=${encodeURIComponent(`Halo, pesanan ${selectedOrder.orderId} di BUMDesma Rusa Emas...`)}`} target="_blank" rel="noreferrer" className="inline-block mt-2 text-xs font-bold text-emerald-700 hover:underline">
                                            Hubungi via WhatsApp →
                                        </a>
                                    )}
                                </div>
                                <div className="bg-emerald-50/40 rounded-xl p-4">
                                    <p className="text-[11px] font-bold text-emerald-900 uppercase mb-1">Alamat Pengiriman</p>
                                    <p className="whitespace-pre-line text-xs text-gray-700">{selectedOrder.shippingAddress}</p>
                                    {selectedOrder.note && <p className="mt-2 text-xs text-gray-500 italic">Catatan: {selectedOrder.note}</p>}
                                </div>
                            </div>

                            <table className="w-full text-xs">
                                <thead><tr className="text-left text-gray-500 border-b"><th className="py-2">Produk</th><th>Qty</th><th className="text-right">Harga</th><th className="text-right">Subtotal</th></tr></thead>
                                <tbody>
                                    {selectedOrder.items.map((it, i) => (
                                        <tr key={i} className="border-b border-gray-50">
                                            <td className="py-2 font-semibold">{it.name || it.product?.name || '(produk dihapus)'}</td>
                                            <td>{it.quantity}</td>
                                            <td className="text-right">{formatRupiah(it.price)}</td>
                                            <td className="text-right font-bold">{formatRupiah(it.price * it.quantity)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr><td colSpan="3" className="pt-3 text-right font-bold">Total</td><td className="pt-3 text-right font-extrabold text-amber-600 text-sm">{formatRupiah(selectedOrder.totalAmount)}</td></tr>
                                </tfoot>
                            </table>

                            <div className="border-t border-gray-100 pt-4">
                                <label className="block text-xs font-bold text-gray-700 mb-2">Ubah Status Pesanan</label>
                                {!isPaid && selectedOrder.orderStatus !== 'dibatalkan' && (
                                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 mb-2">
                                        Pembayaran belum lunas. Pesanan baru bisa diproses/dikirim setelah dibayar.
                                    </p>
                                )}
                                <div className="flex gap-2">
                                    <select
                                        value={nextStatus}
                                        onChange={(e) => setNextStatus(e.target.value)}
                                        className="flex-1 border border-emerald-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                                    >
                                        {ORDER_FLOW.map((s) => (
                                            <option key={s} value={s} disabled={!isPaid && ['diproses', 'dikirim', 'selesai'].includes(s)}>
                                                {ORDER_LABEL[s].text}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={saveOrderStatus}
                                        disabled={saving || nextStatus === selectedOrder.orderStatus}
                                        className="bg-emerald-800 hover:bg-emerald-900 disabled:bg-gray-300 text-white text-xs font-bold px-5 rounded-xl transition-colors"
                                    >
                                        {saving ? 'Menyimpan...' : 'Simpan'}
                                    </button>
                                </div>
                                {modalMsg && <p className="mt-2 text-xs font-semibold text-emerald-800">{modalMsg}</p>}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminDashboard;
