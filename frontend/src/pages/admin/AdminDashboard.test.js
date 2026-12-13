import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import axios from 'axios';
import AdminDashboard from './AdminDashboard';
import ProtectedRoute from '../../components/ProtectedRoute';
import { AuthProvider } from '../../contexts/AuthContext';

jest.mock('axios', () => ({
  __esModule: true,
  default: { get: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-router-dom', () => {
  const React = require('react');
  return {
    Link: ({ to, children, ...p }) => React.createElement('a', { href: to, ...p }, children),
    useNavigate: () => jest.fn(),
    useLocation: () => ({ pathname: '/admin' }),
    Navigate: ({ to }) => React.createElement('div', null, `REDIRECT:${to}`),
  };
}, { virtual: true });

const order = {
  _id: 'o1',
  orderId: 'TRX-1700000000-123',
  user: { name: 'Siti Rahmawati', email: 'siti@mail.com', phone: '0811111' },
  items: [{ name: 'Beras Organik 5kg', quantity: 2, price: 75000 }],
  totalAmount: 150000,
  shippingAddress: 'Jl. Desa No 1, Rancakalong',
  paymentStatus: 'settlement',
  orderStatus: 'baru',
  createdAt: '2026-11-16T03:00:00Z',
};

const mockApi = (role) => {
  axios.get.mockImplementation((url) => {
    if (url.includes('/api/users/profile')) return Promise.resolve({ data: { role, username: role } });
    if (url.includes('/api/admin/stats')) return Promise.resolve({ data: { data: { totalRevenue: 150000, totalOrders: 1, newOrders: 1, totalCustomers: 1, totalProducts: 1, topProducts: [{ _id: 'p1', name: 'Beras Organik 5kg', sales: 2, revenue: 150000 }] } } });
    if (url.includes('/api/transactions')) return Promise.resolve({ data: { data: [order] } });
    if (url.includes('/api/admin/customers')) return Promise.resolve({ data: { data: [] } });
    if (url.includes('/api/products')) return Promise.resolve({ data: [] });
    return Promise.reject(new Error('unmocked ' + url));
  });
};

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

test('dashboard admin menampilkan pesanan customer dari API (bukan data palsu)', async () => {
  localStorage.setItem('token', 't');
  localStorage.setItem('user', JSON.stringify({ role: 'admin', username: 'admin' }));
  mockApi('admin');

  render(<AuthProvider><AdminDashboard /></AuthProvider>);

  expect(await screen.findByText('TRX-1700000000-123')).toBeTruthy();
  expect(screen.getAllByText('Siti Rahmawati').length).toBeGreaterThan(0);
  expect(screen.getByText(/ada 1 pesanan baru/i)).toBeTruthy();
  expect(screen.queryByText('Kelompok Tani Mekar')).toBeNull(); // data hardcode lama sudah hilang
  expect(axios.get.mock.calls.some(([u]) => u.endsWith('/api/transactions'))).toBe(true);
});

test('admin dapat mengubah status pesanan lewat PATCH', async () => {
  localStorage.setItem('token', 't');
  localStorage.setItem('user', JSON.stringify({ role: 'admin', username: 'admin' }));
  mockApi('admin');
  axios.patch.mockResolvedValue({ data: { data: { ...order, orderStatus: 'diproses' } } });

  render(<AuthProvider><AdminDashboard /></AuthProvider>);
  await screen.findByText('TRX-1700000000-123');

  fireEvent.click(screen.getAllByText('Detail')[0]);
  expect(await screen.findByText('Detail Pesanan')).toBeTruthy();
  fireEvent.change(screen.getByDisplayValue('Baru'), { target: { value: 'diproses' } });
  fireEvent.click(screen.getByText('Simpan'));

  await waitFor(() => expect(axios.patch).toHaveBeenCalled());
  expect(axios.patch.mock.calls[0][0]).toMatch(/\/api\/transactions\/o1\/status$/);
  expect(axios.patch.mock.calls[0][1]).toEqual({ orderStatus: 'diproses' });
  expect(await screen.findByText('Status pesanan diperbarui.')).toBeTruthy();
});

test('route admin: customer dialihkan ke "/", tamu dialihkan ke "/login"', async () => {
  localStorage.setItem('token', 't');
  localStorage.setItem('user', JSON.stringify({ role: 'customer', username: 'budi' }));
  mockApi('customer');
  const { unmount } = render(<AuthProvider><ProtectedRoute adminOnly><div>RAHASIA ADMIN</div></ProtectedRoute></AuthProvider>);
  expect(await screen.findByText('REDIRECT:/')).toBeTruthy();
  expect(screen.queryByText('RAHASIA ADMIN')).toBeNull();
  unmount();

  localStorage.clear();
  render(<AuthProvider><ProtectedRoute adminOnly><div>RAHASIA ADMIN</div></ProtectedRoute></AuthProvider>);
  expect(await screen.findByText('REDIRECT:/login')).toBeTruthy();
});
