import dns from 'dns';

const { resolveMx } = dns.promises;

function isValidPhone(raw) {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (!/^\+?[0-9]{7,15}$/.test(cleaned)) return false;
  const digits = cleaned.replace(/^\+/, '');
  if (/^(\d)\1+$/.test(digits)) return false;
  if ('0123456789012345'.includes(digits) || '9876543210987654'.includes(digits)) return false;
  return true;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { type, value, deep } = req.body || {};
  const val = String(value || '').trim();
  const apiKey = process.env.ABSTRACT_API_KEY;

  if (type === 'phone' || type === 'whatsapp') {
    if (!isValidPhone(val)) {
      return res.status(200).json({ valid: false });
    }
    if (deep && apiKey) {
      try {
        const cleaned = val.replace(/[\s\-().]/g, '');
        const r = await fetch(`https://phonevalidation.abstractapi.com/v1/?api_key=${encodeURIComponent(apiKey)}&phone=${encodeURIComponent(cleaned)}`);
        if (r.ok) {
          const data = await r.json();
          if (typeof data.valid === 'boolean') {
            return res.status(200).json({ valid: data.valid });
          }
        }
      } catch (e) {
        console.warn('AbstractAPI phone check failed:', e.message);
      }
    }
    return res.status(200).json({ valid: true });
  }

  if (type === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
      return res.status(200).json({ valid: false });
    }
    const domain = val.split('@')[1].toLowerCase();
    try {
      const mx = await resolveMx(domain);
      if (!Array.isArray(mx) || mx.length === 0) {
        return res.status(200).json({ valid: false });
      }
    } catch {
      return res.status(200).json({ valid: false });
    }

    if (deep && apiKey) {
      try {
        const r = await fetch(`https://emailvalidation.abstractapi.com/v1/?api_key=${encodeURIComponent(apiKey)}&email=${encodeURIComponent(val)}`);
        if (r.ok) {
          const data = await r.json();
          if (data.deliverability === 'UNDELIVERABLE') {
            return res.status(200).json({ valid: false });
          }
        }
      } catch (e) {
        console.warn('AbstractAPI email check failed:', e.message);
      }
    }
    return res.status(200).json({ valid: true });
  }

  return res.status(400).json({ valid: false, error: 'Unknown type' });
}
