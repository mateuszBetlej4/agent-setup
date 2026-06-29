---
description: Show open error reports, queue state, and linked fix tasks
---

Run `node scripts/agent-kit.mjs error status`.

Summarize open `ERR-NNN` rows from `lead/errors/ERROR_QUEUE.md`, their severity, linked fix tasks, and whether each is `reported`, `task_created`, `in_progress`, `resolved`, or `waived`.

Surface P0 items before routine sprint work.
