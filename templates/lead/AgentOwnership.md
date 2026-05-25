# Agent Ownership — {{PROJECT_NAME}}

## Roster

| Agent id | Domain | Default paths (guidance) |
|----------|--------|--------------------------|
| lead | Orchestration, lead/, tasks | No product code paths |
| dev-core | Core, config, persistence | per tasks |
| dev-ui | UI | per tasks |
| qa-review | QA | read-only unless task says |
| design-research | Research | `lead/research/` only |

Extend when creating new `.cursor/agents/<id>.md` files.

---

## Active locks

| Task | Owner | Since | Files |
|------|-------|-------|-------|
| — | — | — | — |

---

## Rules

- One lock per task while `in_progress`
- Lead adds lock on delegate; removes on review→done
- Do not edit another agent's locked files
