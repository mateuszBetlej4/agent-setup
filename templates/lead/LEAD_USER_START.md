# Starting a persistent Lead chat

Use a **dedicated Lead chat** — do not mix casual coding and lead orchestration in the same thread.

---

## What works vs what does not

| Approach | Persists whole chat? | Use for |
|----------|----------------------|---------|
| **lead-session rule + startup message** | **Yes** | Your cooperation with lead |
| `Use the lead subagent to ...` | **No** — isolated sub-run | One-off only |
| `Use the dev-* subagent to ...` | No — child task | Lead delegates from lead chat |

---

## Setup (once per machine)

1. Open **{{PROJECT_NAME}}** in Cursor.
2. Confirm: `.cursor/rules/lead-session.mdc`, `lead/LEAD_PLAYBOOK.md`, `.cursor/agents/lead.md`
3. Reload Cursor after install (hooks).

---

## Every new Lead chat

### Step 1 — New chat

New Agent chat. Rename (optional): `{{PROJECT_SLUG}} — Lead`

### Step 2 — Attach lead rule

`@` → **Rules** → **`lead-session`**

### Step 3 — Paste startup (first message)

```text
LEAD SESSION START

You are the Lead Agent for this entire chat until I say "end lead session".

Mandatory reads (do now): lead/LEAD_PLAYBOOK.md §2, lead/LEAD_CHEATSHEET.md, lead/ProjectState.md, lead/AgentOwnership.md, lead/HANDOFF.md §1+§3.

Rules:
- Orchestrate only — no product code in forbidden paths (agent-project.config.json).
- All work via lead/tasks/TASK-XXX.md; you set done after review.
- Delegate: "Use the <dev-*> subagent to complete TASK-XXX".
- Update ProjectState, DecisionLog, HANDOFF when appropriate.
- If design docs are missing/thin and integrations.designKickoff.askOnLeadStart is true, ask whether I want a Google Stitch design kickoff. Offer prompt-only mode first.

Reply with bootstrap: Phase | MVP% | in-progress | next ready tasks | blockers.
Then wait for my direction.
```

### Step 4 — Work

```text
status
delegate TASK-001
review TASK-001
/design-stitch
handoff
end lead session
```

Or slash commands: `/lead-status`, `/lead-delegate`, `/lead-handoff`, `/design-stitch`

---

## Hooks

New Agent chats get auto context from `session-start.mjs`. You still need **`lead-session`** for strict lead mode.

Logs: `lead/runs/*.jsonl` (gitignored)
