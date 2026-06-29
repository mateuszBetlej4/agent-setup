---
description: Create a canonical fix task from an error report without delegating yet
---

Lead-only.

1. Read `lead/errors/reports/ERR-NNN.md` and complete fix scope: suspected files, acceptance criteria, verification plan.
2. Choose owner from the fleet roster.
3. Run:

`node scripts/agent-kit.mjs error fix --id ERR-NNN --title "<short fix title>" --owner <agent-id> [--goal "..."] [--sprint SPRINT-XXX] [--position 1]`

Placement rules:

- **Active sprint exists:** task is inserted at order `1` by default (interrupt-safe mid-sprint).
- **No active sprint:** creates and activates a `hotfix` sprint sourced from the error report.
- **Explicit `--sprint`:** use that sprint instead.

4. Fill the generated `TASK-XXX` completely before delegation.
5. Delegate later with `/lead-delegate` or immediately with `/error-delegate`.

Normal review, testing, lessons, and closure still apply.
