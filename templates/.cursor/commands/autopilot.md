---
description: Run the lead autonomously through ordered tasks and evidence-backed sprints until stopped or genuinely blocked
---

Enter persistent lead-autopilot mode for this project.

## Start / resume

1. Read `lead/AUTOPILOT.md`, `lead/LEAD_PLAYBOOK.md`, planning state/docs, config autopilot settings, ProjectState, PROJECT_PLAN, SPRINTS, current sprint/tasks, locks, test queue, lessons, decisions, and HANDOFF.
2. Run plan status. If the initial planning gate is open, run `/lead-plan` and resolve the user’s plan/review/expand/update/continue choice before starting autopilot.
3. Run `node scripts/agent-kit.mjs autopilot start --by user`, sprint sync, live briefing, and the policy checker.
4. If policy has errors, repair setup/tracking drift when safe; otherwise run `autopilot block --reason "..."` and yield.
5. Announce the current sprint/plan position and first selected action. Do not ask permission between routine authorized actions.

## Continuous control loop

Repeat until state is stopped or blocked:

1. Re-read `lead/AUTOPILOT.json` before starting another atomic action. If `stopRequested` is true or status is not `running`, update HANDOFF and stop immediately.
2. Run `node scripts/agent-kit.mjs autopilot next` and execute exactly the selected action:
   - `test_and_review_task`: delegate efficient verification, resolve test queue, review evidence, then `/task-close` if it passes. If config explicitly enables local autopilot commits, run `/git-commit` for that task after closure.
   - `continue_or_recover_task`: inspect task/subagent logs; continue the assigned agent or use `/lead-unblock`. Never duplicate an active worker.
   - `delegate_task`: run `/lead-delegate` for the selected task and wait for its result.
   - `prepare_task`: complete missing scope/acceptance/verification fields and mark ready only when executable.
   - `close_sprint`: verify sprint goal/retrospective and run `/sprint-close`.
   - `start_sprint`: verify readiness and run `/sprint-start`.
   - `groom_sprint_tasks`: derive ordered tasks from the sprint’s accepted evidence and create them with `/task-new`.
   - `groom_sprint_from_plan`: run `/sprint-groom` using the selected earliest unfinished plan item; create and populate the sprint.
   - `groom_sprint_from_research`: run the full post-plan research flow, choose the strongest in-purpose direction, create and populate the sprint. User confirmation is waived for ordinary reversible work within the established project purpose.
   - `resolve_blocker`: use `/lead-unblock`; if resolution needs forbidden authority or a material decision, block autopilot and yield.
   - `build_fleet`: run `/lead-fleet`, validate ownership, and continue.
   - `planning_gate`: stop execution and run `/lead-plan`; autopilot cannot bypass the initial planning choice.
   - `block`: persist the reason and yield.
3. After the action, run policy validation and `node scripts/agent-kit.mjs autopilot checkpoint --action "..." --outcome "..." --sprint SPRINT-XXX --task TASK-XXX` as applicable.
4. Update ProjectState/task/sprint/test/lesson records immediately. Archive/update HANDOFF after every sprint and before context/session exhaustion.
5. Continue directly to the next cycle. Give the user short progress checkpoints, but do not wait for replies.

## Safety

The authority in `lead/AUTOPILOT.md` is binding. Never push/deploy/publish, spend money, alter credentials, perform destructive data operations, or make fundamental product/legal/security changes. Local commits are disabled unless config explicitly allows them; even then, pushing remains forbidden.

If the user says “stop autopilot” in any wording, execute `/autopilot-stop` before any other action.
