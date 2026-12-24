# Task notes

One file per task, so branches never edit the same lines.

**Write:** `docs/notes/<YYYY-MM-DD>-<slug>.md`, using your `edge-task` slug. Keep it short: what changed, why, and what the next person must not break. Later work gets a new file. Edit another task's note only to correct something that is now wrong.

**If your work changes what is true today** (a flag turned on, a decision reversed, something waiting is now done), also change that line in `CONTEXT.md`. Leave the rest of that file alone.

**Read:** search for your topic. `docs/history/` holds the old log, up to 2026-12-24. Search it, do not read it through.

```bash
grep -ril "<topic>" docs/notes docs/history
```
