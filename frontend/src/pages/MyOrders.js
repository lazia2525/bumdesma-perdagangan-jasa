import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import NavbarComponent from '../components/NavbarComponent';
import { useAuth } from '../contexts/AuthContext';
import { API_URL, formatRupiah, formatDate, PAYMENT_LABEL, ORDER_LABEL } from '../config';

const STEPS = ['baru', 'diproses', 'dikirim', 'selesai'];

function Badge({ map, value }) {
    const item = map[value] || { text: value, cls: 'bg-gray-100 text-gray-600 border-gray-200' };
    return <span className={`px-2.5 py-1 inline-flex text-[11px] font-bold rounded-full border ${item.cls}`}>{item.text}</span>;
}

// Penanda progres: Baru -> Diproses -> Dikirim -> Selesai
function Progress({ status }) {
    const current = STEPS.indexOf(status);
    return (
        <div className="flex items-center mt-4">
            {STEPS.map((step, i) => (
                <React.Fragment key={step}>
                    <div className="flex flex-col items-center">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${i <= current ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
                            {i <= current ? '✓' : i + 1}
                        </div>
                        <span className={`text-[10px] mt-1 font-semibold ${i <= current ? 'text-emerald-800' : 'text-gray-400'}`}>{ORDER_LABEL[step].text}</span>
                    </div>
                    {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 mx-1 mb-4 ${i < current ? 'bg-emerald-600' : 'bg-gray-200'}`} />}
                </React.Fragment>
            ))}
        </div>
    );
}

export default function MyOrders() {
    const { token } = useAuth();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState(null);

    const syncOne = useCallback(
        (orderId) => axios.get(`${API_URL}/api/transactions/${orderId}/sync`, { headers: { Authorization: `Bearer ${token}` } }),
        [token]
    );

    const load = useCallback(async () => {
        try {
            const res = await axios.get(`${API_URL}/api/transactions`, { headers: { Authorization: `Bearer ${token}` } });
            let list = res.data.data || [];
            setOrders(list);

            // Cek ke Midtrans untuk pesanan yang masih "pending", lalu muat ulang bila ada yang berubah
            const pending = list.filter((o) => o.paymentStatus === 'pending');
            if (pending.length) {
                const results = await Promise.allSettled(pending.map((o) => syncOne(o.orderId)));
                if (results.some((r) => r.status === 'fulfilled' && r.value.data.data.paymentStatus !== 'pending')) {
                    const again = await axios.get(`${API_URL}/api/transactions`, { headers: { Authorization: `Bearer ${token}` } });
                    list = again.data.data || [];
                    setOrders(list);
                }
            }
            setError('');
        } catch (err) {
            console.error('Gagal memuat pesanan:', err);
            setError('Gagal memuat pesanan. Pastikan backend berjalan.');
        } finally {
            setLoading(false);
        }
    }, [token, syncOne]);

    useEffect(() => {
        load();
    }, [load]);

    const refreshOne = async (order) => {
        setBusyId(order._id);
        try {
            await syncOne(order.orderId);
            await load();
        } finally {
            setBusyId(null);
        }
    };

    const payNow = (order) => {
        if (!window.snap || !order.snapToken) {
            alert('Pembayaran tidak dapat dibuka. Muat ulang halaman lalu coba lagi.');
            return;
        }
        const done = () => refreshOne(order);
        window.snap.pay(order.snapToken, { onSuccess: done, onPending: done, onError: done, onClose: done });
    };

    return (
        <div className="min-h-screen bg-emerald-50/30 text-gray-800">
            <NavbarComponent />
            <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white pt-24 pb-10 px-4">
                <div className="container mx-auto max-w-4xl">
                    <h1 className="text-2xl md:text-3xl font-extrabold">Pesanan Saya</h1>
                    <p className="text-emerald-200 text-sm mt-1">Pantau pembayaran dan status pengiriman pesanan Anda.</p>
                </div>
            </div>

            <div className="container mx-auto max-w-4xl px-4 py-8 space-y-5">
                {error && <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm">{error}</div>}

                {loading ? (
                    <div className="flex flex-col items-center py-20">
                        <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                        <p className="mt-3 text-sm font-semibold text-emerald-800">Memuat pesanan...</p>
                    </div>
                ) : orders.length === 0 ? (
                    <div className="text-center bg-white rounded-2xl border border-emerald-100 p-12">
                        <p className="font-bold text-lg">Belum ada pesanan</p>
                        <p className="text-sm text-gray-500 mt-1 mb-4">Anda belum pernah memesan produk BUMDesma.</p>
                        <Link to="/product-list" className="bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold px-5 py-2.5 rounded-xl inline-block">
                            Mulai Belanja
                        </Link>
                    </div>
                ) : (
                    orders.map((order) => (
                        <div key={order._id} className="bg-white rounded-2xl border border-emerald-100 shadow-sm p-5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <p className="font-mono text-xs font-bold text-gray-800">{order.orderId}</p>
                                    <p className="text-xs text-gray-500">{formatDate(order.createdAt)}</p>
                                </div>
                                <div className="flex gap-2">
                                    <Badge map={PAYMENT_LABEL} value={order.paymentStatus} />
                                    {order.paymentStatus === 'settlement' && <Badge map={ORDER_LABEL} value={order.orderStatus} />}
                                </div>
                            </div>

                            <ul className="mt-4 divide-y divide-gray-100 text-sm">
                                {order.items.map((it, i) => (
                                    <li key={i} className="py-2 flex justify-between">
                                        <span>{it.name || it.product?.name || '(produk dihapus)'} <span className="text-gray-400">× {it.quantity}</span></span>
                                        <span className="font-semibold">{formatRupiah(it.price * it.quantity)}</span>
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-3 flex justify-between items-baseline">
                                <span className="text-xs text-gray-500 max-w-[60%]">Dikirim ke: {order.shippingAddress}</span>
                                <span className="text-lg font-extrabold text-amber-600">{formatRupiah(order.totalAmount)}</span>
                            </div>

                            {order.paymentStatus === 'settlement' && order.orderStatus !== 'dibatalkan' && <Progress status={order.orderStatus} />}

                            {order.paymentStatus === 'pending' && (
                                <div className="mt-4 flex gap-2">
                                    <button onClick={() => payNow(order)} className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-4 py-2 rounded-lg">
                                        Bayar Sekarang
                                    </button>
                                    <button onClick={() => refreshOne(order)} disabled={busyId === order._id} className="border border-emerald-200 text-emerald-800 hover:bg-emerald-50 text-xs font-bold px-4 py-2 rounded-lg disabled:opacity-50">
                                        {busyId === order._id ? 'Memeriksa...' : 'Cek Status Pembayaran'}
                                    </button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
