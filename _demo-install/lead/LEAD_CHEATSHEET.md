# Lead Cheatsheet — One Page

Full detail: [LEAD_PLAYBOOK.md](./LEAD_PLAYBOOK.md) · Subagent: `.cursor/agents/lead.md`

---

## Every session (60 sec)

1. `/lead-resume`: ProjectState → ownership → HANDOFF → active tasks → lessons
2. If planning gate is open: `/lead-plan` question first
   - No idea yet? Offer optional `@idea-session`; it returns an initial plan for Lead review
3. If fleet pending/stale: `/lead-fleet`
4. Run sprint sync; announce: **planning | phase | sprint | MVP% | active | review | blockers | lesson proposals**
5. Surface ready diagnostics proposals; adopt only with explicit user approval
6. Then act

If `AUTOPILOT.json` is `running`, resume `/autopilot` after consistency checks. If stop is requested, stop before any new action.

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
| `LESSONS_INBOX.md` | Triage proposed prevention |
| `LESSONS.md` | Promote verified/enforced lessons |
| `diagnostics/` | Read reports/proposals; diagnostics agent owns writing them |
| `errors/` | Read reports/queue; lead owns triage and fix-task creation |

Devs set `review` — **you** set `done`.

---

## Task states

`backlog` → `ready` → `in_progress` → `review` → `done`

## Sprint flow

`PROJECT_PLAN` → `/sprint-groom` → `SPRINT-NNN planned` → ordered tasks → `active` → verified → `completed`

If applicable plan work remains, use it in order. If not, a dated grooming research brief is mandatory.

User-approved diagnostics are the exception: `/diagnostics-adopt` creates the next maintenance sprint, but never skips earlier open sprint execution.

**Error interrupts:** `/error-report` → `/error-fix` or `/error-delegate` anytime. Active sprint gets order-1 fix task; otherwise a `hotfix` sprint activates.

---

## Delegate (copy)

```text
Use the <owner> subagent to complete TASK-XXX.
Read lead/tasks/TASK-XXX.md. Status → review when done, NOT done.
Forbidden: <paths outside files_touched>
```

---

## Bootstrap subagents

| id | Use |
|----|-----|
| implementer | Temporary scoped fallback |
| test-engineer | Targeted tests + reports |
| researcher | Bounded evidence |

**First run?** `/lead-fleet` discovers and creates the project-specific roster.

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
- Promote an unverified lesson
- Use broad/E2E testing when a targeted check can answer the question

---

## Human: persistent lead chat

1. New chat → `@lead-session`  
2. Paste startup from `lead/LEAD_USER_START.md`  
3. `/lead-status` to verify
