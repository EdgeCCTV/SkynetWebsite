# 2026-12-28 — UI design audit fixes

Track 1 fixes from the UI design audit for `skynetmonitoring.com`.

## Summary of Changes

- **Mobile header & drawer (`index.css`, `main.js`):**
  - Raised mobile nav breakpoint from `768px` to `960px` to prevent clipping on tablets and 125–150% DPI viewports.
  - Added `flex-shrink: 0` on `.logo-icon`, `.theme-toggle`, and `.menu-toggle`, `gap: 8px` on `.header .container` at `<=960px`, and compact logo scaling at `<=480px`.
  - Replaced `translateX(100%)` closed drawer transform with non-layout-expanding `opacity: 0; visibility: hidden; pointer-events: none; transform: translateY(-8px)`, opaque `var(--bg-body)` surface, `100dvh` with `overflow-y: auto`, `overscroll-behavior: contain`, `justify-content: safe center`, safe-area padding, and `visibility 0s` on `.open`.
  - Added `.skip-link` to `setPageInert(isInert)` and `overflow-x: clip` on `html`/`body` and `.contact`.
  - Wrapped `.footer-bottom-links` cleanly at `375px`.
- **Form live region & non-color status (`index.css`):**
  - Kept `#formStatus` always mounted (`display: block`) and collapsed via `:empty`.
  - Added left accent borders, subtle tint backgrounds, and CSS `::before` prefixes (`"Confirmed: "` / `"Error: "`).
- **WCAG AA contrast (`index.css`):**
  - Darkened light-mode `.text-gradient` to `--orange-700 -> --orange-800` while keeping `--orange-400 -> --orange-500` scoped to `.hero .text-gradient` and `[data-theme="dark"] .text-gradient`.
  - Raised light input borders to `--gray-500`, select chevron stroke to `#52525b` with `padding-right: 40px` and explicit `background-size: 16px`, dark input borders to `rgba(255, 255, 255, 0.38)`, and dark `.page-hero-phone` border to `rgba(255, 255, 255, 0.32)`.
  - Fixed dark-mode `<select>` chevron tiling by replacing shorthand `background: #0c0c0e` with `background-color: #0c0c0e` on `[data-theme="dark"] .form-group input, textarea, select`, keeping `background-repeat: no-repeat`, `background-position: right 12px center`, and `background-size: 16px` intact.
  - Tightened dark hero scrim (`0.72 -> 0.84 -> 1`) and gave `.hero-badge` a `rgba(12, 12, 16, 0.72)` backdrop.
- **Form validation parity & submit states (`index.html`, `scripts/build-pages.mjs`, `main.js`, `index.css`):**
  - Enabled `contactForm.noValidate = true` in JS and added `minlength`/`maxlength`/`inputmode`/`aria-describedby` + `.field-error` elements on both homepage and generated inner pages.
  - Aligned client validation rules with `api/contact.js`, focused first invalid field, and surfaced `data.error` for HTTP `400`, `413`, and `429`.
  - Added `.btn:disabled`, guarded `.btn-primary:hover:not(:disabled)`, hid `.btn:disabled svg`, and toggled `aria-busy="true"` during submit.
- **Touch targets, motion, silent pre-select & polish (`index.css`, `main.js`, `scripts/build-pages.mjs`, `index.html`):**
  - Enforced `min-height: 44px` on mobile nav links, `.card-link`, `.contact-item a`, `.footer-col a`, `.footer-bottom-links a`, `.page-links a`, and `.breadcrumb a`.
  - Removed the `1500ms` stat counter animation, `800ms` `.hero-badge` entrance, and `setTimeout` reveal stagger; moved transitions into `@media (prefers-reduced-motion: no-preference)`.
  - Removed silent `defaultProperty: "commercial"` on general/service/about pages (kept on `construction-site-monitoring` and `dealership-security-monitoring`).
  - Standardized `#themeToggle` `aria-label="Dark theme"` with `aria-pressed`.
  - Added `min-height: 100dvh` on `.hero`, scoped `.industry-card` hover lift to `:has(.card-link)`, added `tabular-nums` to `.step-number`/`.nav-phone`/`.page-hero-phone`, upgraded inner breadcrumbs to `<nav aria-label="Breadcrumb"><ol>`, overridden `--focus-ring: var(--orange-400)` inside `.hero, .footer`, and stacked `.page-hero-actions` at `<=480px`.

## Verification

- Regenerated all 9 inner pages with `node scripts/build-pages.mjs`.
- Ran `node --test tests/site-verify.test.mjs`, `node --check main.js && node --check scripts/build-pages.mjs`, and idempotency drift check.
