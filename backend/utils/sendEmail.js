const { Resend } = require('resend');

const sendEmail = async (to, subject, html) => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.error('RESEND_API_KEY belum dikonfigurasi di file .env');
    throw new Error('Missing RESEND_API_KEY');
  }

  const resend = new Resend(apiKey);

  try {
    const data = await resend.emails.send({
      from: 'BUMDesma Rusa Emas <onboarding@resend.dev>',
      to: [to],
      subject: subject,
      html: html,
    });

    console.log('Email berhasil terkirim via Resend ke:', to);
    return data;
  } catch (error) {
    console.error('Gagal mengirim email via Resend:', error);
    throw error;
  }
};

module.exports = sendEmail;