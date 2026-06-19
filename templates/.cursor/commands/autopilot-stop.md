---
description: Stop persistent lead autopilot at the next safe checkpoint
---

Run immediately:

`node scripts/agent-kit.mjs autopilot stop --reason "user requested stop"`

Do not begin another delegation, test, grooming step, commit, or sprint transition. Allow only the current atomic tool call to finish, reconcile its result, update ProjectState and HANDOFF, clear/explain locks, and report the exact stopped position and safest resume action.
