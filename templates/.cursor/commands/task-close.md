---
description: Review and close a task with evidence, cleanup, and learning capture
---

Lead-only. The task must be `review`. Read its diff, Log, acceptance evidence, linked test report, and learning report. Run the narrow verification needed to trust the evidence.

- If failed: return to `in_progress`, record exact reasons, preserve the lock, and create follow-up work if scope changed.
- If passed: run `node scripts/agent-kit.mjs task status --id TASK-XXX --status done --agent lead --note "review evidence"`, remove its lock, update ProjectState/system rows, and unblock the next ordered sprint tasks whose dependencies are satisfied.
- Handle every lesson proposal: verify and promote with enforcement, leave proposed with a named next check, or reject with reason.

Run `node scripts/agent-policy-check.mjs` before reporting completion.

Do not close the parent sprint here; `/sprint-close` verifies the sprint-level goal and retrospective after every ordered task is reconciled.
