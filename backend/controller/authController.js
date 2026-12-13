const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const sendEmail = require('../utils/sendEmail');

// Harus sama dengan secret di authMiddleware (server.js menolak start jika kosong)
const JWT_SECRET = process.env.JWT_SECRET;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

// REGISTER
exports.register = async (req, res) => {
  const { username, email, password, full_name, name, phone, address } = req.body;
  const verificationToken = crypto.randomBytes(32).toString('hex');
  const verificationTokenExpires = Date.now() + 3600000;

  try {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Username atau Email sudah terdaftar' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const displayName = name || full_name || username;

    const newUser = new User({
      name: displayName,
      username,
      email,
      password: hashedPassword,
      full_name: displayName,
      phone,
      address,
      verificationToken,
      verificationTokenExpires,
      isVerified: false,
    });

    await newUser.save();

    const verificationLink = `${BACKEND_URL}/api/auth/verify-email?token=${verificationToken}`;
    const emailContent = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
        <h2 style="color: #064e3b;">Halo, ${displayName}!</h2>
        <p>Terima kasih telah mendaftar di portal <strong>BUMDesma Rusa Emas Rancakalong</strong>! 🌾</p>
        <p>Silakan verifikasi email Anda dengan mengklik tombol di bawah ini:</p>
        <p>
          <a href="${verificationLink}" style="display: inline-block; padding: 12px 24px; background-color: #059669; color: white; text-decoration: none; border-radius: 8px;">
            Verifikasi Akun Saya
          </a>
        </p>
        <p style="color: #6b7280; font-size: 12px;"><em>Tautan berlaku selama 1 jam.</em></p>
      </div>
    `;

    try {
      await sendEmail(email, 'Verifikasi Email - BUMDesma Rusa Emas', emailContent);
    } catch (emailErr) {
      console.warn('Gagal mengirim email verifikasi:', emailErr.message);
    }

    res.status(201).json({ message: 'Registrasi berhasil! Silakan cek email Anda untuk verifikasi.' });
  } catch (err) {
    console.error('Register Error:', err);
    res.status(500).json({ message: err.message || 'Server error saat proses registrasi' });
  }
};

// VERIFY EMAIL (Langsung Redirect ke Halaman Login Frontend)
exports.verifyEmail = async (req, res) => {
  const { token } = req.query;

  try {
    if (!token) {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_token`);
    }

    const user = await User.findOne({
      verificationToken: token,
      verificationTokenExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.redirect(`${FRONTEND_URL}/login?error=expired`);
    }

    user.isVerified = true;
    user.verificationToken = null;
    user.verificationTokenExpires = null;
    await user.save();

    return res.redirect(`${FRONTEND_URL}/login?verified=success`);
  } catch (err) {
    console.error('Email Verification Error:', err);
    return res.redirect(`${FRONTEND_URL}/login?error=server_error`);
  }
};

// LOGIN (Support Username atau Email)
exports.login = async (req, res) => {
  const { username, password } = req.body;

  try {
    const user = await User.findOne({
      $or: [{ username: username }, { email: username }]
    });

    if (!user) {
      return res.status(400).json({ message: 'Username/Email atau password salah' });
    }

    if (!user.isVerified) {
      return res.status(401).json({ message: 'Email belum diverifikasi. Silakan cek email Anda.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Username/Email atau password salah' });
    }

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });

    res.status(200).json({
      message: `Selamat datang kembali, ${user.username} 👋`,
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        full_name: user.full_name || user.name,
        role: user.role,
        phone: user.phone || '',
        address: user.address || '',
        joinedAt: user.createdAt,
      }
    });
  } catch (err) {
    console.error('Login Error:', err);
    res.status(500).json({ message: 'Server error saat login' });
  }
};

// FORGOT PASSWORD
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'Email tidak ditemukan' });

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpires = Date.now() + 3600000;

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = resetTokenExpires;
    await user.save();

    const resetLink = `${FRONTEND_URL}/reset-password?token=${resetToken}`;
    const emailContent = `
      <div style="font-family: Arial, sans-serif;">
        <h3>Halo ${user.full_name || user.name},</h3>
        <p>Klik tombol di bawah untuk mereset password akun BUMDesma Rusa Emas Anda:</p>
        <a href="${resetLink}" style="padding: 10px 20px; background-color: #059669; color: white; text-decoration: none; border-radius: 5px;">Reset Password</a>
      </div>
    `;

    await sendEmail(user.email, 'Reset Password - BUMDesma Rusa Emas', emailContent);
    res.status(200).json({ message: 'Email reset password telah dikirim!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error saat mengirim email reset password' });
  }
};

// RESET PASSWORD
exports.resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  try {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) return res.status(400).json({ message: 'Token tidak valid atau sudah kedaluwarsa' });

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.status(200).json({ message: 'Password berhasil diperbarui!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal mengatur ulang password' });
  }
};

// RESEND VERIFICATION EMAIL
exports.resendVerificationEmail = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Email sudah terverifikasi' });
    }

    const newToken = crypto.randomBytes(32).toString('hex');
    const newTokenExpires = Date.now() + 3600000;

    user.verificationToken = newToken;
    user.verificationTokenExpires = newTokenExpires;
    await user.save();

    const verificationLink = `${BACKEND_URL}/api/auth/verify-email?token=${newToken}`;
    const emailContent = `
      <div style="font-family: Arial, sans-serif;">
        <h3>Halo ${user.full_name || user.name},</h3>
        <p>Silakan klik tombol di bawah untuk verifikasi email di <strong>BUMDesma Rusa Emas</strong> 🌱</p>
        <a href="${verificationLink}" style="background-color:#059669;padding:10px 15px;color:white;text-decoration:none;border-radius:5px;">Verifikasi Email</a>
      </div>
    `;

    await sendEmail(user.email, 'Kirim Ulang Verifikasi - BUMDesma Rusa Emas', emailContent);
    res.status(200).json({ message: 'Email verifikasi berhasil dikirim ulang' });
  } catch (err) {
    console.error('Resend Verification Error:', err);
    res.status(500).json({ message: 'Server error saat mengirim ulang email' });
  }
};