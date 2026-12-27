# Plain-English Claims Cleanup & CI Verification (2026-12-27)

## What changed
- **`index.html`:** replaced `<30s` hero/stat cards with non-numeric `Live Audio` (`Two-Way Voice Deterrence`) and `Local SOC` (`Marietta, GA Operators`) so `main.js` `animateCounter()` does not animate digits; removed `peace of mind`, `instant alerts`, `every time`, `Comprehensive`, and `"We stop criminals before they act"`.
- **`scripts/build-pages.mjs` (regenerated all 9 inner `*/index.html` + `sitemap.xml` `lastmod=2026-12-27`):** removed `under-30-second`, `within seconds`, `inside seconds`, `in seconds`, `Instant Audio`, `seamless`/`seamlessly`, `effortlessly`, `Compliance`/`compliant`, and replaced `"license zone"` with `"vehicle at the gate"` on `/remote-access-control/`.
- **Verification & CI:** added `tests/site-verify.test.mjs` (sitemap parity, CSP hash & inline-code rules, GA4/NAP/license invariants, FAQPage JSON-LD parity, and `AGENTS.md`/public-copy guards), `.github/workflows/ci.yml`, and ignored `.github` in `.vercelignore`.
- **Docs:** updated `CONTEXT.md` (sister-site editorial links wording + CI note) and `CODEMAP.md`.

## Why
- Align `skynetmonitoring.com` with the Plain-English and no-overclaim standards completed on `Edge Website` and `SecurityCamerasAtlanta`, remove the `"license zone"` wording on `/remote-access-control/`, and prevent future regressions via automated CI.

## Do not break
- Never hand-edit generated inner `*/index.html` files — edit `scripts/build-pages.mjs` and rerun `node scripts/build-pages.mjs`.
- Keep `.stat-figure` labels without digits when they are not numeric counters.
- Do not add `"build"`/`"vercel-build"` to `package.json` while `scripts/` is in `.vercelignore`.
