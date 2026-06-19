---
description: Close an ordered sprint after all work, evidence, state, and learning are reconciled
---

Lead-only. Confirm every sprint task is `done` or explicitly `cancelled`, test queue entries are resolved, lesson proposals are handled, the sprint goal is verified, and the retrospective is completed. Update affected ProjectState systems and success measures, then run:

`node scripts/agent-kit.mjs sprint status --id SPRINT-XXX --status completed`

The command updates plan items, SPRINTS, and ProjectState. Then run `/sprint-groom` for the next sprint; do not carry hidden work forward.
