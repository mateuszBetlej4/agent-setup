---
description: Validate and create one intentional local commit for the current task scope
---

Read git status/diff and active tasks. Run `node scripts/agent-policy-check.mjs` plus the relevant targeted checks. Refuse unrelated, secret-like, generated, or task-uncovered files. Stage only the explicit task scope, show the exact staged file list, and create one conventional commit that references the task id. Never amend unless the user explicitly asks.
