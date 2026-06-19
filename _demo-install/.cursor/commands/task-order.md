---
description: Reorder a task deterministically within its sprint
---

Lead-only. Check dependencies before moving the task, then run:

`node scripts/agent-kit.mjs task order --id TASK-XXX --position N`

The tool shifts all affected sprint positions and rebuilds the sprint task table. Update dependency fields if needed and run policy validation. Never edit sprint-order numbers manually.
