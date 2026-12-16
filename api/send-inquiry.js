import nodemailer from 'nodemailer';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { subject, fields, category } = req.body || {};
    if (!fields || typeof fields !== 'object') {
      return res.status(400).json({ error: 'Missing inquiry fields' });
    }

    const accounts = {
      booking: {
        user: process.env.SMTP_USER_BOOKING || process.env.SMTP_USER || 'booking@mynexttrip.am',
        pass: process.env.SMTP_PASS_BOOKING || process.env.SMTP_PASS || '#Booking2026!?',
      },
      group: {
        user: process.env.SMTP_USER_GROUP || 'grouptour@mynexttrip.am',
        pass: process.env.SMTP_PASS_GROUP || '#Grouptour2026!?',
      },
      visa: {
        user: process.env.SMTP_USER_VISA || 'visasupport@mynexttrip.am',
        pass: process.env.SMTP_PASS_VISA || '#Visasupport2026!?',
      },
    };

    const selected = accounts[category] || accounts.booking;
    const smtpUser = selected.user;
    const smtpPass = selected.pass;
    const smtpHost = process.env.SMTP_HOST || 'server5.hayhost.am';
    const smtpPort = Number(process.env.SMTP_PORT || 465);

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const entries = Object.entries(fields).filter(
      ([, v]) => v !== undefined && v !== null && String(v).trim() !== ''
    );

    const textBody = entries
      .map(([k, v]) => `${k}: ${String(v).trim()}`)
      .join('\n');

    const rowsHtml = entries
      .map(
        ([k, v]) =>
          `<tr>
            <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600;background:#f8fafc;color:#1e293b;">${escapeHtml(k)}</td>
            <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#334155;">${escapeHtml(String(v).trim())}</td>
          </tr>`
      )
      .join('');

    const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;">
        <h2 style="color:#0f172a;margin-bottom:16px;">${escapeHtml(subject || 'MyNextTrip — New Inquiry')}</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${rowsHtml}
        </table>
      </div>
    `;

    const replyTo = fields['Email'] && String(fields['Email']).includes('@')
      ? String(fields['Email']).trim()
      : undefined;

    await transporter.sendMail({
      from: `"MyNextTrip Website" <${smtpUser}>`,
      to: smtpUser,
      replyTo,
      subject: subject || 'MyNextTrip — New Inquiry',
      text: textBody,
      html: htmlBody,
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('send-inquiry error:', err);
    return res.status(500).json({ error: 'Failed to send inquiry email' });
  }
}
