---
description: Migrate pre-sprint TASK files into the first ordered sprint during kit upgrades
---

Use only when upgrading a project whose existing TASK files predate sprint metadata.

1. Review old tasks and create the correct plan-sourced migration sprint with `/sprint-new`.
2. Run `node scripts/agent-kit.mjs task migrate --sprint SPRINT-XXX`.
3. The tool assigns legacy tasks to the sprint in global task-ID order, inserts sprint metadata, rebuilds sprint/ProjectState registries, and logs each migration.
4. Review ordering with `/lead-sprint`; use `/task-order` for justified changes.
5. Run policy validation before sprint activation.

Do not use this command to move already sprint-assigned tasks between sprints.
