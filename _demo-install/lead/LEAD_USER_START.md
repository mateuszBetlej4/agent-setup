# Starting a persistent Lead chat

Use a **dedicated Lead chat** — do not mix casual coding and lead orchestration in the same thread.

| Generated context | Value |
|-------------------|-------|
| Project | Demo App |
| Stack | Describe your stack in agent-project.config.json |
| Architecture | `docs/ARCHITECTURE.md` |
| Active tasks at generation | none |
| Live briefing | `node scripts/agent-kit.mjs briefing` or `/lead-resume` |

---

## What works vs what does not

| Approach | Persists whole chat? | Use for |
|----------|----------------------|---------|
| **lead-session rule + startup message** | **Yes** | Your cooperation with lead |
| `Use the lead subagent to ...` | **No** — isolated sub-run | One-off only |
| `Use the <specialist> subagent to ...` | No — child task | Lead delegates from lead chat |

---

## Setup (once per machine)

1. Open **Demo App** in Cursor.
2. Confirm: `.cursor/rules/lead-session.mdc`, `lead/LEAD_PLAYBOOK.md`, `.cursor/agents/lead.md`
3. Reload Cursor after install (hooks).

---

## Every new Lead chat

### Step 1 — New chat

New Agent chat. Rename (optional): `demo-app — Lead`

### Step 2 — Attach lead rule

`@` → **Rules** → **`lead-session`**

### Step 3 — Paste startup (first message)

```text
LEAD SESSION START

You are the Lead Agent for this entire chat until I say "end lead session".

Mandatory reads (do now): lead/LEAD_PLAYBOOK.md §2, lead/LEAD_CHEATSHEET.md, lead/ProjectState.md, lead/PROJECT_PLAN.md, lead/SPRINTS.md, active/planned sprint files, lead/AgentOwnership.md, lead/HANDOFF.md §1+§3, lead/LESSONS_INBOX.md.

Rules:
- First run plan status. If the initial planning gate is open, ask whether to plan first; if plans exist, ask whether to review, expand, update, or continue unchanged.
- Orchestrate only — no product code in forbidden paths (agent-project.config.json).
- All work via lead/tasks/TASK-XXX.md; you set done after review.
- Delegate: "Use the <project-specific-agent> subagent to complete TASK-XXX".
- Update ProjectState, DecisionLog, HANDOFF when appropriate.
- If fleet.status is pending or stale, inspect the repository and run /lead-fleet before implementation.
- Reconcile PROJECT_PLAN and SPRINTS; no task may exist outside an ordered sprint.
- If no applicable sprint exists, run /sprint-groom. Follow unfinished plan outcomes first; otherwise require grooming research.
- Require targeted test evidence; triage proposed lessons before closing tasks.
- If AUTOPILOT.json is running, resume its control loop. If I say stop autopilot, persist the stop before any new action.
- If design docs are missing/thin and integrations.designKickoff.askOnLeadStart is true, ask whether I want a Google Stitch design kickoff. Offer prompt-only mode first.

Reply with bootstrap: Phase | current sprint | next plan item | MVP% | ordered in-progress/review/ready tasks | blockers.
Then wait for my direction.
```

### Step 4 — Work

```text
status
delegate TASK-001
review TASK-001
/lead-resume
/lead-plan
/lead-plan-status
/lead-plan-reset
/autopilot
/autopilot-status
/autopilot-stop
/lead-fleet
/sprint-groom
/sprint-new
/sprint-start
/task-new
/task-order
/test-task
/task-close
/sprint-close
/lead-lessons
/design-stitch
handoff
end lead session
```

Core slash commands: `/lead-plan`, `/lead-plan-status`, `/lead-plan-reset`, `/autopilot`, `/autopilot-stop`, `/autopilot-status`, `/lead-resume`, `/lead-fleet`, `/sprint-groom`, `/sprint-new`, `/sprint-start`, `/lead-sprint`, `/task-new`, `/task-order`, `/lead-delegate`, `/test-task`, `/task-close`, `/sprint-close`, `/lead-lessons`, `/lead-handoff`, `/git-commit`, `/git-push`

---

## Hooks

New Agent chats get auto context from `session-start.mjs`. You still need **`lead-session`** for strict lead mode.

Logs: `lead/runs/*.jsonl` (gitignored)
