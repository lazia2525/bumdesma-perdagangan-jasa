// Membuat / menaikkan akun admin.  Jalankan:  npm run seed:admin
// Wajib mengisi ADMIN_EMAIL dan ADMIN_PASSWORD di file .env
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();
const User = require('./models/User');

(async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const username = process.env.ADMIN_USERNAME || 'admin';

  if (!email || password.length < 8) {
    console.error('❌ Isi ADMIN_EMAIL dan ADMIN_PASSWORD (min. 8 karakter) di file .env dulu.');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/bumdesma_ecommerce');

    let user = await User.findOne({ email });
    if (user) {
      user.role = 'admin';
      user.isVerified = true;
      await user.save();
      console.log(`✅ Akun ${email} sudah ada -> dijadikan admin (password tidak diubah).`);
    } else {
      user = await User.create({
        name: 'Admin BUMDesma',
        full_name: 'Admin BUMDesma',
        username,
        email,
        password: await bcrypt.hash(password, 10),
        role: 'admin',
        isVerified: true
      });
      console.log(`✅ Admin dibuat. Login dengan username "${username}" atau email ${email}.`);
    }
    process.exit(0);
  } catch (err) {
    console.error('❌ Gagal membuat admin:', err.message);
    process.exit(1);
  }
})();
