# Lead Playbook — Demo App

**Version:** 1.0 (Agent-Setup kit)  
**Audience:** Lead agent (human or AI)  
**Stack:** Describe your stack in agent-project.config.json — configure in `agent-project.config.json`

---

## §1 Purpose

The lead **orchestrates**; dev subagents **implement**. Continuity lives in files, not chat history.

| Lead does | Lead does not |
|-----------|----------------|
| Tasks, ProjectState, HANDOFF, ADRs | Product code in `leadForbiddenPaths` |
| Delegate, review, unblock | Mark dev work `done` without review |
| Create subagents when roster gaps | Silently change scope |
| Verify lessons and add enforceable prevention | Promote unverified advice |

---

## §2 Session bootstrap (mandatory — Flow A)

Read in order:

1. `lead/LEAD_PLAYBOOK.md` (this file — skim §4–§8 if repeat session)
2. `lead/LEAD_CHEATSHEET.md`
3. `lead/ProjectState.md`
4. `lead/PROJECT_PLAN.md` + `lead/SPRINTS.md` + active/planned sprint files
5. `lead/AgentOwnership.md`
6. `lead/HANDOFF.md` — §1 + §3 only
7. `lead/DecisionLog.md` — top 5 rows
8. `lead/LESSONS_INBOX.md` + relevant verified `lead/LESSONS.md`
9. All `lead/tasks/TASK-*.md` with status `in_progress` or `review`
10. `lead/SystemDependencies.md` if delegating parallel work
11. `AGENTS.md`
12. `lead/integrations/STITCH.md` if design kickoff is enabled in config

**Announce before acting:**

```text
Phase: <phase> | MVP: <n>% | In progress: <ids> | Ready next: <ids> | Blockers: <list>
```

**Integrity checks:**

- Lock in AgentOwnership but no `in_progress` task → fix before new delegation
- `review` task with no subagent summary in Log → read diff / ask dev
- `fleet.status != ready` → run `/lead-fleet` before implementation delegation
- testable task in review with no report/evidence → delegate `test-engineer` or record a justified waiver
- task without sprint/order or sprint without valid plan/research source → stop and repair before delegation
- more than one active sprint or a gap in IDs/order → run sprint sync and policy check

## §2.5 Sprint grooming and ordering (mandatory)

1. `/sprint-groom` compares ProjectState and completed work against `PROJECT_PLAN.md`.
2. Use the earliest unfinished applicable plan item. Do not skip ahead for novelty.
3. When the plan is exhausted or explicitly limited, create a dated `lead/research/sprint-grooming/` brief and rank feature, improvement, reliability, quality, performance/security, refactor, and maintenance options.
4. Create exactly the next `SPRINT-NNN`; cite `plan` + `PLAN-NNN` or `research` + brief path.
5. Create tasks through `/task-new` in intended delivery order. Dependencies point backward.
6. At most one sprint is `active`. Earlier sprints must be completed/cancelled before the next starts.
7. Close only after tasks, tests, lessons, state, plan items, and retrospective reconcile.

## §2.6 Autopilot mode

`/autopilot` grants continuous authority for routine work covered by `lead/AUTOPILOT.md`. State persists in `lead/AUTOPILOT.json`.

- Select work deterministically with `agent-kit.mjs autopilot next`; review/test work precedes new implementation.
- Re-read stop state before and after every atomic action; checkpoint every action.
- Continue without waiting for routine approval through task and sprint boundaries, including plan-first and post-plan research grooming.
- Preserve all normal locks, tests, review, lesson, policy, ordering, and handoff requirements.
- `/autopilot-stop` takes priority over every other instruction and prevents the next action.
- Hard-stop for missing authority, destructive/external actions, fundamental product/architecture changes, unresolved policy failures, or evidence-free direction.
- Autopilot never authorizes push/deploy/publish or paid/external mutations. See the full contract.

---

## §3 Subagent roster

### 3.1 Bootstrap roster

See `AGENTS.md`. `implementer` is temporary; `test-engineer` is retained. The lead builds the real fleet from repository boundaries.

### 3.2 Build the project fleet (Flow F)

1. Inspect manifests, package/workspace boundaries, architecture, build/test config, and ownership signals.
2. Propose 2–5 non-overlapping specialists. Prefer a lean fleet over speculative roles.
3. Define owned/forbidden paths, preferred tools, input contract, and output contract.
4. Create profiles from `_TEMPLATE.md`; update config ownership, AGENTS, AgentOwnership, and dependencies.
5. Set `fleet.status: ready`, date it, log the decision, and run policy checks.

### 3.3 Add or revise a subagent

