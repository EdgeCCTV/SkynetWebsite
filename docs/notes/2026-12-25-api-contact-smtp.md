# Replace FormSubmit with First-Party `/api/contact/` SMTP Endpoint (2026-12-25)

Replaced `formsubmit.co` with a Vercel Serverless Function at `api/contact.js` using `nodemailer` over Gmail SMTP (matching `Website - Site Survey Edge`).

## Required Vercel Environment Variables (`skynet-website`)
- `SMTP_USER` — Gmail / Google Workspace username (Production + Preview)
- `SMTP_PASS` — 16-char Google App Password (Production + Preview)

## Optional Environment Variables
- `CONTACT_TO` — default `sales@skynetmonitoring.com`
- `SMTP_FROM` — default `"Skynet Monitoring Website" <SMTP_USER>`
- `SMTP_HOST` — default `smtp.gmail.com`
- `SMTP_PORT` — default `587`
- `SMTP_SECURE` — default `false` (`"true"` for port 465)
- `TURNSTILE_SECRET_KEY` — enables server-side Cloudflare Turnstile verification if set

## Security & Reliability
- Strict `POST`-only (`405`), same-origin `Origin`/`Referer` + `Sec-Fetch-Site` check (`403`), 16 KB body cap (`413`), honeypot silent drop (`200`), strict field validation + `source_page` allowlist (`400`), CRLF stripping & HTML escaping in email templates, bounded per-IP (`5/15m`) and per-email (`3/1h`) rate limits (`429`), and explicit `503`/`502` on missing SMTP config or send failure (never fakes `200`).
- Removed `https://formsubmit.co` from `connect-src`, `form-action`, and `dns-prefetch` in `vercel.json` / HTML.
- Note: `package.json` intentionally omits a `build`/`vercel-build` script because `scripts` is listed in `.vercelignore`.
