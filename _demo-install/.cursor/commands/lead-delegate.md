---
description: Delegate a ready task to its owner subagent (Flow B)
---

Lead session: delegate the task id the user provides (or ask which TASK).

1. Confirm `fleet.status` is `ready`; otherwise run `/lead-fleet` first.
2. Read the task and parent sprint — sprint must be `active`; task must be `ready`, unblocked, with files and verification plan.
3. Check sprint order, dependencies, and overlapping locks. Do not delegate a later ordered task when an earlier dependency or integration gate remains open.
4. Run `node scripts/agent-kit.mjs task status --id TASK-XXX --status in_progress --agent lead --note "delegated to <owner>"`; add the lock.
5. Invoke the owner with task id, allowed files, forbidden paths, verified lessons, verification commands, and output contract.
6. Confirm owner, task id, files, and required evidence.

Do not implement code yourself.
