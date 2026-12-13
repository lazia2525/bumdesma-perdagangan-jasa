import React from 'react';
import { HiOutlinePhone, HiOutlineMail, HiOutlineLocationMarker, HiOutlineClock } from 'react-icons/hi';
import NavbarComponent from '../components/NavbarComponent';

export default function Contact() {
  return (
    <div className="min-h-screen bg-emerald-50/20 text-gray-800 font-poppins">
      <NavbarComponent />

      {/* Header Banner */}
      <section className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white pt-28 pb-16 px-4 shadow-lg">
        <div className="container mx-auto max-w-5xl text-center">
          <span className="bg-amber-400/20 text-amber-300 text-xs font-semibold px-3.5 py-1 rounded-full border border-amber-400/30 uppercase tracking-widest">
            Layanan Pelanggan & Mitra
          </span>
          <h1 className="text-3xl md:text-5xl font-black mt-4 leading-tight">
            Hubungi BUMDesma Rusa Emas
          </h1>
          <p className="mt-4 text-emerald-200 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
            Kami siap melayani informasi komoditas, pemesanan produk UMKM, dan kerja sama kemitraan usaha desa.
          </p>
        </div>
      </section>

      {/* Detail Informasi Kontak */}
      <section className="container mx-auto max-w-6xl px-4 py-12">
        <div className="grid md:grid-cols-2 gap-8">
          
          {/* Kartu Informasi */}
          <div className="space-y-6">
            <h2 className="text-2xl font-extrabold text-gray-900">Kantor BUMDesma Rancakalong</h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              Silakan hubungi sekretariat atau kunjungi lokasi kantor kami untuk konsultasi kemitraan UMKM desa dan layanan perdagangan.
            </p>

            <div className="space-y-4">
              <div className="flex items-start space-x-4 bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl">
                  <HiOutlineLocationMarker className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">Alamat Kantor</h4>
                  <p className="text-xs text-gray-600 mt-1">Kecamatan Rancakalong, Kabupaten Sumedang, Jawa Barat 45361</p>
                </div>
              </div>

              <div className="flex items-start space-x-4 bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                <div className="p-3 bg-amber-100 text-amber-800 rounded-xl">
                  <HiOutlinePhone className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">Telepon & WhatsApp</h4>
                  <p className="text-xs text-gray-600 mt-1">+62 812-3456-7890 (Admin BUMDesma)</p>
                </div>
              </div>

              <div className="flex items-start space-x-4 bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                <div className="p-3 bg-teal-100 text-teal-800 rounded-xl">
                  <HiOutlineMail className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">Email Resmi</h4>
                  <p className="text-xs text-gray-600 mt-1">kontak@bumdesmarusaemas.id</p>
                </div>
              </div>

              <div className="flex items-start space-x-4 bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl">
                  <HiOutlineClock className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">Jam Operasional</h4>
                  <p className="text-xs text-gray-600 mt-1">Senin - Jumat: 08.00 - 16.00 WIB</p>
                </div>
              </div>
            </div>
          </div>

          {/* Form Kirim Pesan */}
          <div className="bg-white p-8 rounded-2xl border border-emerald-100 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Kirim Pesan atau Pertanyaan</h3>
            <p className="text-xs text-gray-500 mb-6">Sampaikan pertanyaan seputar produk komoditas atau layanan desa.</p>

            <form onSubmit={(e) => { e.preventDefault(); alert('Pesan Anda berhasil dikirim ke Admin BUMDesma.'); }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  placeholder="Masukkan nama Anda"
                  className="w-full px-4 py-2.5 bg-emerald-50/30 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nomor WhatsApp / HP</label>
                <input
                  type="text"
                  required
                  placeholder="0812xxxx"
                  className="w-full px-4 py-2.5 bg-emerald-50/30 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Pesan / Subjek</label>
                <textarea
                  rows="4"
                  required
                  placeholder="Tuliskan pertanyaan atau kebutuhan Anda..."
                  className="w-full px-4 py-2.5 bg-emerald-50/30 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                ></textarea>
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold py-3 rounded-xl transition-all shadow-md text-sm"
              >
                Kirim Pesan
              </button>
            </form>
          </div>

        </div>
      </section>
    </div>
  );
}