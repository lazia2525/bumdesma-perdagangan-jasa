import React, { useState } from 'react';
import { TextInput, Button, Alert } from 'flowbite-react';
import { HiUser, HiMail, HiPhone, HiLockClosed, HiInformationCircle, HiHome } from 'react-icons/hi';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../../config';

function RegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    confirmPassword: '',
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.id]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (formData.password !== formData.confirmPassword) {
      return setError('Password dan Konfirmasi Password tidak cocok');
    }

    try {
      const res = await axios.post(`${API_URL}/api/auth/register`, {
        name: formData.name, // Mengirim field 'name' yang wajib diisi oleh Mongoose
        username: formData.username,
        email: formData.email,
        password: formData.password,
        phone: formData.phone,
        address: formData.address,
      });

      // Redirect ke halaman verifikasi email
      navigate(`/verif-email?email=${encodeURIComponent(formData.email)}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Registrasi gagal, silakan coba lagi.');
    }
  };

  return (
    <div className="min-h-screen w-full bg-emerald-950 flex items-center justify-center p-4 font-poppins">
      <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full border border-emerald-100">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-200 text-emerald-950 flex items-center justify-center font-black text-2xl shadow-md mb-2">
            RE
          </div>
          <h2 className="text-2xl font-black text-gray-800">Daftar Akun Baru</h2>
          <p className="text-xs text-gray-500">BUMDesma Rusa Emas Rancakalong</p>
        </div>

        {error && (
          <Alert color="failure" icon={HiInformationCircle} className="mb-4 text-xs">
            {error}
          </Alert>
        )}
        {success && (
          <Alert color="success" icon={HiInformationCircle} className="mb-4 text-xs">
            {success}
          </Alert>
        )}

        <form className="space-y-4" onSubmit={handleSubmit}>
          {/* id="name" ditambahkan di sini agar sesuai dengan pendaftaran state formData */}
          <TextInput id="name" type="text" placeholder="Nama Lengkap" icon={HiUser} required onChange={handleChange} value={formData.name} />
          <TextInput id="username" type="text" placeholder="Username" icon={HiUser} required onChange={handleChange} value={formData.username} />
          <TextInput id="email" type="email" placeholder="Alamat Email" icon={HiMail} required onChange={handleChange} value={formData.email} />
          <TextInput id="phone" type="tel" placeholder="Nomor Telepon / WA" icon={HiPhone} required onChange={handleChange} value={formData.phone} />
          <TextInput id="address" type="text" placeholder="Alamat Lengkap" icon={HiHome} required onChange={handleChange} value={formData.address} />
          <TextInput id="password" type="password" placeholder="Password" icon={HiLockClosed} required onChange={handleChange} value={formData.password} />
          <TextInput id="confirmPassword" type="password" placeholder="Konfirmasi Password" icon={HiLockClosed} required onChange={handleChange} value={formData.confirmPassword} />

          <Button type="submit" color="success" className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold mt-2 py-0.5">
            DAFTAR SEKARANG
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-600">
          Sudah memiliki akun?{' '}
          <Link to="/login" className="text-amber-600 hover:underline font-bold">
            Masuk di sini
          </Link>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;