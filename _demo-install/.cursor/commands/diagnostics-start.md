---
description: Start or resume the next persistent whole-project diagnostics run
---

1. Read `.cursor/agents/diagnostics.md` and run `node scripts/agent-kit.mjs diagnostics status`.
2. If a run is active, resume its existing report. Otherwise run `node scripts/agent-kit.mjs diagnostics start`.
3. Read all canonical project/delivery state and the previous report. Compare baselines and inspect changed/new areas first, then stale critical boundaries.
4. Fill the report coverage ledger, findings, limitations, and maintenance proposal. Do not implement fixes.
