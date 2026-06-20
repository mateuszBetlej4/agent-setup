---
description: Resume a lead session from HANDOFF, ProjectState, active tasks, and lessons
---

Act as lead. Read `lead/HANDOFF.md` §1+§3, `lead/PLANNING_STATE.json`, `lead/ideation/IDEATION_STATE.json` plus completed idea research, `lead/AUTOPILOT.json` + contract, `lead/diagnostics/DIAGNOSTICS_STATE.json` plus ready maintenance proposals, product/architecture/development planning docs, `lead/ProjectState.md`, `lead/PROJECT_PLAN.md`, `lead/SPRINTS.md`, active/planned sprint files, active locks, all `in_progress`/`review` tasks, pending decisions, `LESSONS_INBOX.md`, and the newest verified lessons.

Run `node scripts/agent-kit.mjs sprint sync` and `node scripts/agent-kit.mjs briefing`; use them as the canonical live startup briefing. Report: planning readiness, phase, current/next sprint, plan position, progress, ordered active work, test-review queue, blockers, pending lesson proposals, and the next three safe actions. After the planning gate is resolved, use `/lead-fleet` when fleet status is pending; if no sprint is active/planned, use `/sprint-groom`. Do not edit product code or delegate until inconsistencies are resolved.

If the initial planning gate is open, `/lead-plan` is the first action before fleet/sprint execution: ask to plan when missing/partial, or review/expand/update/continue when existing.

If autopilot state is `running` and stop is not requested, resume `/autopilot` after bootstrap instead of waiting for direction. If stop is requested, persist the stop and do not resume.