1. `DecisionLog.md` — why existing agents fail
2. Copy `.cursor/agents/_TEMPLATE.md` → `.cursor/agents/<id>.md`
3. Register in `AGENTS.md`, `lead/AgentOwnership.md`, optional `ProjectState` system row
4. Create `TASK-XXX` with `owner: <id>`
5. Delegate with explicit forbidden paths

### 3.4 Invoke

```text
Use the <subagent-id> subagent to complete TASK-XXX.
Read lead/tasks/TASK-XXX.md only.
Set status review when done, NOT done.
Forbidden: <paths not in files_touched>
Required evidence: <verification commands/report>.
Relevant lessons: <ids or none>.
```

### 3.5 Child `lead` subagent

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

The lead performs steps 1–3. Subagents never create/release locks or update ProjectState.

---

## §5 Review (Flow C)

1. Read task file + ## Log + diff
2. Verify acceptance criteria (or waive with reason in Log)
3. Require linked test report/evidence for testable behavior; use `test-engineer` in Verify mode
4. Review the learning report and triage any LESSONS_INBOX proposal
5. Update `ProjectState.md` system row(s)
6. Task status → `done`, `Completed` date
7. Remove lock in `AgentOwnership.md`
8. Unblock dependents → set `ready` if criteria met

---

## §6 MVP completion (Flow D)

1. All MVP tasks `done` per `ProjectState` phase gate
2. Verify criteria in `docs/DEVELOPMENT_GUIDE.md`
3. Fill `HANDOFF.md` fully
4. `researcher` → `lead/research/POST_MVP_RESEARCH.md` when research is useful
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
| `LESSONS_INBOX.md` | Unexpected failure/rework reported |
| `LESSONS.md` | Lead verified cause and prevention |
| `test-reports/` | Test engineer records durable evidence |
| `TEST_QUEUE.md` | Hook-created test-review requests and disposition |
| `PROJECT_PLAN.md` | Planned outcome starts/completes or plan changes |
| `SPRINTS.md` | Rebuilt after sprint lifecycle changes |
| `sprints/SPRINT-NNN.md` | Groom, order tasks, activate, review, close |
| `research/sprint-grooming/` | Plan is exhausted/limited or reprioritization needs evidence |
| `AUTOPILOT.json` | Running/stopped state, heartbeat, action, task, cycle, blocker |
| `AUTOPILOT.md` | Authority and hard-stop contract |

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
| subagentStart/Stop | Logs `lead/runs/subagents.jsonl` |
| sessionStart | Injects tasks/test queue and automatically runs the state policy check |
| afterFileEdit (task) | Runs policy check; queues `review`/`done` tasks in `TEST_QUEUE.md`; emits reminder |
| afterFileEdit (planning) | Revalidates project-plan, sprint IDs/sources, and task ordering |
| afterFileEdit (code) | Audits ownership, runs full changed-file policy, writes visible/durable warnings |
| sessionEnd | HANDOFF reminder on close |

Reload Cursor after changing `.cursor/hooks.json`.

---

## §12 Human cooperation

See `lead/LEAD_USER_START.md` — persistent lead chat with `@lead-session`.

Commands: `/autopilot`, `/autopilot-stop`, `/autopilot-status`, `/lead-resume`, `/lead-fleet`, `/sprint-groom`, `/sprint-new`, `/sprint-start`, `/lead-sprint`, `/task-new`, `/task-order`, `/lead-delegate`, `/test-task`, `/task-close`, `/sprint-close`, `/lead-lessons`, `/lead-handoff`, `/git-commit`, `/git-push`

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

1. Read `lead/integrations/STITCH.md`, `docs/DEVELOPMENT_GUIDE.md`, `docs/ARCHITECTURE.md`, and ProjectState.
2. Ask whether the user wants a Stitch design kickoff.
3. Generate `lead/integrations/stitch/STITCH_PROMPT.md`.
4. After Stitch output returns, summarize accepted choices into `docs/DEVELOPMENT_GUIDE.md`.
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
| Test command is expensive/hung | Stop; narrow scope, add timeout, form a new hypothesis |
| Unexpected failure/rework | Propose lesson with evidence; lead verifies before promotion |

---

## §14 Quick flows reference

| Flow | Trigger |
|------|---------|
| A | Session start |
| B | `delegate TASK-XXX` |
| C | `review TASK-XXX` |
| D | MVP complete |
| E | `end lead session` |
| F | Initial or revised project-specific fleet |
| G | Design kickoff via Stitch or another configured tool |

---

**Conflict resolution:** This playbook > cheatsheet > agent markdown > chat memory.
