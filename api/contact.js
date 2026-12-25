/**
 * Vercel Serverless Function — Skynet Monitoring contact / assessment form handler.
 *
 * Replaces formsubmit.co with first-party Gmail SMTP delivery (nodemailer),
 * matching the pattern in Website - Site Survey Edge.
 *
 * Required Vercel env vars:
 *   SMTP_USER             — Gmail / Google Workspace username
 *   SMTP_PASS             — Gmail App Password (16-char, no spaces)
 *
 * Optional Vercel env vars:
 *   CONTACT_TO            — Recipient email(s), default: sales@skynetmonitoring.com
 *   SMTP_FROM             — From header, default: "Skynet Monitoring Website" <SMTP_USER>
 *   SMTP_HOST             — SMTP host, default: smtp.gmail.com
 *   SMTP_PORT             — SMTP port, default: 587
 *   SMTP_SECURE           — "true" for TLS on connect (e.g. port 465), default: false
 *   TURNSTILE_SECRET_KEY  — If set, verifies Cloudflare Turnstile cf-turnstile-response token
 */

import nodemailer from 'nodemailer';

const MAX_BODY_BYTES = 16 * 1024;
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 5;
const EMAIL_WINDOW_MS = 60 * 60 * 1000;
const EMAIL_LIMIT = 3;
const MAX_RATE_KEYS = 1000;

const ALLOWED_SOURCE_PAGES = new Map([
  ['/', 'Home'],
  ['/about/', 'About'],
  ['/remote-video-monitoring/', 'Remote Video Monitoring'],
  ['/alarm-verification/', 'AI Alarm Verification'],
  ['/virtual-guard-tours/', 'Virtual Guard Tours'],
  ['/audio-intervention/', 'Live Audio Intervention'],
  ['/virtual-escorts/', 'Employee Security Escorts'],
  ['/remote-access-control/', 'Remote Access Control'],
  ['/construction-site-monitoring/', 'Construction Site Monitoring'],
  ['/dealership-security-monitoring/', 'Auto Dealership Monitoring'],
]);

const PROPERTY_TYPE_LABELS = new Map([
  ['', 'Not specified'],
  ['commercial', 'Commercial Property'],
  ['construction', 'Construction Site'],
  ['residential', 'Residential / HOA'],
  ['auto-dealership', 'Auto Dealership'],
  ['warehouse', 'Warehouse / Logistics'],
  ['government', 'Government / Municipal'],
  ['retail', 'Retail'],
  ['other', 'Other'],
]);

const rateBuckets = new Map();

export function resetRateLimitsForTest() {
  rateBuckets.clear();
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(str, maxLen = 120) {
  return String(str || '')
    .replace(/[\r\n\x00-\x1f\x7f]+/g, ' ')
    .replace(/"/g, '')
    .trim()
    .slice(0, maxLen);
}

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (typeof xf === 'string' && xf.trim()) {
    return xf.split(',')[0].trim().slice(0, 64);
  }
  return String(req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function wantsJson(req) {
  const accept = String(req.headers.accept || '').toLowerCase();
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  return accept.includes('application/json') || contentType.includes('application/json');
}

export function checkOrigin(req) {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const host = String(req.headers.host || '').trim().toLowerCase();
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return Boolean(host) && originHost === host;
    } catch {
      return false;
    }
  }

  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return Boolean(host) && refererHost === host;
    } catch {
      return false;
    }
  }

  // Allow direct non-browser requests that carry neither Origin nor Referer
  // (server-side checks / curl smoke tests) unless sec-fetch-site was cross-site.
  return true;
}

