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
        user: process.env.SMTP_USER_BOOKING || 'booking@mynexttrip.am',
        pass: process.env.SMTP_PASS_BOOKING,
      },
      group: {
        user: process.env.SMTP_USER_GROUP || 'grouptour@mynexttrip.am',
        pass: process.env.SMTP_PASS_GROUP,
      },
      visa: {
        user: process.env.SMTP_USER_VISA || 'visasupport@mynexttrip.am',
        pass: process.env.SMTP_PASS_VISA,
      },
    };

    const selected = accounts[category] || accounts.booking;
    const smtpUser = selected.user;
    const smtpPass = selected.pass;
    if (!smtpPass) {
      return res.status(500).json({ error: 'SMTP credentials not configured' });
    }
    const smtpHost = process.env.SMTP_HOST || 'server5.hayhost.am';
    const smtpPort = Number(process.env.SMTP_PORT || 465);

    const createTransporter = (port) =>
      nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        requireTLS: port === 587,
        connectionTimeout: 4000,
        greetingTimeout: 4000,
        socketTimeout: 5000,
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

    const mailOptions = {
      from: `"MyNextTrip Website" <${smtpUser}>`,
      to: smtpUser,
      replyTo,
      subject: subject || 'MyNextTrip — New Inquiry',
      text: textBody,
      html: htmlBody,
    };

    try {
      await createTransporter(smtpPort).sendMail(mailOptions);
    } catch (primaryErr) {
      const fallbackPort = smtpPort === 465 ? 587 : 465;
      console.warn(`SMTP port ${smtpPort} failed (${primaryErr.message}), retrying on ${fallbackPort}...`);
      await createTransporter(fallbackPort).sendMail(mailOptions);
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('send-inquiry error:', err);
    return res.status(500).json({ error: 'Failed to send inquiry email', detail: err.message });
  }
}
