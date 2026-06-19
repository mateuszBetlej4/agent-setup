---
description: Show autopilot state, heartbeat, current work, and deterministic next action without changing it
---

Run `node scripts/agent-kit.mjs autopilot status`, sprint sync, and the policy checker. Return:

- state and stop flag;
- start time, heartbeat, and completed cycles;
- current sprint/task/action;
- last outcome or blocker;
- deterministic next action;
- policy/test-queue/lock health.

This command is read-only and must not start or stop autopilot.
