// Satu tempat untuk URL API. Saat deploy, set REACT_APP_API_URL di file .env frontend.
export const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

export const formatRupiah = (value) => {
  if (!value && value !== 0) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value);
};

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '-';

// Gambar upload admin disimpan sebagai "/uploads/xxx.jpg" (milik backend);
// gambar seed "/images/..." atau URL penuh dipakai apa adanya.
export const resolveImage = (src) => {
  if (!src) return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/uploads/')) return `${API_URL}${src}`;
  return src;
};

// Ambil gambar pertama sebuah produk (mendukung data lama `image` & baru `images`)
export const productImage = (product, fallback = 'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=500&q=80') => {
  const first =
    (Array.isArray(product?.images) && product.images.find(Boolean)) || product?.image || '';
  return resolveImage(first) || fallback;
};

// Kategori produk: dipakai BERSAMA oleh form upload & filter katalog agar selalu cocok
export const PRODUCT_CATEGORIES = [
  { name: 'Hasil Tani & Kebun', icon: '🌾', label: 'Hasil Tani' },
  { name: 'Olahan & Kuliner', icon: '🍱', label: 'Kuliner Lokal' },
  { name: 'Kerajinan & UMKM', icon: '🎨', label: 'Kerajinan' },
  { name: 'Jasa & Layanan', icon: '🛠️', label: 'Jasa Desa' },
  { name: 'Perdagangan Umum', icon: '📦', label: 'Perdagangan' },
];

// Label & warna badge status
export const PAYMENT_LABEL = {
  pending: { text: 'Menunggu Bayar', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  settlement: { text: 'Lunas', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  cancel: { text: 'Dibatalkan', cls: 'bg-red-100 text-red-700 border-red-200' },
  expire: { text: 'Kedaluwarsa', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
  failure: { text: 'Gagal', cls: 'bg-red-100 text-red-700 border-red-200' },
};

export const ORDER_LABEL = {
  baru: { text: 'Baru', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  diproses: { text: 'Diproses', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  dikirim: { text: 'Dikirim', cls: 'bg-teal-100 text-teal-800 border-teal-200' },
  selesai: { text: 'Selesai', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  dibatalkan: { text: 'Dibatalkan', cls: 'bg-red-100 text-red-700 border-red-200' },
};
