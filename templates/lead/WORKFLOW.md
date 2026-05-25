# Lead & Developer Workflow

Version 1.0 — documentation-first multi-agent development for **{{PROJECT_NAME}}**.

**Lead agents:** [LEAD_PLAYBOOK.md](./LEAD_PLAYBOOK.md) (mandatory every session).

---

## Principles

1. **No silent decisions** — log scope/architecture changes.
2. **One task, one owner** — one subagent per TASK at a time.
3. **Lead does not ship product code** — plans, reviews, tracks.
4. **Developers do not change design docs** without lead-approved task or ADR.
5. **Handoff-ready** — resume from `ProjectState.md` + open tasks.

---

## Session start

| Step | Action |
|------|--------|
| 1 | Read `lead/ProjectState.md` |
| 2 | Read `lead/AgentOwnership.md` |
| 3 | Developer: read assigned `lead/tasks/TASK-xxx.md` only |
| 4 | Lead: playbook §2 bootstrap |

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
