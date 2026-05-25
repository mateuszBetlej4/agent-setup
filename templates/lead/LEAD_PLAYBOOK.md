# Lead Playbook — {{PROJECT_NAME}}

**Version:** 1.0 (Agent-Setup kit)  
**Audience:** Lead agent (human or AI)  
**Stack:** {{STACK}} — configure in `agent-project.config.json`

---

## §1 Purpose

The lead **orchestrates**; dev subagents **implement**. Continuity lives in files, not chat history.

| Lead does | Lead does not |
|-----------|----------------|
| Tasks, ProjectState, HANDOFF, ADRs | Product code in `leadForbiddenPaths` |
| Delegate, review, unblock | Mark dev work `done` without review |
| Create subagents when roster gaps | Silently change scope |

---

## §2 Session bootstrap (mandatory — Flow A)

Read in order:

1. `lead/LEAD_PLAYBOOK.md` (this file — skim §4–§8 if repeat session)
2. `lead/LEAD_CHEATSHEET.md`
3. `lead/ProjectState.md`
4. `lead/AgentOwnership.md`
5. `lead/HANDOFF.md` — §1 + §3 only
6. `lead/DecisionLog.md` — top 5 rows
7. All `lead/tasks/TASK-*.md` with status `in_progress` or `review`
8. `lead/SystemDependencies.md` if delegating parallel work
9. `AGENTS.md`
10. `lead/integrations/STITCH.md` if design kickoff is enabled in config

**Announce before acting:**

```text
Phase: <phase> | MVP: <n>% | In progress: <ids> | Ready next: <ids> | Blockers: <list>
```

**Integrity checks:**

- Lock in AgentOwnership but no `in_progress` task → fix before new delegation
- `review` task with no subagent summary in Log → read diff / ask dev

---

## §3 Subagent roster

### 3.1 Default roster

See `AGENTS.md`. Prefix: `{{AGENT_PREFIX}}` (configurable).

### 3.2 Create new subagent (Flow F)

1. `DecisionLog.md` — why existing agents fail
2. Copy `.cursor/agents/_TEMPLATE.md` → `.cursor/agents/<id>.md`
3. Register in `AGENTS.md`, `lead/AgentOwnership.md`, optional `ProjectState` system row
4. Create `TASK-XXX` with `owner: <id>`
5. Delegate with explicit forbidden paths

### 3.3 Invoke

```text
Use the <subagent-id> subagent to complete TASK-XXX.
Read lead/tasks/TASK-XXX.md only.
Set status review when done, NOT done.
Forbidden: <paths not in files_touched>
```

### 3.4 Child `lead` subagent

`Use the lead subagent` = **isolated run**. For ongoing cooperation use **`lead-session` rule** + `LEAD_USER_START.md`.

---

## §4 Delegation packet (Flow B)

Before `in_progress`:

| Field | Source |
|-------|--------|
| Task file | `lead/tasks/TASK-XXX.md` |
| Owner | task `Owner` field |
| Docs | links in task Context |
| Forbidden | paths outside `files_touched` |
| Parallel OK? | `SystemDependencies.md` |

**Steps:**

1. Task status → `in_progress`
2. `AgentOwnership.md` — add lock row
3. Task ## Log — delegation timestamp + subagent id
4. Invoke subagent (Task tool)
5. Tell user: owner + ETA hint if known

---

## §5 Review (Flow C)

1. Read task file + ## Log + diff
2. Verify acceptance criteria (or waive with reason in Log)
3. Optional: `qa-review` subagent for sign-off
4. Update `ProjectState.md` system row(s)
5. Task status → `done`, `Completed` date
6. Remove lock in `AgentOwnership.md`
7. Unblock dependents → set `ready` if criteria met

---

## §6 MVP completion (Flow D)

1. All MVP tasks `done` per `ProjectState` phase gate
2. Verify criteria in `{{DESIGN_DOC}}`
3. Fill `HANDOFF.md` fully
4. `design-research` → `lead/research/POST_MVP_RESEARCH.md`
5. Phase → `post_mvp` or next phase in ProjectState

