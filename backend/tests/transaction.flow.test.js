// Tes alur pesanan + stok. Memakai route & middleware ASLI; database dan Midtrans diganti tiruan
// sehingga tidak butuh MongoDB maupun internet.   Jalankan:  npm test
process.env.JWT_SECRET = 'test-secret';
const path = require('path');
const B = path.join(__dirname, '..');
const mongoose = require(B + '/node_modules/mongoose');
const jwt = require(B + '/node_modules/jsonwebtoken');
const express = require(B + '/node_modules/express');
const assert = require('assert');
const oid = () => new mongoose.Types.ObjectId();

// ---------------------------------------------------------------- data tiruan
const admin = { _id: oid(), name: 'Admin', role: 'admin', email: 'a@x.id' };
const cust1 = { _id: oid(), name: 'Siti', role: 'customer', email: 's@x.id', phone: '0811' };
const cust2 = { _id: oid(), name: 'Budi', role: 'customer', email: 'b@x.id' };
const users = [admin, cust1, cust2];
const mkProd = (name, price, stock, extra = {}) => ({ _id: oid(), name, price, stock, type: 'barang', isAvailable: true, ...extra });
let beras, kopi, jasa, habis, nonaktif, products, txStore;
const resetData = () => {
  beras = mkProd('Beras Organik 5kg', 75000, 5);
  kopi = mkProd('Kopi Rancakalong', 50000, 3);
  jasa = mkProd('Jasa Angkut Hasil Tani', 200000, 0, { type: 'jasa' });
  habis = mkProd('Gula Aren', 30000, 0);
  nonaktif = mkProd('Madu', 90000, 9, { isAvailable: false });
  products = [beras, kopi, jasa, habis, nonaktif];
  txStore = [];
};
resetData();
const stockOf = (p) => products.find((x) => x._id === p._id).stock;