export function checkRateLimit(key, limit, windowMs, now = Date.now()) {
  const safeKey = String(key || '').slice(0, 200);
  const cutoff = now - windowMs;

  if (rateBuckets.size > MAX_RATE_KEYS) {
    for (const [k, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        rateBuckets.delete(k);
      } else {
        rateBuckets.set(k, fresh);
      }
    }
    if (rateBuckets.size > MAX_RATE_KEYS) {
      const firstKey = rateBuckets.keys().next().value;
      if (firstKey !== undefined) rateBuckets.delete(firstKey);
    }
  }

  const existing = (rateBuckets.get(safeKey) || []).filter((t) => t > cutoff);
  if (existing.length >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing[0] + windowMs - now) / 1000));
    rateBuckets.set(safeKey, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  rateBuckets.set(safeKey, existing);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function validateAndNormalize(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  const honeypot = String(input._honey || input.website || '').trim();
  if (honeypot.length > 0) {
    return { honeypot: true, data: null, error: null };
  }

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 120) {
    return { honeypot: false, data: null, error: 'Please enter your full name (2–120 characters).' };
  }

  const rawEmail = typeof input.email === 'string' ? input.email.trim() : '';
  if (/[\r\n]/.test(rawEmail)) {
    return { honeypot: false, data: null, error: 'Please enter a valid email address.' };
  }
  const email = rawEmail.toLowerCase();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { honeypot: false, data: null, error: 'Please enter a valid email address.' };
  }

  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  if (phone.length < 7 || phone.length > 40 || !/^\D*(?:\d\D*){7,}$/.test(phone)) {
    return { honeypot: false, data: null, error: 'Please enter a valid phone number.' };
  }

  const company = typeof input.company === 'string' ? input.company.trim().slice(0, 160) : '';
  const rawPropType = typeof input.property_type === 'string' ? input.property_type.trim() : '';
  const propertyType = PROPERTY_TYPE_LABELS.has(rawPropType) ? rawPropType : '';
  const propertyTypeLabel = PROPERTY_TYPE_LABELS.get(propertyType);

  const message = typeof input.message === 'string' ? input.message.trim().slice(0, 4000) : '';

  const rawSource = typeof input.source_page === 'string' ? input.source_page.trim() : '/';
  const sourcePage = ALLOWED_SOURCE_PAGES.has(rawSource) ? rawSource : '/';
  const pageLabel = ALLOWED_SOURCE_PAGES.get(sourcePage);

  return {
    honeypot: false,
    error: null,
    data: {
      name,
      email,
      phone,
      company,
      propertyType,
      propertyTypeLabel,
      message,
      sourcePage,
      pageLabel,
      turnstileToken: typeof input['cf-turnstile-response'] === 'string'
        ? input['cf-turnstile-response'].trim()
        : '',
    },
  };
}

export function buildEmailContent(data, meta = {}) {
  const safeHeaderName = sanitizeHeaderValue(data.name, 80);
  const safeHeaderEmail = sanitizeHeaderValue(data.email, 254);
  const subject = `New Security Assessment Request (${data.pageLabel}) — ${safeHeaderName}`;
  const submittedAt = meta.submittedAt || new Date().toISOString();

  const textLines = [
    'New Security Assessment Request — Skynet Monitoring Website',
    '===========================================================',
    `Name:          ${data.name}`,
    `Company:       ${data.company || 'Not provided'}`,
    `Email:         ${data.email}`,
    `Phone:         ${data.phone}`,
    `Property Type: ${data.propertyTypeLabel}`,
    `Source Page:   ${data.sourcePage}`,
    `Submitted At:  ${submittedAt}`,
    '',
    'Message:',
    data.message || 'No additional message provided.',
  ];

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px;background:#f8f8fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#18181b;padding:20px 24px;border-bottom:3px solid #f97316;">
        <h1 style="margin:0;font-size:18px;font-weight:800;color:#ffffff;letter-spacing:-0.2px;">SKYNET <span style="color:#fb923c;">MONITORING</span></h1>
        <p style="margin:4px 0 0;font-size:13px;color:#a1a1aa;">New Security Assessment Request</p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:8px 0;color:#52525b;width:130px;vertical-align:top;"><strong>Name</strong></td><td style="padding:8px 0;color:#18181b;">${escapeHtml(data.name)}</td></tr>
          <tr><td style="padding:8px 0;color:#52525b;vertical-align:top;"><strong>Company</strong></td><td style="padding:8px 0;color:#18181b;">${escapeHtml(data.company || 'Not provided')}</td></tr>
          <tr><td style="padding:8px 0;color:#52525b;vertical-align:top;"><strong>Email</strong></td><td style="padding:8px 0;"><a href="mailto:${escapeHtml(data.email)}" style="color:#c2410c;">${escapeHtml(data.email)}</a></td></tr>
          <tr><td style="padding:8px 0;color:#52525b;vertical-align:top;"><strong>Phone</strong></td><td style="padding:8px 0;"><a href="tel:${escapeHtml(data.phone.replace(/[^\d+]/g, ''))}" style="color:#c2410c;">${escapeHtml(data.phone)}</a></td></tr>
          <tr><td style="padding:8px 0;color:#52525b;vertical-align:top;"><strong>Property Type</strong></td><td style="padding:8px 0;color:#18181b;">${escapeHtml(data.propertyTypeLabel)}</td></tr>
          <tr><td style="padding:8px 0;color:#52525b;vertical-align:top;"><strong>Source Page</strong></td><td style="padding:8px 0;color:#18181b;">${escapeHtml(data.sourcePage)}</td></tr>
        </table>
        <div style="margin-top:20px;padding:16px;background:#f8f8fa;border:1px solid #e4e4e7;border-radius:8px;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#52525b;">Message</p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#18181b;white-space:pre-wrap;">${escapeHtml(data.message || 'No additional message provided.')}</p>
        </div>
        <p style="margin:18px 0 0;font-size:12px;color:#71717a;">Submitted ${escapeHtml(submittedAt)} via skynetmonitoring.com</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    replyTo: `"${safeHeaderName}" <${safeHeaderEmail}>`,
    text: textLines.join('\n'),
    html,
  };
}