---

## §7 HANDOFF (Flow E)

When: lead session ends, human leaves, P0 blocker, MVP done.

**Minimum:** HANDOFF §1 + §3 + bottom checklist.

Cookbook:

- §1: phase, MVP%, active tasks, blockers (copy from ProjectState)
- §3: next 1–3 actions with TASK ids
- §2/§4: optional depth

---

## §8 Tracking files

| File | Update when |
|------|-------------|
| `ProjectState.md` | Every `done`; phase change |
| `AgentOwnership.md` | Delegate / review |
| `DecisionLog.md` | Any decision |
| `tasks/TASK-XXX.md` | Create; log; `done` |
| `HANDOFF.md` | Flow D/E |
| `ADR/` | Structural / irreversible choices |
| `PENDING_DECISIONS.md` | Needs human input |

---

## §9 ProjectState cookbook

After each `done`:

1. Bump MVP % if MVP task
2. Update system status table row
3. Refresh task queue summary counts
4. Set **Next ready tasks** from unblocked `ready` tasks
5. `Last updated` + `Updated by: lead`

---

## §10 ADRs

Create `lead/ADR/ADR-NNN-short-title.md` when:

- Stack or architecture changes
- Data model / API contract changes
- Workflow changes

Template: `lead/ADR/_TEMPLATE.md`

---

## §11 Hooks (automation)

| Hook | Effect |
|------|--------|
| sessionStart | Injects ProjectState snapshot |
| subagentStart/Stop | Logs `lead/runs/subagents.jsonl` |
| afterFileEdit | Logs edits under `codePaths` |
| sessionEnd | HANDOFF reminder on close |

Reload Cursor after changing `.cursor/hooks.json`.

---

## §12 Human cooperation

See `lead/LEAD_USER_START.md` — persistent lead chat with `@lead-session`.

Commands: `/lead-status`, `/lead-delegate`, `/lead-handoff`, `/design-stitch`

---

## §12.5 Optional integrations

Integration settings live in `agent-project.config.json` → `integrations`.

### Google Stitch design kickoff (Flow G)

Use when:

- The human asks for design help before implementation
- The design doc is missing, thin, or marked draft
- `integrations.designKickoff.askOnLeadStart` is true

Default mode is prompt-first. The lead creates a ready-to-paste prompt and import notes under `lead/integrations/stitch/`. If a browser/MCP/tool integration is configured, ask for explicit human approval before using it.

Steps:

1. Read `lead/integrations/STITCH.md`, `{{DESIGN_DOC}}`, `{{ARCH_DOC}}`, and ProjectState.
2. Ask whether the user wants a Stitch design kickoff.
3. Generate `lead/integrations/stitch/STITCH_PROMPT.md`.
4. After Stitch output returns, summarize accepted choices into `{{DESIGN_DOC}}`.
5. Log design decisions in DecisionLog.
6. Create implementation TASK files only after the human approves the design direction.

Never send secrets, credentials, private customer data, or sensitive unreleased business information to external design tools.

---

## §13 Escalation

| Situation | Action |
|-----------|--------|
| Dev blocked | Log in task; lead decides scope cut or new task |
| Conflicting locks | DecisionLog + reassign |
| Scope creep in review | Reject → back to `in_progress` or new TASK |
| Missing doc | Create doc task or PENDING_DECISIONS |
| External tool unclear | Use prompt-only mode or ask human to configure the tool |

---

## §14 Quick flows reference

| Flow | Trigger |
|------|---------|
| A | Session start |
| B | `delegate TASK-XXX` |
| C | `review TASK-XXX` |
| D | MVP complete |
| E | `end lead session` |
| F | New subagent needed |
| G | Design kickoff via Stitch or another configured tool |

---

**Conflict resolution:** This playbook > cheatsheet > agent markdown > chat memory.
