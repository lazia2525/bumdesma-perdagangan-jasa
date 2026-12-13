import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import NavbarComponent from '../../components/NavbarComponent';
import { API_URL, PRODUCT_CATEGORIES } from '../../config';
import { useAuth } from '../../contexts/AuthContext';

export default function ProductUpload() {
  // Hooks
  const navigate = useNavigate();
  const { token } = useAuth();
  const fileInputRef = useRef(null);

  // States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [formProgress, setFormProgress] = useState(0);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [draggedImageIndex, setDraggedImageIndex] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    stock: '',
    category: '',
    condition: 'new',
    tipe: '',
    description: '',
    images: []
  });

  // Kategori Komoditas BUMDesma Rancakalong
  const categories = PRODUCT_CATEGORIES.map((c) => c.name);

  // Calculate form progress
  useEffect(() => {
    const requiredFields = ['name', 'price', 'stock', 'category', 'tipe', 'description'];
    const filledFields = requiredFields.filter(field => String(formData[field]).trim() !== '');
    const imageProgress = formData.images.length > 0 ? 1 : 0;
    const progress = Math.round(((filledFields.length + imageProgress) / (requiredFields.length + 1)) * 100);
    setFormProgress(progress);
  }, [formData]);

  // Handlers
  const handleChange = (e) => {
    const { name, value } = e.target;
    if ((name === 'price' || name === 'stock') && value !== '' && !/^\d+$/.test(value)) return;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    if (formData.images.length + files.length > 5) {
      setError('Maksimum 5 gambar yang diperbolehkan');
      setTimeout(() => setError(null), 3000);
      return;
    }

    const newImagePreviews = [...imagePreviews];
    const newImages = [...formData.images];

    files.forEach(file => {
      if (!file.type.match('image.*')) {
        setError('Harap upload file gambar saja (JPG, PNG, atau GIF)');
        setTimeout(() => setError(null), 3000);
        return;
      }

      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target && ev.target.result) {
          newImagePreviews.push(ev.target.result.toString());
          setImagePreviews([...newImagePreviews]);
        }
      };
      reader.readAsDataURL(file);
      newImages.push(file);
    });

    setFormData(prev => ({ ...prev, images: newImages }));
    if (e.target) e.target.value = '';
  };

  const removeImage = (index) => {
    if (index < 0 || index >= imagePreviews.length) return;

    const newImagePreviews = [...imagePreviews];
    newImagePreviews.splice(index, 1);

    const newImages = [...formData.images];
    newImages.splice(index, 1);

    setImagePreviews(newImagePreviews);
    setFormData(prev => ({ ...prev, images: newImages }));
  };

  const reorderImages = (fromIndex, toIndex) => {
    if (fromIndex < 0 || fromIndex >= imagePreviews.length ||
      toIndex < 0 || toIndex >= imagePreviews.length) return;

    const newImagePreviews = [...imagePreviews];
    const [movedPreview] = newImagePreviews.splice(fromIndex, 1);
    newImagePreviews.splice(toIndex, 0, movedPreview);
    setImagePreviews(newImagePreviews);

    const newImages = [...formData.images];
    const [movedImage] = newImages.splice(fromIndex, 1);
    newImages.splice(toIndex, 0, movedImage);
    setFormData(prev => ({ ...prev, images: newImages }));
  };

  const moveImageLeft = index => (index > 0) && reorderImages(index, index - 1);
  const moveImageRight = index => (index < imagePreviews.length - 1) && reorderImages(index, index + 1);

  // Drag & Drop handlers
  const handleDragStart = (e, index) => {
    if (e.dataTransfer) {
      setDraggedImageIndex(index);
      e.dataTransfer.effectAllowed = 'move';
      const dragGhost = document.createElement('div');
      dragGhost.style.position = 'absolute';
      dragGhost.style.top = '-1000px';
      document.body.appendChild(dragGhost);
      e.dataTransfer.setDragImage(dragGhost, 0, 0);
      setTimeout(() => dragGhost.parentNode && dragGhost.parentNode.removeChild(dragGhost), 0);
    }
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedImageIndex === null || draggedImageIndex === index) return;
    e.currentTarget?.classList.add('bg-emerald-50', 'border-emerald-300');
  };

  const handleDragLeave = e => {
    e.preventDefault();
    e.currentTarget?.classList.remove('bg-emerald-50', 'border-emerald-300');
  };

  const handleDrop = (e, index) => {
    e.preventDefault();
    e.currentTarget?.classList.remove('bg-emerald-50', 'border-emerald-300');
    if (draggedImageIndex !== null && draggedImageIndex !== index) {
      reorderImages(draggedImageIndex, index);
      setDraggedImageIndex(null);
    }
  };

  // Form validation and navigation
  const validateForm = () => {
    if (!formData.name.trim()) { setError('Nama komoditas harus diisi'); return false; }
    if (formData.price === '') { setError('Harga komoditas harus diisi'); return false; }
    if (formData.stock === '') { setError('Stok komoditas harus diisi'); return false; }
    if (!formData.category) { setError('Kategori komoditas harus dipilih'); return false; }
    if (!formData.tipe.trim()) { setError('Satuan/Tipe komoditas harus diisi'); return false; }
    if (!formData.description.trim()) { setError('Deskripsi komoditas harus diisi'); return false; }
    if (formData.images.length === 0) { setError('Upload minimal 1 foto produk komoditas'); return false; }
    return true;
  };

  const nextStep = () => {
    if (activeStep === 1 && formData.images.length === 0) {
      setError('Upload minimal 1 foto produk komoditas');
      setTimeout(() => setError(null), 3000);
      return;
    } else if (
      activeStep === 2 &&
      (!formData.name.trim() || formData.price === '' || formData.stock === '' || !formData.category || !formData.tipe.trim())
    ) {
      setError('Mohon lengkapi semua field yang wajib diisi');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (activeStep < 3) {
      setActiveStep(activeStep + 1);
      window.scrollTo(0, 0);
    }
  };

  const prevStep = () => {
    if (activeStep > 1) {
      setActiveStep(activeStep - 1);
      window.scrollTo(0, 0);
    }
  };

  // Submit form handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!validateForm()) {
      setTimeout(() => setError(null), 3000);
      return;
    }

    setLoading(true);

    try {
      const uploadData = new FormData();
      uploadData.append('name', formData.name.trim());
      uploadData.append('price', Number(formData.price));
      uploadData.append('stock', Number(formData.stock));
      uploadData.append('category', formData.category);
      uploadData.append('condition', formData.condition);
      uploadData.append('tipe', formData.tipe.trim());
      uploadData.append('description', formData.description.trim());

      formData.images.forEach(image => uploadData.append('images', image));

      await axios.post(`${API_URL}/api/products`, uploadData, {
        headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` }
      });

      setSuccess(true);
      setTimeout(() => navigate('/admin'), 2000);

    } catch (err) {
      console.error('Error uploading product:', err);
      setError(err.response?.data?.message || 'Gagal mengunggah produk. Silakan coba lagi.');
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  };

  const showField = step => activeStep === step ? 'block' : 'hidden';

  return (
    <div className="min-h-screen bg-emerald-50/20 text-gray-800 relative font-poppins">
      <NavbarComponent />
      <div className="min-h-screen pt-8 pb-16 px-4 sm:px-6">
        <div className="w-full max-w-4xl mx-auto">
          {/* Header Title */}
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-black text-emerald-950">Tambah Komoditas BUMDesma</h1>
            <p className="text-xs text-emerald-800">Unggah produk unggulan warga dan UMKM Kecamatan Rancakalong</p>
          </div>

          {/* Progress Bar */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-emerald-100 mb-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-gray-700">Progress Pengisian: {formProgress}%</p>
              <span className="text-xs text-amber-600 font-extrabold">{formProgress === 100 ? 'Siap Diunggah' : 'Belum Lengkap'}</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
              <div className="bg-amber-400 h-2.5 rounded-full transition-all duration-500" style={{ width: `${formProgress}%` }}></div>
            </div>
          </div>

          {/* Navigation Steps */}
          <div className="flex items-center justify-between mb-6 bg-white p-1.5 rounded-2xl shadow-sm border border-emerald-100">
            <button
              onClick={() => setActiveStep(1)}
              className={`flex-1 py-3 text-center rounded-xl text-xs font-bold transition-all ${activeStep === 1 ? 'bg-emerald-900 text-white shadow-md' : 'text-emerald-900 hover:bg-emerald-50'}`}
              type="button"
            >
              1. Foto Produk
            </button>
            <button
              onClick={() => formData.images.length > 0 ? setActiveStep(2) : null}
              disabled={formData.images.length === 0}
              className={`flex-1 py-3 text-center rounded-xl text-xs font-bold transition-all ${activeStep === 2 ? 'bg-emerald-900 text-white shadow-md' : 'text-emerald-900 hover:bg-emerald-50'}`}
              type="button"
            >
              2. Detail Komoditas
            </button>
            <button
              onClick={() => {
                if (formData.images.length > 0 && formData.name && formData.price !== '' && formData.stock !== '') setActiveStep(3);
              }}
              disabled={!(formData.images.length > 0 && formData.name && formData.price !== '' && formData.stock !== '')}
              className={`flex-1 py-3 text-center rounded-xl text-xs font-bold transition-all ${activeStep === 3 ? 'bg-emerald-900 text-white shadow-md' : 'text-emerald-900 hover:bg-emerald-50'}`}
              type="button"
            >
              3. Konfirmasi & Simpan
            </button>
          </div>

          {/* Main Content Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-emerald-100 overflow-hidden">
            {success && (
              <div className="p-12 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h2 className="text-2xl font-black text-gray-900 mb-2">Komoditas Berhasil Diunggah!</h2>
                <p className="text-xs text-gray-500 mb-6">Produk Anda kini telah terdaftar di katalog BUMDesma Rusa Emas.</p>
                <button onClick={() => navigate('/')} className="px-6 py-3 bg-emerald-900 text-white text-xs font-bold rounded-xl shadow hover:bg-emerald-950 transition-all" type="button">
                  Kembali ke Beranda
                </button>
              </div>
            )}

            {!success && (
              <form onSubmit={handleSubmit} className="p-6 md:p-8">
                {error && (
                  <div className="fixed top-24 right-4 z-50 max-w-md bg-white border-l-4 border-red-500 shadow-xl rounded-xl overflow-hidden p-4 flex items-center space-x-3">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-xs font-bold text-red-600">{error}</p>
                    <button onClick={() => setError(null)} className="ml-auto text-gray-400 hover:text-gray-600" type="button">✕</button>
                  </div>
                )}

                {/* Step 1: Image Upload */}
                <div className={showField(1)}>
                  <div className="mb-6">
                    <h2 className="text-lg font-bold text-gray-900 mb-1">Upload Foto Komoditas</h2>
                    <p className="text-xs text-gray-500">Unggah foto berkualitas agar menarik minat pembeli dan mitra desa.</p>
                  </div>

                  <div className="space-y-6">
                    <div className="border-2 border-dashed border-emerald-200 rounded-2xl p-6 bg-emerald-50/30">
                      {!imagePreviews.length ? (
                        <div
                          className="cursor-pointer flex flex-col items-center py-8"
                          onClick={() => fileInputRef.current && fileInputRef.current.click()}
                        >
                          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4 shadow-sm">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                          <h3 className="text-sm font-bold text-gray-800 mb-1">Klik untuk pilih foto produk</h3>
                          <p className="text-[11px] text-gray-500 mb-4 text-center max-w-sm">Dapat mengunggah hingga 5 foto dari berbagai sudut.</p>
                          <button
                            type="button"
                            className="px-5 py-2.5 bg-emerald-900 hover:bg-emerald-950 rounded-xl text-white text-xs font-bold transition-all shadow-sm"
                            onClick={() => fileInputRef.current && fileInputRef.current.click()}
                          >
                            Pilih Foto Komoditas
                          </button>
                        </div>
                      ) : (
                        <div>
                          <h3 className="text-xs font-bold text-gray-700 mb-3 uppercase tracking-wider">Pratinjau Foto</h3>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 mb-6">
                            {imagePreviews.map((preview, index) => (
                              <div
                                key={index}
                                className={`relative group border-2 rounded-xl overflow-hidden transition-all ${index === 0 ? 'border-amber-400 ring-2 ring-amber-200' : 'border-gray-200'}`}
                                draggable="true"
                                onDragStart={(e) => handleDragStart(e, index)}
                                onDragOver={(e) => handleDragOver(e, index)}
                                onDragLeave={handleDragLeave}
                                onDrop={(e) => handleDrop(e, index)}
                                onDragEnd={() => setDraggedImageIndex(null)}
                              >
                                <div className="aspect-square">
                                  <img src={preview} alt={`Preview ${index}`} className="w-full h-full object-cover" />
                                </div>
                                {index === 0 && (
                                  <div className="absolute top-2 left-2 bg-amber-400 text-emerald-950 text-[10px] font-black px-2 py-0.5 rounded shadow">
                                    Utama
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-opacity flex items-center justify-center opacity-0 group-hover:opacity-100">
                                  <button
                                    type="button"
                                    onClick={() => removeImage(index)}
                                    className="p-2 rounded-full bg-white text-red-600 shadow hover:bg-red-50 text-xs font-bold"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </div>
                            ))}

                            {imagePreviews.length < 5 && (
                              <div
                                className="aspect-square rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:bg-emerald-50/50 transition-colors"
                                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                              >
                                <span className="text-xl text-gray-400 font-bold">+</span>
                                <span className="text-[10px] text-gray-500 font-semibold">Tambah</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImageChange}
                        accept="image/*"
                        multiple
                        className="hidden"
                      />
                    </div>

                    <div className="border-t border-gray-100 pt-6 flex justify-end">
                      <button
                        type="button"
                        onClick={nextStep}
                        disabled={formData.images.length === 0}
                        className={`px-6 py-3 bg-emerald-900 rounded-xl text-white text-xs font-bold flex items-center shadow-sm ${formData.images.length === 0 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-emerald-950 transition-all'}`}
                      >
                        Lanjutkan ke Detail
                      </button>
                    </div>
                  </div>
                </div>

                {/* Step 2: Product Detail */}
                <div className={showField(2)}>
                  <div className="mb-6">
                    <h2 className="text-lg font-bold text-gray-900 mb-1">Informasi Detail Komoditas</h2>
                    <p className="text-xs text-gray-500">Lengkapi data harga, stok, kategori, dan deskripsi produk.</p>
                  </div>

                  <div className="space-y-4 text-xs">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Nama Komoditas <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                        placeholder="Contoh: Beras Organik Rancakalong 5kg"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Harga (Rp) <span className="text-red-500">*</span></label>
                        <input
                          type="text"
                          inputMode="numeric"
                          name="price"
                          value={formData.price}
                          onChange={handleChange}
                          className="w-full px-4 py-3 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                          placeholder="Contoh: 65000"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Stok Awal <span className="text-red-500">*</span></label>
                        <input
                          type="text"
                          inputMode="numeric"
                          name="stock"
                          value={formData.stock}
                          onChange={handleChange}
                          className="w-full px-4 py-3 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                          placeholder="Contoh: 10"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Satuan / Tipe Produk <span className="text-red-500">*</span></label>
                        <input
                          type="text"
                          name="tipe"
                          value={formData.tipe}
                          onChange={handleChange}
                          className="w-full px-4 py-3 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                          placeholder="Contoh: Karung, Botol, Pcs, Kilogram"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Kategori Komoditas <span className="text-red-500">*</span></label>
                      <select
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none bg-white"
                      >
                        <option value="" disabled>Pilih Kategori Komoditas</option>
                        {categories.map((cat, idx) => (
                          <option key={idx} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Deskripsi Produk <span className="text-red-500">*</span></label>
                      <textarea
                        name="description"
                        rows="4"
                        value={formData.description}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                        placeholder="Tuliskan spesifikasi, keunggulan, atau asal kelompok tani/UMKM..."
                      ></textarea>
                    </div>

                    <div className="border-t border-gray-100 pt-6 flex justify-between">
                      <button
                        type="button"
                        onClick={prevStep}
                        className="px-5 py-3 border border-gray-300 rounded-xl text-gray-700 font-bold hover:bg-gray-50 transition-all"
                      >
                        Kembali
                      </button>
                      <button
                        type="button"
                        onClick={nextStep}
                        className="px-6 py-3 bg-emerald-900 hover:bg-emerald-950 text-white font-bold rounded-xl shadow-sm transition-all"
                      >
                        Lanjutkan ke Konfirmasi
                      </button>
                    </div>
                  </div>
                </div>

                {/* Step 3: Review & Submit */}
                <div className={showField(3)}>
                  <div className="mb-6">
                    <h2 className="text-lg font-bold text-gray-900 mb-1">Konfirmasi & Simpan Komoditas</h2>
                    <p className="text-xs text-gray-500">Periksa kembali ringkasan data sebelum disimpan ke database.</p>
                  </div>

                  <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100 mb-6 text-xs space-y-2">
                    <p><strong>Nama:</strong> {formData.name}</p>
                    <p><strong>Harga:</strong> Rp {Number(formData.price || 0).toLocaleString('id-ID')}</p>
                    <p><strong>Stok Awal:</strong> {Number(formData.stock || 0).toLocaleString('id-ID')}</p>
                    <p><strong>Kategori:</strong> {formData.category}</p>
                    <p><strong>Satuan:</strong> {formData.tipe}</p>
                    <p><strong>Deskripsi:</strong> {formData.description}</p>
                  </div>

                  <div className="border-t border-gray-100 pt-6 flex justify-between">
                    <button
                      type="button"
                      onClick={prevStep}
                      className="px-5 py-3 border border-gray-300 rounded-xl text-gray-700 font-bold hover:bg-gray-50 transition-all text-xs"
                    >
                      Kembali
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-8 py-3 bg-amber-400 hover:bg-amber-500 text-emerald-950 font-black text-xs rounded-xl shadow transition-all"
                    >
                      {loading ? 'Menyimpan...' : 'Simpan & Publikasikan Komoditas'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}