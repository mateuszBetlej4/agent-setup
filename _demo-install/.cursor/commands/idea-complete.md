---
description: Complete approved ideation and hand the generated planning package to Lead
---

Before completion verify:

- the user explicitly approved the selected concept;
- the research record contains completed scored options, recommendation, user decision, and at least two direct web citations;
- all four canonical planning documents are substantive and project-specific;
- `PROJECT_PLAN.md` uses gap-free ordered `PLAN-NNN` outcomes;
- no sprint, task, fleet, or product code was created.

Then run `node scripts/agent-kit.mjs idea complete --id IDEA-NNN --selected "<approved concept>"`. Tell the user to open `@lead-session`; Lead must review/expand/update/continue the generated plan before execution.
