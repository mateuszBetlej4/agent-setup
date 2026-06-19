---
description: Show the ordered sprint registry and task state
---

Run `node scripts/agent-kit.mjs sprint sync`, then `node scripts/agent-kit.mjs status`. Return its JSON unchanged in a `json` fence, followed by a short human view grouped by sprint and sprint order. Show current sprint, next planned sprint, source evidence, active/review/ready work, blockers, and whether ordering and dependencies agree. Flag lock/status mismatch, overlapping scope, skipped order, and idle specialist capacity.
