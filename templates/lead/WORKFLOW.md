# Lead & Developer Workflow

Version 1.0 — documentation-first multi-agent development for **{{PROJECT_NAME}}**.

**Lead agents:** [LEAD_PLAYBOOK.md](./LEAD_PLAYBOOK.md) (mandatory every session).

---

## Principles

1. **No silent decisions** — log scope/architecture changes.
2. **One task, one owner** — one subagent per TASK at a time.
3. **One ordered sprint** — no task exists outside a sprint; only one sprint is active.
4. **Lead does not ship product code** — discovers boundaries, builds the fleet, plans, reviews, tracks.
5. **Developers do not change design docs** without lead-approved task or ADR.
6. **Evidence before closure** — test report or explicit justified waiver.
7. **Learn once** — failures become proposed lessons; lead verifies and enforces prevention.
8. **Diagnose independently** — periodic reviews track coverage and changes; only the user can authorize maintenance adoption.
9. **Ideate before planning when needed** — the optional ideator researches and drafts; Lead reviews and executes.
10. **Recover from errors immediately** — report, triage, create a fix task, and delegate without waiting for sprint closure.

---

## Session start

| Step | Action |
|------|--------|
| 1 | Read `lead/ProjectState.md` |
| 2 | Lead: inspect planning gate; ask `/lead-plan` question before execution when open |
| 3 | Read `lead/AgentOwnership.md` |
| 4 | Developer: read assigned task and parent sprint |
| 5 | Lead: playbook §2 bootstrap |
| 6 | Lead: run `/lead-fleet` after planning when fleet status is pending or stale |

---

## Task lifecycle

`backlog` → `ready` → `in_progress` → `review` → `done` | `cancelled`

Developers set **`review`**. Lead sets **`done`**.

---

## File map

```text
lead/
  LEAD_PLAYBOOK.md
  ProjectState.md
  AgentOwnership.md
  DecisionLog.md
  SystemDependencies.md
  HANDOFF.md
  tasks/TASK-xxx.md
  ADR/
  research/
  diagnostics/DIAGNOSTICS_STATE.json  reports/  proposals/
  errors/ERROR_STATE.json  ERROR_QUEUE.md  reports/
  ideation/IDEATION_STATE.json  research/
agent-project.config.json
AGENTS.md
.cursor/agents/
```

## Periodic diagnostics

Use a separate `@diagnostics-session` chat every few sprints. `/diagnostics-start` creates the next report and proposal; subsequent runs compare baselines and prior coverage. The lead reads the result but creates maintenance work only through a user-approved `/diagnostics-adopt`.

## Error recovery (anytime)

`/error-report` captures `ERR-NNN`. `/error-fix` or `/error-delegate` creates a linked `TASK-XXX` and may interrupt the active sprint at order `1` or activate a `hotfix` sprint when none is active. Review and testing requirements still apply.

## Optional project ideation

Before a substantive plan exists, a separate `@idea-session` can turn a vague prompt into researched options and an initial planning package. It asks the user to select the direction, writes only planning artifacts, and hands off to Lead. Once plans or delivery records exist, the ideation lifecycle refuses to run.
