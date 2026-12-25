# Red Team Assessment & Hardening (2026-12-25)

Remediated red-team findings on `fix/skynet-lead-and-cwv` (PR #2):

- **Production exposure (`.vercelignore`):** Added `scripts` so `scripts/build-pages.mjs` is no longer served publicly on `skynetmonitoring.com`.
- **CSP & security headers (`vercel.json`, `index.html`, `scripts/build-pages.mjs`, `main.js`):**
  - Added strict `Content-Security-Policy` (hash-based for the single inline dark-mode FOUC script, no `'strict-dynamic'` so parser-inserted scripts keep working, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`) and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
  - Added `/:path*.pdf` override (`Content-Security-Policy: frame-ancestors 'none'`) so Chromium's PDF viewer can render `/skynet-monitoring-brochure.pdf`.
  - Removed inline `style="display:none"` (replaced with `.hp-field`), inline `onload="this.media='all'"` (promoted in `main.js`), inline GA4 config block (initialized in `main.js`), and `submitBtn.innerHTML` DOM sink (replaced with `.btn-label` `textContent`).
  - **Invariant:** `scripts/build-pages.mjs` now verifies the SHA-256 hash of `THEME_INIT_SCRIPT` matches `vercel.json` and rejects extra inline scripts, `style=`, or `on*=` attributes across all 10 HTML pages.
- **Lead capture (`main.js`, `index.html`, `scripts/build-pages.mjs`):**
  - Required explicit `data.success === true || data.success === 'true'` on FormSubmit responses (prevents non-JSON HTTP 200 responses from triggering fake success or fake GA4 `generate_lead`).
  - Added 12s `AbortController` timeout, re-entrancy guard, stale-status reset, `aria-invalid` + focus management on validation failure, safe `mailto:` truncation (1,000 chars), and `tabindex="-1" aria-hidden="true" autocomplete="off"` on `_honey`.
- **Accessibility, contrast & progressive enhancement (`index.css`, `main.js`, `index.html`, `scripts/build-pages.mjs`):**
  - Gated `.reveal { opacity: 0 }` behind `html.js-reveal` so content stays visible if JS or `IntersectionObserver` is unavailable.
  - Upgraded WCAG AA contrast tokens (`--orange-700`/`--orange-800` buttons & light accents, status colors, dark `--text-muted`, footer legal text), restored visible `:focus-visible` outlines and `1rem` form inputs, and underlined inline prose links.
  - Hardened mobile drawer (`inert` on `<main>`/`<footer>`, `transform` slide, breakpoint resize reset, `>=44x44px` targets), added `aria-hidden="true" focusable="false"` on decorative SVGs, fixed heading hierarchy skips, fixed `[id]` `scroll-margin-top`, and implemented native CSS scrollspy (`scroll-target-group: auto` + `:is(:target-current, .active)`) with `IntersectionObserver` fallback.
- **CWV & SEO hygiene:** Replaced all 14 `transition: all` rules, trimmed unused Google Font weights, fixed hero `<picture>` dimensions (`1024x1024` / `800x800`), removed self-links on `/about/` and `/remote-video-monitoring/`, added `escapeAttr`, and updated `sitemap.xml` `lastmod` to `2026-12-25`.
