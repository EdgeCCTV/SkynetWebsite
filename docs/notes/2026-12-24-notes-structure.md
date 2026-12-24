# docs: add AGENTS, CODEMAP, CLAUDE, and docs/notes structure

Archived the pre-split `CONTEXT.md` verbatim to `docs/history/CONTEXT-through-2026-12-24.md`, slimmed `CONTEXT.md` to current state only (including the 2026-12-08 Cloudflare pending zone details observed in the local checkout), and added `AGENTS.md`, `CLAUDE.md`, `CODEMAP.md`, and `docs/notes/`.

**Do not break:**
- Never hand-edit generated inner `*/index.html` files — edit `scripts/build-pages.mjs` and rerun `node scripts/build-pages.mjs`.
- Never point nameservers to Vercel; Google Workspace MX and verification records live on `skynetmonitoring.com`.
- Keep `docs/history/CONTEXT-through-2026-12-24.md` verbatim as an archive.
