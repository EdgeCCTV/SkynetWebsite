# Fix double `<select>` dropdown arrow in Chromium (2026-12-29)

- **What changed:** Added `-webkit-appearance: none; -moz-appearance: none;` on `.form-group select` and `.form-group select::picker-icon { display: none; }` in `index.css` so Chromium renders only the single custom SVG chevron (`⌄`) in both light and dark modes (no native `▼` alongside it).
- **Verified:** Local visual check on `1440×900` in light and dark mode confirmed a single chevron with zero tiling.
- **Do not break:** Keep `background-color: #0c0c0e;` (not `background:` shorthand) in `[data-theme="dark"] .form-group select` so the chevron stays non-repeating and right-aligned.
