# {{PROJECT_NAME}} — Agent System

> **Every agent session starts here.** Humans and AI use the same sources of truth.

## Roles

> **Lead operations:** Read [lead/LEAD_PLAYBOOK.md](lead/LEAD_PLAYBOOK.md) (full) + [lead/LEAD_CHEATSHEET.md](lead/LEAD_CHEATSHEET.md) every session. Subagent: [.cursor/agents/lead.md](.cursor/agents/lead.md).  
> **Roster is extensible.** The lead may create new subagents in `.cursor/agents/` when no role fits. See playbook §3 and [.cursor/agents/_TEMPLATE.md](.cursor/agents/_TEMPLATE.md).

| Role | Cursor subagent | File |
|------|-----------------|------|
| **Lead** (orchestrator, no product code) | `lead` | [.cursor/agents/lead.md](.cursor/agents/lead.md) |
| Core / config / shared | `dev-core` | [.cursor/agents/dev-core.md](.cursor/agents/dev-core.md) |
| UI / frontend | `dev-ui` | [.cursor/agents/dev-ui.md](.cursor/agents/dev-ui.md) |
| QA / acceptance | `qa-review` | [.cursor/agents/qa-review.md](.cursor/agents/qa-review.md) |
| Post-MVP research | `design-research` | [.cursor/agents/design-research.md](.cursor/agents/design-research.md) |

Edit this table when you add specialists (e.g. `dev-api`, `dev-infra`).

## Lead workflow (mandatory)

**Lead must read first:** [lead/LEAD_PLAYBOOK.md](lead/LEAD_PLAYBOOK.md) + [lead/ProjectState.md](lead/ProjectState.md).

1. Bootstrap per playbook §2 (ProjectState, locks, HANDOFF, tasks, dependencies).
2. Assign or create tasks in [lead/tasks/](lead/tasks/) using [lead/tasks/_TEMPLATE.md](lead/tasks/_TEMPLATE.md).
3. Log decisions in [lead/DecisionLog.md](lead/DecisionLog.md) and ADRs in [lead/ADR/](lead/ADR/).
4. Delegate with **delegation packet** (playbook §4) to **one** subagent per task; dev sets `review`, lead sets `done`.
5. On phase/MVP complete: fill [lead/HANDOFF.md](lead/HANDOFF.md) and optional [lead/research/POST_MVP_RESEARCH.md](lead/research/POST_MVP_RESEARCH.md).

- Short rules: [lead/WORKFLOW.md](lead/WORKFLOW.md)
- Optional design kickoff: `/design-stitch` using [lead/integrations/STITCH.md](lead/integrations/STITCH.md)

## Design docs (read-only for devs unless task says otherwise)

- [{{DESIGN_DOC}}]({{DESIGN_DOC}}) — product bible (you create)
- [{{ARCH_DOC}}]({{ARCH_DOC}}) — implementation (you create)

## Optional integrations

Integration settings live in `agent-project.config.json` → `integrations`.

| Integration | Use | Command |
|-------------|-----|---------|
| Google Stitch | Prompt-first UI/design kickoff before implementation tasks | `/design-stitch` |

The lead may offer an integration during startup when project docs are missing or draft. External tool automation requires explicit human approval unless the project config says otherwise.

## Human + lead (persistent one chat)

See **[lead/LEAD_USER_START.md](lead/LEAD_USER_START.md)**.

1. New chat → attach rule **`lead-session`** (`@` → Rules).  
2. Paste **startup message** from LEAD_USER_START (once).  
3. Main agent stays **lead** until you say `end lead session`.  

`Use the lead subagent` = short child run — **does not** persist in the parent chat.

## Invoke subagents (examples)

```text
# In your Lead chat:
delegate TASK-001

# Lead delegates dev work:
Use the dev-core subagent to complete TASK-001.
```

**Only the lead** creates tasks, ADRs, subagents, and changes phase gates.

## Creating a new subagent (lead only)

1. DecisionLog row — why existing agents are insufficient  
2. Copy `.cursor/agents/_TEMPLATE.md` → `.cursor/agents/<new-id>.md`  
3. Register in this file + `lead/AgentOwnership.md` + optional `ProjectState` system row  
4. Create first `TASK-XXX` owned by `<new-id>`  
5. Delegate: `Use the <new-id> subagent to complete TASK-XXX.`
