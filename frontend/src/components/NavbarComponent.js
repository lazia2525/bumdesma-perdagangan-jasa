import React, { useState } from 'react';
import {
    HiUser,
    HiOutlineLogin,
    HiOutlineLogout,
    HiOutlineClipboardList,
    HiOutlineViewGrid,
    HiOutlineExclamationCircle
} from 'react-icons/hi';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link, useLocation } from 'react-router-dom';

function NavbarComponent() {
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const { user, logout, isAdmin } = useAuth();
    const navigate = useNavigate();
    const location = useLocation(); // Hook untuk mengetahui path URL saat ini

    const handleLogout = () => {
        logout();
        setShowLogoutModal(false);
        navigate('/login');
    };

    // Helper untuk mengecek apakah link sedang aktif
    const isActive = (path) => location.pathname === path;

    return (
        <div className="w-full bg-emerald-950 font-poppins text-white border-b border-emerald-800/60 shadow-md">
            {/* Custom Logout Modal */}
            {showLogoutModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl p-6 max-w-sm w-full mx-4 shadow-2xl animate-fadeIn text-gray-800">
                        <div className="text-center">
                            <HiOutlineExclamationCircle className="mx-auto mb-4 h-12 w-12 text-amber-500" />
                            <h3 className="mb-5 text-lg font-medium text-gray-800">
                                Apakah Anda yakin ingin keluar?
                            </h3>
                            <div className="flex justify-center gap-4">
                                <button
                                    onClick={() => setShowLogoutModal(false)}
                                    className="px-5 py-2 text-gray-600 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors font-medium text-sm"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={handleLogout}
                                    className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium text-sm"
                                >
                                    Ya, Keluar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="container mx-auto max-w-7xl">
                <nav className="flex items-center justify-between py-4 px-4">
                    {/* Brand Logo & Identitas BUMDesma */}
                    <Link to="/" className="flex items-center space-x-3 group">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-200 text-emerald-950 flex items-center justify-center font-black text-xl shadow-md group-hover:scale-105 transition-transform">
                            RE
                        </div>
                        <div className="flex flex-col">
                            <span className="font-extrabold text-lg tracking-wide text-white group-hover:text-amber-300 transition-colors">
                                BUMDesma Rusa Emas
                            </span>
                            <span className="text-[10px] text-emerald-300 tracking-wider font-medium uppercase -mt-1">
                                Rancakalong • Sumedang
                            </span>
                        </div>
                    </Link>

                    {/* Nav Links Dinamis Berdasarkan URL Active */}
                    <div className="hidden md:flex space-x-8 text-sm font-semibold tracking-wide">
                        <Link 
                            to="/" 
                            className={`transition-all py-1 ${
                                isActive('/') 
                                    ? 'text-amber-300 border-b-2 border-amber-300' 
                                    : 'text-emerald-100 hover:text-amber-300'
                            }`}
                        >
                            Beranda
                        </Link>
                        <Link 
                            to="/product-list" 
                            className={`transition-all py-1 ${
                                isActive('/product-list') 
                                    ? 'text-amber-300 border-b-2 border-amber-300' 
                                    : 'text-emerald-100 hover:text-amber-300'
                            }`}
                        >
                            Katalog Produk
                        </Link>
                        <Link 
                            to="/about" 
                            className={`transition-all py-1 ${
                                isActive('/about') 
                                    ? 'text-amber-300 border-b-2 border-amber-300' 
                                    : 'text-emerald-100 hover:text-amber-300'
                            }`}
                        >
                            Tentang BUMDesma
                        </Link>
                        <Link 
                            to="/contact" 
                            className={`transition-all py-1 ${
                                isActive('/contact') 
                                    ? 'text-amber-300 border-b-2 border-amber-300' 
                                    : 'text-emerald-100 hover:text-amber-300'
                            }`}
                        >
                            Kontak & Layanan
                        </Link>
                    </div>

                    {/* User Dropdown */}
                    <div className="relative">
                        <button
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            className="p-2 rounded-full hover:bg-emerald-800/60 transition-colors flex items-center space-x-2 border border-emerald-800"
                        >
                            <HiUser className="h-5 w-5 text-amber-300" />
                            {user && (
                                <span className="text-xs font-semibold text-emerald-100 pr-1 hidden sm:inline">
                                    {user.username}
                                </span>
                            )}
                        </button>

                        {isDropdownOpen && (
                            <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl py-2 z-50 border border-emerald-100 text-gray-800">
                                {user ? (
                                    <>
                                        <div className="px-4 py-2 border-b border-gray-100">
                                            <p className="text-xs text-gray-400 font-medium">Akun Pengguna</p>
                                            <p className="text-sm font-bold text-gray-800 truncate">{user.username}</p>
                                        </div>
                                        {isAdmin && (
                                            <button
                                                onClick={() => {
                                                    setIsDropdownOpen(false);
                                                    navigate('/admin');
                                                }}
                                                className="flex items-center w-full text-left px-4 py-2.5 text-emerald-900 hover:bg-emerald-50 transition-colors text-sm font-bold"
                                            >
                                                <HiOutlineViewGrid className="mr-2.5 text-emerald-700 w-4 h-4" />
                                                Panel Admin
                                            </button>
                                        )}
                                        <button
                                            onClick={() => {
                                                setIsDropdownOpen(false);
                                                navigate('/profile');
                                            }}
                                            className="block w-full text-left px-4 py-2.5 text-gray-700 hover:bg-emerald-50 transition-colors text-sm font-medium"
                                        >
                                            Profil Saya
                                        </button>
                                        {!isAdmin && (
                                            <button
                                                onClick={() => {
                                                    setIsDropdownOpen(false);
                                                    navigate('/my-orders');
                                                }}
                                                className="flex items-center w-full text-left px-4 py-2.5 text-gray-700 hover:bg-emerald-50 transition-colors text-sm font-medium"
                                            >
                                                <HiOutlineClipboardList className="mr-2.5 text-amber-600 w-4 h-4" />
                                                Pesanan Saya
                                            </button>
                                        )}
                                        <div className="border-t border-gray-100 my-1"></div>
                                        <button
                                            onClick={() => {
                                                setIsDropdownOpen(false);
                                                setShowLogoutModal(true);
                                            }}
                                            className="flex items-center w-full text-left px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors text-sm font-semibold"
                                        >
                                            <HiOutlineLogout className="mr-2.5 w-4 h-4" />
                                            Keluar
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        onClick={() => {
                                            setIsDropdownOpen(false);
                                            navigate('/login');
                                        }}
                                        className="flex items-center w-full text-left px-4 py-2.5 text-emerald-900 hover:bg-emerald-50 transition-colors text-sm font-bold"
                                    >
                                        <HiOutlineLogin className="mr-2.5 text-emerald-700 w-4 h-4" />
                                        Masuk / Daftar
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </nav>
            </div>
        </div>
    );
}

export default NavbarComponent;