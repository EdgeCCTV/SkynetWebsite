# CODEMAP — Skynet Monitoring Website

Where files live in `/home/edgedev/Dev/Edge/Website - Skynet Monitoring`.

| Path | Purpose |
|------|---------|
| `AGENTS.md` | Build, DNS safety, analytics, and brand rules |
| `CONTEXT.md` | Current DNS, Search Console, and SEO state |
| `CLAUDE.md` | Thin pointer to the doc reading order |
| `index.html` | Homepage (edited directly) |
| `index.css` | Shared stylesheet for homepage and generated inner pages |
| `main.js` | Navigation, stats counter, `/api/contact/` fetch handler, GA4 events |
| `api/contact.js` | Vercel Serverless Function for assessment form delivery via Gmail SMTP (`nodemailer`) |
| `package.json` | Serverless runtime dependency (`nodemailer`) and `npm test` script (no `build` script) |
| `scripts/build-pages.mjs` | Generator for all 9 inner pages — edit here, never hand-edit generated HTML |
| `tests/contact.test.mjs` | Unit tests for `/api/contact/` validation, rate limiting, and SMTP handling |
| `tests/site-verify.test.mjs` | Static site verification: sitemap parity, CSP hash, FAQPage JSON-LD parity, and public-copy/claims guards |
| `.github/workflows/ci.yml` | GitHub Actions CI running `npm test` and generated-page drift check |
| `about/index.html` | Generated inner page (`/about/`) |
| `remote-video-monitoring/index.html` | Generated inner page (`/remote-video-monitoring/`) |
| `alarm-verification/index.html` | Generated inner page (`/alarm-verification/`) |
| `virtual-guard-tours/index.html` | Generated inner page (`/virtual-guard-tours/`) |
| `audio-intervention/index.html` | Generated inner page (`/audio-intervention/`) |
| `remote-access-control/index.html` | Generated inner page (`/remote-access-control/`) |
| `construction-site-monitoring/index.html` | Generated inner page (`/construction-site-monitoring/`) |
| `dealership-security-monitoring/index.html` | Generated inner page (`/dealership-security-monitoring/`) |
| `virtual-escorts/index.html` | Generated inner page (`/virtual-escorts/`) |
| `hero-bg.*` / `hero-bg-mobile.*` | Homepage hero background images (AVIF, WebP) |
| `og-image.jpg` | 1200×630 Open Graph / Twitter social preview image |
| `skynet-monitoring-brochure.pdf` | Compressed brochure PDF (~2.0 MB) |
| `vercel.json` | 308 redirects (`/index.html`, slashless paths, legacy brochure filename) |
| `robots.txt` | Crawler rules (`GPTBot` and `Google-Extended` disallowed) |
| `sitemap.xml` | 10-URL XML sitemap |
| `llms.txt` | AI crawler summary file |
| `docs/notes/` | One short note per task |
| `docs/history/CONTEXT-through-2026-12-24.md` | Verbatim pre-split `CONTEXT.md` history |
