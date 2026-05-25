---
description: Delegate a ready task to its owner subagent (Flow B)
---

Lead session: delegate the task id the user provides (or ask which TASK).

1. Read `lead/tasks/TASK-XXX.md` — must be `ready`, unblocked.
2. Set status `in_progress`; add lock in `lead/AgentOwnership.md`; Log delegation.
3. Invoke: `Use the <owner> subagent to complete TASK-XXX` with forbidden paths from task file.
4. Confirm to user: owner, task id, files touched summary.

Do not implement code yourself.
