---
description: Activate the next ordered sprint after grooming and readiness checks
---

Lead-only. Confirm the sprint has a measurable goal, valid source evidence, ordered tasks, owners, dependencies, verification plans, and no earlier unfinished sprint. Then run:

`node scripts/agent-kit.mjs sprint status --id SPRINT-XXX --status active`

Only one sprint may be active. Run policy validation before delegating its first task.
