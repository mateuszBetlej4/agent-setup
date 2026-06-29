---
description: Create or reuse an error fix task and delegate it immediately (interrupt-safe)
---

Lead session. Use anytime: mid-sprint, between sprints, or post-sprint.

1. Ensure fleet is `ready`; otherwise run `/lead-fleet` first.
2. Read `ERR-NNN` and define fix scope if the report is still thin.
3. Run:

`node scripts/agent-kit.mjs error delegate --id ERR-NNN --title "<short fix title>" --owner <agent-id> [--goal "..."] [--sprint SPRINT-XXX] [--position 1]`

If a fix task already exists, `--title` may be omitted; the tool reuses the linked `TASK-XXX`.

4. Invoke the owner with the delegation packet from the playbook: allowed files, forbidden paths, verification commands, and relevant lessons.
5. Confirm owner, task id, sprint placement, and required evidence.

This bypasses normal sprint grooming order for operational recovery. It does **not** bypass review, tests, or lesson triage.

Do not implement product code yourself.
