# Lead Cheatsheet — One Page

Full detail: [LEAD_PLAYBOOK.md](./LEAD_PLAYBOOK.md) · Subagent: `.cursor/agents/lead.md`

---

## Every session (60 sec)

1. `ProjectState` → `AgentOwnership` → `DecisionLog` → `HANDOFF` §1  
2. All `TASK` in `in_progress` / `review`  
3. Announce: **phase | MVP% | active | next ready | blockers**  
4. Then act

---

## Files you own

| File | When |
|------|------|
| `ProjectState.md` | Every task done / phase change |
| `tasks/TASK-XXX.md` | Create; delegate log; `done` |
| `AgentOwnership.md` | Locks on delegate; clear on review |
| `DecisionLog.md` | Any decision |
| `HANDOFF.md` | Exit session / MVP |
| `ADR/` | Structural changes |

Devs set `review` — **you** set `done`.

---

## Task states

`backlog` → `ready` → `in_progress` → `review` → `done`

---

## Delegate (copy)

```text
Use the <owner> subagent to complete TASK-XXX.
Read lead/tasks/TASK-XXX.md. Status → review when done, NOT done.
Forbidden: <paths outside files_touched>
```

---

## Default subagents

| id | Use |
|----|-----|
| dev-core | Core, config, persistence |
| dev-ui | UI, components |
| qa-review | Acceptance |
| design-research | Post-MVP docs only |

**New agent?** Playbook §3.2: `_TEMPLATE.md` → register → TASK → delegate.

---

## HANDOFF triggers

- End lead session  
- MVP complete  
- P0 blocker  

---

## Never

- Write product code in forbidden paths  
- `done` without review  
- Task without TASK file  
- Skip ProjectState after `done`

---

## Human: persistent lead chat

1. New chat → `@lead-session`  
2. Paste startup from `lead/LEAD_USER_START.md`  
3. `/lead-status` to verify