// ---------------------------------------------------------------- stub modul
const stub = (rel, exp) => { const f = require.resolve(B + '/' + rel); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
const byId = (arr, id) => arr.find((x) => x._id.toString() === String(id));
stub('models/User.js', { findById: (id) => ({ select: async () => byId(users, id) || null }) });
stub('models/product.js', {
  find: async (q) => products.filter((p) => q._id.$in.map(String).includes(p._id.toString())),
  findOneAndUpdate: async (q, upd) => {            // atomik: cek stok & kurangi dalam satu langkah
    const p = byId(products, q._id);
    if (!p || p.stock < q.stock.$gte) return null;
    p.stock += upd.$inc.stock; return p;
  },
  updateOne: async (q, upd) => { const p = byId(products, q._id); if (p) p.stock += upd.$inc.stock; return { matchedCount: p ? 1 : 0 }; },
  findByIdAndUpdate: async (id, upd) => { const p = byId(products, id); if (!p) return null; Object.assign(p, upd); return p; },
  findByIdAndDelete: async (id) => { const p = byId(products, id); if (p) products.splice(products.indexOf(p), 1); return p || null; },
});
const chain = (data) => { const c = { populate: () => c, sort: () => c, then: (a, b) => Promise.resolve(data).then(a, b) }; return c; };
class Tx {
  constructor(d) { Object.assign(this, { stockReleased: false, createdAt: new Date() }, d, { _id: oid() }); }
  async save() { if (!txStore.includes(this)) txStore.push(this); return this; }
  async populate() { return this; }
  static findOne(q) { return Promise.resolve(txStore.find((t) => t.orderId === q.orderId) || null); }
  static findById(id) { return Promise.resolve(byId(txStore, id) || null); }
  static find(q) {
    return chain(txStore.filter((t) =>
      (!q.user || t.user.toString() === q.user.toString()) &&
      (!q.paymentStatus || t.paymentStatus === q.paymentStatus) &&
      (!q.createdAt || t.createdAt < q.createdAt.$lt)));
  }
  static async findOneAndUpdate(q) {                // klaim atomik penanda stockReleased
    const t = byId(txStore, q._id);
    if (!t || t.stockReleased === true) return null;
    t.stockReleased = true; return t;
  }
}
Tx.ORDER_STATUSES = ['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];
stub('models/transaction.js', Tx);

let midtransFails = false, midtransStatus, cancelCalls = [];
const midtransReset = () => { midtransFails = false; midtransStatus = { transaction_status: 'pending' }; cancelCalls = []; };
midtransReset();
stub('utils/midtrans.js', {
  createTransaction: async () => { if (midtransFails) throw new Error('Midtrans down'); return { token: 'tok-123', redirect_url: 'https://pay/x' }; },
  transaction: {
    status: async () => { if (midtransStatus instanceof Error) throw midtransStatus; return midtransStatus; },
    notification: async (b) => b,
    cancel: async (id) => { cancelCalls.push(id); return {}; },
  },
});

// ---------------------------------------------------------------- app (route + middleware asli)
const app = express();
app.use(express.json());
app.use('/api/transactions', require(B + '/route/transactionRoute.js'));
app.use('/api/products', require(B + '/route/productRoutes.js'));
const { expireStalePending } = require(B + '/controller/transactionController.js');

const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  const tok = (u) => jwt.sign({ id: u._id.toString() }, 'test-secret');
  const call = async (method, url, user, body) => {
    const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: 'Bearer ' + tok(user) } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json().catch(() => ({})) };
  };
  const order = (user, items, extra = {}) => call('POST', '/transactions/create', user, { items, shippingAddress: 'Jl. Desa No 1, Rancakalong', ...extra });
  let pass = 0, fail = 0;
  const ok = async (name, fn) => {
    resetData(); midtransReset();
    try { await fn(); pass++; console.log('  ✔', name); } catch (e) { fail++; console.log('  ✘', name, '\n     ', e.message); process.exitCode = 1; }
  };

  console.log('Alur pesanan customer -> admin');
  await ok('tanpa token ditolak (401)', async () => assert.strictEqual((await call('POST', '/transactions/create', null, {})).status, 401));
  await ok('harga dari browser DIABAIKAN; total dihitung dari DB', async () => {
    const r = await order(cust1, [{ product: beras._id, quantity: 2, price: 1 }], { totalAmount: 1 });
    assert.strictEqual(r.status, 201); assert.strictEqual(r.json.data.totalAmount, 150000);
    assert.strictEqual(r.json.data.items[0].name, 'Beras Organik 5kg'); assert.strictEqual(r.json.data.orderStatus, 'baru');
  });
  await ok('alamat kosong / produk nonaktif / qty tidak valid ditolak (400)', async () => {
    assert.strictEqual((await call('POST', '/transactions/create', cust1, { items: [{ product: beras._id, quantity: 1 }], shippingAddress: '  ' })).status, 400);
    assert.strictEqual((await order(cust1, [{ product: nonaktif._id, quantity: 1 }])).status, 400);
    assert.strictEqual((await order(cust1, [{ product: beras._id, quantity: -3 }])).status, 400);
  });
  await ok('admin melihat pesanan customer; customer lain tidak', async () => {
    await order(cust1, [{ product: beras._id, quantity: 1 }]);
    assert.strictEqual((await call('GET', '/transactions', admin)).json.data.length, 1);
    assert.strictEqual((await call('GET', '/transactions', cust1)).json.data.length, 1);
    assert.strictEqual((await call('GET', '/transactions', cust2)).json.data.length, 0);
  });
  await ok('pembayaran: sync -> Lunas; admin proses sampai selesai; aturan akses', async () => {
    const o = (await order(cust1, [{ product: beras._id, quantity: 1 }])).json.data;
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: 'diproses' })).status, 400); // belum lunas
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, cust1, { orderStatus: 'selesai' })).status, 403);
    assert.strictEqual((await call('GET', `/transactions/${o.orderId}/sync`, cust2)).status, 403);
    midtransStatus = { transaction_status: 'settlement' };
    const s = await call('GET', `/transactions/${o.orderId}/sync`, cust1);
    assert.strictEqual(s.json.data.paymentStatus, 'settlement'); assert.ok(s.json.data.paidAt);
    for (const st of ['diproses', 'dikirim', 'selesai']) assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: st })).json.data.orderStatus, st);
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: 'hacked' })).status, 400);
  });
  await ok('hak akses produk: customer/tamu tidak bisa tambah atau hapus', async () => {
    assert.strictEqual((await call('POST', '/products', cust1, {})).status, 403);
    assert.strictEqual((await call('POST', '/products', null, {})).status, 401);
    assert.strictEqual((await call('DELETE', `/products/${beras._id}`, cust1)).status, 403);
  });

  console.log('Stok: penguncian saat checkout');
  await ok('checkout berhasil mengurangi stok (5 -> 3)', async () => {
    const r = await order(cust1, [{ product: beras._id, quantity: 2 }]);
    assert.strictEqual(r.status, 201); assert.strictEqual(stockOf(beras), 3); assert.strictEqual(r.json.data.items[0].trackStock, true);
  });
  await ok('jumlah melebihi stok ditolak (409), stok tidak berubah', async () => {
    const r = await order(cust1, [{ product: beras._id, quantity: 6 }]);
    assert.strictEqual(r.status, 409); assert.match(r.json.message, /tersisa 5/); assert.strictEqual(stockOf(beras), 5); assert.strictEqual(txStore.length, 0);
  });
  await ok('stok habis ditolak (409) dengan pesan jelas', async () => {
    const r = await order(cust1, [{ product: habis._id, quantity: 1 }]);
    assert.strictEqual(r.status, 409); assert.match(r.json.message, /habis/);
  });
  await ok('item produk sama digabung (2+2 melebihi stok 3 -> ditolak)', async () => {
    kopi.stock = 3;
    assert.strictEqual((await order(cust1, [{ product: kopi._id, quantity: 2 }, { product: kopi._id, quantity: 2 }])).status, 409);
    assert.strictEqual(stockOf(kopi), 3);
    assert.strictEqual((await order(cust1, [{ product: beras._id, quantity: 2 }, { product: beras._id, quantity: 2 }])).status, 201);
    assert.strictEqual(stockOf(beras), 1);
  });
  await ok('dua pembeli berebut sisa stok: hanya satu yang berhasil', async () => {
    beras.stock = 2;
    const [a, b] = await Promise.all([order(cust1, [{ product: beras._id, quantity: 2 }]), order(cust2, [{ product: beras._id, quantity: 2 }])]);
    assert.deepStrictEqual([a.status, b.status].sort(), [201, 409]); assert.strictEqual(stockOf(beras), 0);
  });
  await ok('multi-item: item kedua gagal -> kunci item pertama dibatalkan (rollback)', async () => {
    const r = await order(cust1, [{ product: beras._id, quantity: 2 }, { product: kopi._id, quantity: 9 }]);
    assert.strictEqual(r.status, 409); assert.strictEqual(stockOf(beras), 5); assert.strictEqual(stockOf(kopi), 3);
  });
  await ok('Midtrans gagal -> stok dikembalikan, tidak ada pesanan tersimpan', async () => {
    midtransFails = true;
    const r = await order(cust1, [{ product: beras._id, quantity: 3 }]);
    assert.strictEqual(r.status, 500); assert.strictEqual(stockOf(beras), 5); assert.strictEqual(txStore.length, 0);
  });
  await ok('produk jasa tidak dibatasi stok', async () => {
    const r = await order(cust1, [{ product: jasa._id, quantity: 10 }]);
    assert.strictEqual(r.status, 201); assert.strictEqual(stockOf(jasa), 0); assert.strictEqual(r.json.data.items[0].trackStock, false);
  });

  console.log('Stok: pengembalian');
  await ok('webhook expire mengembalikan stok SATU KALI (idempoten)', async () => {
    const o = (await order(cust1, [{ product: beras._id, quantity: 2 }])).json.data; assert.strictEqual(stockOf(beras), 3);
    for (let i = 0; i < 2; i++) assert.strictEqual((await call('POST', '/transactions/notification', null, { order_id: o.orderId, transaction_status: 'expire' })).status, 200);
    midtransStatus = { transaction_status: 'expire' };
    await call('GET', `/transactions/${o.orderId}/sync`, cust1);
    assert.strictEqual(stockOf(beras), 5);
    const t = txStore[0]; assert.strictEqual(t.paymentStatus, 'expire'); assert.strictEqual(t.orderStatus, 'dibatalkan');
  });
  await ok('pembayaran lunas TIDAK mengembalikan stok', async () => {
    const o = (await order(cust1, [{ product: beras._id, quantity: 2 }])).json.data;
    midtransStatus = { transaction_status: 'settlement' };
    await call('GET', `/transactions/${o.orderId}/sync`, cust1);
    assert.strictEqual(stockOf(beras), 3);
  });
  await ok('admin membatalkan pesanan lunas -> stok kembali (sekali), tidak bisa diaktifkan lagi', async () => {
    const o = (await order(cust1, [{ product: beras._id, quantity: 2 }])).json.data;
    midtransStatus = { transaction_status: 'settlement' }; await call('GET', `/transactions/${o.orderId}/sync`, cust1);
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: 'dibatalkan' })).status, 200);
    assert.strictEqual(stockOf(beras), 5);
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: 'dibatalkan' })).status, 200);
    assert.strictEqual(stockOf(beras), 5);
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: 'diproses' })).status, 400);
  });
  await ok('admin membatalkan pesanan belum bayar -> pembayaran Midtrans ditutup + stok kembali', async () => {
    const o = (await order(cust1, [{ product: kopi._id, quantity: 2 }])).json.data; assert.strictEqual(stockOf(kopi), 1);
    assert.strictEqual((await call('PATCH', `/transactions/${o._id}/status`, admin, { orderStatus: 'dibatalkan' })).status, 200);
    assert.deepStrictEqual(cancelCalls, [o.orderId]); assert.strictEqual(stockOf(kopi), 3);
  });
  await ok('sapu pesanan kedaluwarsa: pending >25 jam & tak dikenal Midtrans -> expire + stok kembali', async () => {
    const o = (await order(cust1, [{ product: beras._id, quantity: 2 }])).json.data; assert.strictEqual(stockOf(beras), 3);
    txStore[0].createdAt = new Date(Date.now() - 26 * 3600 * 1000);
    const baru = (await order(cust2, [{ product: kopi._id, quantity: 1 }])).json.data; // masih baru: tidak boleh tersentuh
    midtransStatus = Object.assign(new Error('not found'), { httpStatusCode: '404' });
    assert.strictEqual(await expireStalePending(), 1);
    assert.strictEqual(stockOf(beras), 5); assert.strictEqual(txStore[0].paymentStatus, 'expire'); assert.strictEqual(txStore[0].orderStatus, 'dibatalkan');
    assert.strictEqual(stockOf(kopi), 2); assert.strictEqual(txStore[1].paymentStatus, 'pending');
  });
  await ok('sapu: pesanan lama yang ternyata sudah lunas di Midtrans -> jadi Lunas, stok tetap terpakai', async () => {
    await order(cust1, [{ product: beras._id, quantity: 2 }]);
    txStore[0].createdAt = new Date(Date.now() - 26 * 3600 * 1000);
    midtransStatus = { transaction_status: 'settlement' };
    assert.strictEqual(await expireStalePending(), 0);
    assert.strictEqual(txStore[0].paymentStatus, 'settlement'); assert.strictEqual(stockOf(beras), 3);
  });

  console.log('Stok: pengelolaan admin');
  await ok('ubah stok: hanya admin; validasi bilangan bulat >= 0; produk tak dikenal 404', async () => {
    assert.strictEqual((await call('PATCH', `/products/${beras._id}/stock`, cust1, { stock: 10 })).status, 403);
    assert.strictEqual((await call('PATCH', `/products/${beras._id}/stock`, null, { stock: 10 })).status, 401);
    for (const bad of [-1, 1.5, 'abc', null]) assert.strictEqual((await call('PATCH', `/products/${beras._id}/stock`, admin, { stock: bad })).status, 400, 'stok ' + bad);
    const ok200 = await call('PATCH', `/products/${beras._id}/stock`, admin, { stock: 40 });
    assert.strictEqual(ok200.status, 200); assert.strictEqual(stockOf(beras), 40);
    assert.strictEqual((await call('PATCH', `/products/${oid()}/stock`, admin, { stock: 1 })).status, 404);
  });
  await ok('produk yang stoknya diisi ulang admin bisa dibeli lagi', async () => {
    assert.strictEqual((await order(cust1, [{ product: habis._id, quantity: 1 }])).status, 409);
    await call('PATCH', `/products/${habis._id}/stock`, admin, { stock: 4 });
    assert.strictEqual((await order(cust1, [{ product: habis._id, quantity: 1 }])).status, 201); assert.strictEqual(stockOf(habis), 3);
  });

  console.log(`\n${pass} tes lulus, ${fail} gagal`);
  srv.close();
});
