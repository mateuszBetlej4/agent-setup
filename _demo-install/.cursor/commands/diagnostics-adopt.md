---
description: With explicit user approval, convert selected diagnostics findings into the next maintenance sprint
---

Lead-only and user-gated:

1. Require an explicit user instruction naming `DIAG-NNN` and all or selected findings.
2. Review the report/proposal against current ProjectState and record any exclusions.
3. Run `node scripts/agent-kit.mjs diagnostics adopt --id DIAG-NNN --findings "<ids or all>" --title "<title>" --goal "<measurable goal>"`.
4. Create ordered canonical tasks from the selected proposal rows using `/task-new`.
5. Do not start the sprint ahead of earlier open sprints. Normal delegation, testing, review, lessons, and closure still apply.
