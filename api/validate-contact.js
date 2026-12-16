import dns from 'dns';

const { resolveMx } = dns.promises;

function isValidPhone(raw) {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (!/^\+?[0-9]{7,15}$/.test(cleaned)) return false;
  const digits = cleaned.replace(/^\+/, '');
  // Reject all identical digits (e.g. 0000000, 11111111)
  if (/^(\d)\1+$/.test(digits)) return false;
  // Reject trivial sequential patterns
  if ('0123456789012345'.includes(digits) || '9876543210987654'.includes(digits)) return false;
  return true;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { type, value } = req.body || {};
  const val = String(value || '').trim();

  if (type === 'phone' || type === 'whatsapp') {
    const valid = isValidPhone(val);
    return res.status(200).json({ valid });
  }

  if (type === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
      return res.status(200).json({ valid: false });
    }
    const domain = val.split('@')[1].toLowerCase();
    try {
      const mx = await resolveMx(domain);
      return res.status(200).json({ valid: Array.isArray(mx) && mx.length > 0 });
    } catch {
      return res.status(200).json({ valid: false });
    }
  }

  return res.status(400).json({ valid: false, error: 'Unknown type' });
}
