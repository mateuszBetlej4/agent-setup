# {{PROJECT_NAME}} — Agent System

> **Every agent session starts here.** Humans and AI use the same sources of truth.

## Roles

> **Lead operations:** Read [lead/LEAD_PLAYBOOK.md](lead/LEAD_PLAYBOOK.md) (full) + [lead/LEAD_CHEATSHEET.md](lead/LEAD_CHEATSHEET.md) every session. Subagent: [.cursor/agents/lead.md](.cursor/agents/lead.md).  
> **Roster is project-built.** The installed agents are a bootstrap fleet. The lead must inspect the repository and run `/lead-fleet` before normal implementation delegation.

| Role | Cursor subagent | File |
|------|-----------------|------|
| **Lead** (orchestrator, no product code) | `lead` | [.cursor/agents/lead.md](.cursor/agents/lead.md) |
| **Diagnostics** (periodic independent health review) | `diagnostics` | [.cursor/agents/diagnostics.md](.cursor/agents/diagnostics.md) |
| **Project Ideation** (optional pre-plan discovery) | `project-ideator` | [.cursor/agents/project-ideator.md](.cursor/agents/project-ideator.md) |
| Temporary implementation fallback | `implementer` | [.cursor/agents/implementer.md](.cursor/agents/implementer.md) |
| Targeted tests + durable reports | `test-engineer` | [.cursor/agents/test-engineer.md](.cursor/agents/test-engineer.md) |
| Bounded research | `researcher` | [.cursor/agents/researcher.md](.cursor/agents/researcher.md) |

`/lead-fleet` replaces or supplements the fallback with specialists such as `api-engineer`, `web-engineer`, `data-engineer`, or `release-engineer` only when the repository’s real boundaries justify them.

## Lead workflow (mandatory)

**Lead must read first:** [lead/LEAD_PLAYBOOK.md](lead/LEAD_PLAYBOOK.md) + [lead/ProjectState.md](lead/ProjectState.md).

1. Bootstrap per playbook §2; resolve the initial `/lead-plan` choice before execution.
2. If fleet is pending, run `/lead-fleet` after planning.
3. Groom ordered work from `lead/PROJECT_PLAN.md` using `/sprint-groom`; create `SPRINT-NNN` before its ordered tasks.
4. Log decisions in [lead/DecisionLog.md](lead/DecisionLog.md) and ADRs in [lead/ADR/](lead/ADR/).
5. Delegate with **delegation packet** (playbook §4) to **one** subagent per task; agent sets `review`, lead sets `done`.
6. Require test evidence and triage learning proposals before closing work.
7. When `/autopilot` is running, continue the deterministic control loop until stopped/blocked; checkpoint every action and obey `lead/AUTOPILOT.md`.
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

## Human + project ideation (optional pre-lead chat)

When you have only a vague ambition and no substantive plan/tasks/sprints, attach `@idea-session` and use [lead/IDEA_USER_START.md](lead/IDEA_USER_START.md). The ideator researches current opportunities, presents scored concepts, and—after user selection—writes the initial planning package. It then stops and hands control to Lead for mandatory review.

## Human + diagnostics (periodic persistent chat)

Every few sprints, open or resume a dedicated chat with `@diagnostics-session` and [lead/DIAGNOSTICS_USER_START.md](lead/DIAGNOSTICS_USER_START.md). Diagnostics compares the project with its prior baseline, tracks coverage, and proposes maintenance work. It never fixes code. The lead may convert selected findings into a maintenance sprint only after explicit user approval via `/diagnostics-adopt`.

## Error recovery (anytime in Lead chat)

| Step | Command |
|------|---------|
| Capture failure | `/error-report` |
| Check queue | `/error-status` |
| Create fix task | `/error-fix` |
| Create + delegate now | `/error-delegate` |

Error fixes may prepend the active sprint or activate a `hotfix` sprint. Review and testing still apply.

## Invoke subagents (examples)

```text
# In your Lead chat:
delegate TASK-001

# Lead delegates dev work:
Use the <project-specific-agent> subagent to complete TASK-001.
```

**Only the lead** grooms/creates sprints, creates/reorders tasks, creates ADRs/subagents, and changes phase gates.

## Creating a new subagent (lead only)

1. DecisionLog row — why the repository boundary needs this role
2. Copy `.cursor/agents/_TEMPLATE.md` → `.cursor/agents/<new-id>.md`  
3. Register in this file + `lead/AgentOwnership.md` + optional `ProjectState` system row  
4. Create first `TASK-XXX` owned by `<new-id>`  
5. Delegate: `Use the <new-id> subagent to complete TASK-XXX.`