function parseBody(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  const body = req.body;

  if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
    const approxSize = Buffer.byteLength(JSON.stringify(body), 'utf8');
    if (approxSize > MAX_BODY_BYTES) return { tooLarge: true, data: null };
    return { tooLarge: false, data: body };
  }

  if (typeof body === 'string' || Buffer.isBuffer(body)) {
    const text = Buffer.isBuffer(body) ? body.toString('utf8') : body;
    if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) return { tooLarge: true, data: null };
    if (!text.trim()) return { tooLarge: false, data: {} };
    if (contentType.includes('application/x-www-form-urlencoded')) {
      return { tooLarge: false, data: Object.fromEntries(new URLSearchParams(text)) };
    }
    try {
      return { tooLarge: false, data: JSON.parse(text) };
    } catch {
      return { tooLarge: false, data: null };
    }
  }

  return { tooLarge: false, data: {} };
}

async function verifyTurnstile(secret, token, ip, fetchImpl = fetch) {
  if (!token) return false;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({ secret, response: token });
    if (ip && ip !== 'unknown') params.set('remoteip', ip);
    const resp = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      signal: controller.signal,
    });
    if (!resp.ok) return false;
    const json = await resp.json().catch(() => null);
    return Boolean(json && json.success === true);
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

function sendRedirect(res, location) {
  res.setHeader('Location', location);
  return res.status(303).end();
}

export function createHandler(deps = {}) {
  const createTransport = deps.createTransport || nodemailer.createTransport;
  const envSource = () => deps.env || process.env;
  const fetchImpl = deps.fetch || fetch;
  const nowFn = deps.now || (() => Date.now());

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    if (!checkOrigin(req)) {
      return res.status(403).json({ ok: false, error: 'Forbidden' });
    }

    const parsed = parseBody(req);
    if (parsed.tooLarge) {
      return res.status(413).json({ ok: false, error: 'Request payload is too large.' });
    }
    if (parsed.data === null) {
      return res.status(400).json({ ok: false, error: 'Invalid request body.' });
    }

    const isJson = wantsJson(req);
    const result = validateAndNormalize(parsed.data);

    if (result.honeypot) {
      if (isJson) return res.status(200).json({ ok: true });
      return sendRedirect(res, '/?submitted=1#contact');
    }

    if (result.error) {
      if (isJson) return res.status(400).json({ ok: false, error: result.error });
      return res.status(400).send(result.error);
    }

    const data = result.data;
    const ip = clientIp(req);
    const now = nowFn();

    const ipCheck = checkRateLimit(`ip:${ip}`, IP_LIMIT, IP_WINDOW_MS, now);
    if (!ipCheck.allowed) {
      res.setHeader('Retry-After', String(ipCheck.retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        error: 'Too many requests. Please wait a few minutes or call (678) 310-7570.',
      });
    }

    const emailCheck = checkRateLimit(`email:${data.email}`, EMAIL_LIMIT, EMAIL_WINDOW_MS, now);
    if (!emailCheck.allowed) {
      res.setHeader('Retry-After', String(emailCheck.retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        error: 'Too many requests for this email. Please wait or call (678) 310-7570.',
      });
    }

    const env = envSource();
    if (env.TURNSTILE_SECRET_KEY) {
      const ok = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, data.turnstileToken, ip, fetchImpl);
      if (!ok) {
        return res.status(400).json({
          ok: false,
          error: 'Verification failed. Please try again or call (678) 310-7570.',
        });
      }
    }

    const smtpUser = env.SMTP_USER;
    const smtpPass = env.SMTP_PASS;
    if (!smtpUser || !smtpPass) {
      console.error('[api/contact] SMTP_USER / SMTP_PASS not configured');
      return res.status(503).json({
        ok: false,
        error: 'Email service is temporarily unavailable.',
      });
    }

    const smtpHost = env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = Number(env.SMTP_PORT || 587);
    const smtpSecure = String(env.SMTP_SECURE || '').toLowerCase() === 'true';
    const contactTo = env.CONTACT_TO || 'sales@skynetmonitoring.com';
    const smtpFrom = env.SMTP_FROM || `"Skynet Monitoring Website" <${smtpUser}>`;

    const emailContent = buildEmailContent(data, {
      submittedAt: new Date(now).toISOString(),
    });

    try {
      const transporter = createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
      });

      await transporter.sendMail({
        from: smtpFrom,
        to: contactTo,
        replyTo: emailContent.replyTo,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
      });

      if (isJson) {
        return res.status(200).json({ ok: true });
      }
      return sendRedirect(res, `${data.sourcePage}?submitted=1#contact`);
    } catch (err) {
      console.error('[api/contact] SMTP send failed:', err?.code || err?.message || 'unknown error');
      return res.status(502).json({
        ok: false,
        error: 'Unable to send your request right now.',
      });
    }
  };
}

export default createHandler();
