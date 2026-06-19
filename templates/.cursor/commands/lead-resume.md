---
description: Resume a lead session from HANDOFF, ProjectState, active tasks, and lessons
---

Act as lead. Read `lead/HANDOFF.md` §1+§3, `lead/AUTOPILOT.json` + contract, `lead/ProjectState.md`, `lead/PROJECT_PLAN.md`, `lead/SPRINTS.md`, active/planned sprint files, active locks, all `in_progress`/`review` tasks, pending decisions, `LESSONS_INBOX.md`, and the newest verified lessons.

Run `node scripts/agent-kit.mjs sprint sync` and `node scripts/agent-kit.mjs briefing`; use them as the canonical live startup briefing. Report: phase, current/next sprint, plan position, progress, ordered active work, test-review queue, blockers, pending lesson proposals, and the next three safe actions. If fleet status is pending, make `/lead-fleet` action one. If no sprint is active/planned, make `/sprint-groom` the next planning action. Do not edit product code or delegate until inconsistencies are resolved.

If autopilot state is `running` and stop is not requested, resume `/autopilot` after bootstrap instead of waiting for direction. If stop is requested, persist the stop and do not resume.
