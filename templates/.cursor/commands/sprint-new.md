---
description: Create the next sequential sprint from validated plan or grooming research evidence
---

Lead-only. Require title, measurable goal, type, source, and source reference. Run one of:

`node scripts/agent-kit.mjs sprint new --title "..." --goal "..." --type delivery --source plan --source-ref PLAN-001`

`node scripts/agent-kit.mjs sprint new --title "..." --goal "..." --type improvement --source research --source-ref lead/research/sprint-grooming/YYYY-MM-DD-topic.md`

The tool assigns the next gap-free `SPRINT-NNN`, updates the plan item when applicable, rebuilds SPRINTS, and updates ProjectState. Fill grooming evidence, scope, acceptance criteria, and rejected alternatives before task creation.
