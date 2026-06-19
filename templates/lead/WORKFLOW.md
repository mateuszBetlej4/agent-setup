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

---

## Session start

| Step | Action |
|------|--------|
| 1 | Read `lead/ProjectState.md` |
| 2 | Read `lead/AgentOwnership.md` |
| 3 | Developer: read assigned `lead/tasks/TASK-xxx.md` only |
| 4 | Lead: playbook §2 bootstrap |
| 5 | Lead: run `/lead-fleet` when fleet status is pending or stale |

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
agent-project.config.json
AGENTS.md
.cursor/agents/
```
