import React from 'react';
import { Link } from 'react-router-dom';
import { 
  HiOutlineUserGroup, 
  HiOutlineSparkles, 
  HiOutlineShieldCheck, 
  HiOutlineTrendingUp,
  HiOutlineArrowRight
} from 'react-icons/hi';
import NavbarComponent from '../components/NavbarComponent';

export default function About() {
  const values = [
    {
      icon: <HiOutlineShieldCheck className="w-8 h-8 text-amber-500" />,
      title: 'Kredibel & Transparan',
      desc: 'Dikelola secara profesional di bawah naungan BUMDesma dengan komitmen menjaga transparansi usaha desa.'
    },
    {
      icon: <HiOutlineUserGroup className="w-8 h-8 text-amber-500" />,
      title: 'Pemberdayaan Masyarakat',
      desc: 'Wadah kolaborasi antardesa di Kecamatan Rancakalong untuk memajukan potensi ekonomi dan UMKM lokal.'
    },
    {
      icon: <HiOutlineSparkles className="w-8 h-8 text-amber-500" />,
      title: 'Kualitas Unggulan',
      desc: 'Menyajikan komoditas pertaniian, hasil olahan kuliner, dan kerajinan khas desa pilihan berstandar tinggi.'
    },
    {
      icon: <HiOutlineTrendingUp className="w-8 h-8 text-amber-500" />,
      title: 'Pertumbuhan Berkelanjutan',
      desc: 'Mendorong kemandirian ekonomi desa melalui digitalisasi pemasaran dan jaringan distribusi modern.'
    }
  ];

  return (
    <div className="min-h-screen bg-emerald-50/20 text-gray-800 font-poppins">
      <NavbarComponent />

      {/* Hero Header */}
      <section className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white pt-28 pb-16 px-4 shadow-lg">
        <div className="container mx-auto max-w-5xl text-center">
          <span className="bg-amber-400/20 text-amber-300 text-xs font-semibold px-3.5 py-1 rounded-full border border-amber-400/30 uppercase tracking-widest">
            Profil Lembaga Usaha Desa
          </span>
          <h1 className="text-3xl md:text-5xl font-black mt-4 leading-tight">
            Mengenal BUMDesma Rusa Emas
          </h1>
          <p className="mt-4 text-emerald-200 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
            Penggerak kolaborasi ekonomi antardesa di Kecamatan Rancakalong, Kabupaten Sumedang, melayani potensi perdagangan dan komoditas lokal secara digital.
          </p>
        </div>
      </section>

      {/* Main Narrative Section */}
      <section className="container mx-auto max-w-6xl px-4 py-12">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-4">
            <span className="text-emerald-700 font-bold text-xs uppercase tracking-wider">Latar Belakang</span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-snug">
              Wadah Bersama Untuk Memajukan Ekonomi Khas Rancakalong
            </h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              Badan Usaha Milik Desa Bersama (BUMDesma) Rusa Emas didirikan sebagai wujud sinergi antar-pemerintah desa di kawasan Kecamatan Rancakalong. Kami hadir untuk menjawab kebutuhan tata kelola komoditas lokal dan memperluas jangkauan pasar hasil bumi serta produk UMKM warga.
            </p>
            <p className="text-gray-600 text-sm leading-relaxed">
              Melalui unit perdagangan dan portal e-commerce ini, kami menghubungkan petani, perajin, dan pelaku usaha lokal langsung kepada konsumen umum dengan sistem pembayaran terintegrasi yang aman dan efisien.
            </p>
          </div>

          <div className="bg-white p-8 rounded-2xl border border-emerald-100 shadow-xl space-y-6">
            <div className="border-b border-gray-100 pb-4">
              <h3 className="text-lg font-bold text-emerald-950">Visi BUMDesma</h3>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                Menjadi pilar utama kemandirian ekonomi desa berbasis potensi lokal, digitalisasi perdagangan, dan pemberdayaan masyarakat yang berdaya saing di Kabupaten Sumedang.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-emerald-950">Misi BUMDesma</h3>
              <ul className="text-xs text-gray-600 mt-2 space-y-2 list-disc list-inside leading-relaxed">
                <li>Mengembangkan jejaring pemasaran komoditas pertanian dan UMKM unggulan.</li>
                <li>Memberikan akses layanan transaksi modern yang mudah dan transparan.</li>
                <li>Meningkatkan pendapatan asli desa melalui pengelolaan unit usaha profesional.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="bg-white py-12 border-y border-emerald-100/60">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-bold text-gray-900">Nilai & Nilai Utama Kami</h2>
            <p className="text-xs text-gray-500 mt-1">Prinsip dalam mengelola potensi usaha daerah secara berkelanjutan</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => (
              <div key={i} className="bg-emerald-50/30 p-6 rounded-2xl border border-emerald-100 hover:shadow-md transition-all">
                <div className="mb-4">{v.icon}</div>
                <h3 className="font-bold text-gray-900 text-base mb-2">{v.title}</h3>
                <p className="text-xs text-gray-600 leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto max-w-5xl px-4 py-16 text-center">
        <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-8 md:p-12 rounded-3xl shadow-xl space-y-4">
          <h2 className="text-2xl md:text-3xl font-extrabold">Dukung Produk & Komoditas Lokal Rancakalong</h2>
          <p className="text-emerald-100 text-xs md:text-sm max-w-xl mx-auto">
            Temukan beras organik, kuliner olahan, hingga hasil kerajinan tangan terbaik persembahan warga desa.
          </p>
          <div className="pt-2">
            <Link
              to="/product-list"
              className="inline-flex items-center space-x-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold px-6 py-3 rounded-xl transition-all shadow-md text-sm"
            >
              <span>Jelajahi Produk Sekarang</span>
              <HiOutlineArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}