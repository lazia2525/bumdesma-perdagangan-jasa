import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '../config';

const AuthContext = createContext();

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readUser);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  // Jika ada token tersimpan, tunggu sampai profil (termasuk role) tervalidasi ke server
  const [authReady, setAuthReady] = useState(() => !localStorage.getItem('token'));

  const login = (userData, newToken) => {
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', newToken);
    setUser(userData);
    setToken(newToken);
    setAuthReady(true);
  };

  const logout = useCallback(() => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    setUser(null);
    setToken(null);
  }, []);

  // Sinkronkan data user (role, alamat, dll) dengan server; token kedaluwarsa -> logout otomatis
  useEffect(() => {
    if (!token) {
      setAuthReady(true);
      return;
    }
    let cancelled = false;
    axios
      .get(`${API_URL}/api/users/profile`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (cancelled) return;
        setUser((prev) => {
          const merged = { ...(prev || {}), ...res.data, username: res.data.username || prev?.username };
          localStorage.setItem('user', JSON.stringify(merged));
          return merged;
        });
      })
      .catch((err) => {
        if (!cancelled && err.response?.status === 401) logout();
      })
      .finally(() => !cancelled && setAuthReady(true));
    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAdmin, authReady }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
