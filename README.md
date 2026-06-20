# Agent-Setup — Reusable multi-agent project system

A **portable kit** for Cursor-based projects: optional evidence-backed project ideation, project-adaptive agent fleets, plan-driven sprint grooming, ordered tasks, persistent lead autopilot, periodic incremental diagnostics, test evidence, handoffs, learning loops, hooks, and safe Git commands.

Extracted and generalized from the [Satisfy Kingdom](https://github.com/) agent system (GameMaker). Use on **any** codebase (web, game, backend, tools).

---

## What you get

| Layer | Purpose |
|-------|---------|
| **`lead/`** | Operational truth: ProjectState, tasks, HANDOFF, ADRs, decisions |
| **`lead/PROJECT_PLAN.md` + `lead/sprints/`** | Ordered roadmap outcomes, evidence-backed sprints, and task order |
| **`.cursor/agents/`** | Bootstrap agents + project-specific fleet templates |
| **`.cursor/rules/`** | Always-on + lead-session + optional code rules |
| **`.cursor/commands/`** | Fleet, task, test, lesson, handoff, commit, and push workflows |
| **`.cursor/hooks/`** | sessionStart inject, subagent logs, file-edit audit |
| **`AGENTS.md`** | Entry point for humans and AI |
| **`scripts/`** | installer + deterministic policy checks |
| **`lead/diagnostics/`** | Versioned whole-project health reviews and user-gated maintenance proposals |
| **`lead/ideation/`** | Optional pre-plan opportunity research and idea-selection provenance |

---

## Quick start (new project)

```powershell
cd "C:\path\to\YourProject"
& "C:\path\to\Agent-Setup\install.ps1" -Target . -Name "My Project" -Slug "my-project" -Profile next
```

Then:

1. If you do not yet know what to build, start an optional `@idea-session` and run `/idea-start` with your vague prompt.
2. Reload Cursor and start a lead chat with `@lead-session`.
3. Run `/lead-resume`; answer the initial Plan Mode question.
4. In Plan Mode, define or review the idea, modular project structure, architecture, quality model, and ordered outcomes.
5. Run `/lead-fleet`, then `/sprint-groom`.
6. Create/activate the proposed sprint and its ordered tasks.
7. Run `node scripts/agent-policy-check.mjs`.

Full guide: [INSTALL.md](./INSTALL.md)

---

## Philosophy

1. **Lead orchestrates; dev subagents implement.**
2. **No task, no code** — work maps to `lead/tasks/TASK-XXX.md`.
3. **HANDOFF + ProjectState** — zero chat history continuity.
4. **Fleet follows architecture** — the lead discovers real boundaries before creating specialists.
5. **Hooks supplement rules** — not a replacement for `@lead-session`.
6. **Evidence and learning persist** — test reports and verified lessons survive chat history.
7. **Plan before expansion** — unfinished plan outcomes are consumed first; post-plan sprints require grooming research.
8. **Persistent but bounded autonomy** — `/autopilot` runs the closed loop until stopped, while remote/destructive/high-impact actions remain gated.
9. **Plan Mode before execution** — the lead first offers planning or review, covering product intent and maintainable modular structure.
10. **Independent diagnostics** — a periodic session compares project changes and prior coverage; findings become work only after user approval.
11. **Optional researched ideation** — vague ambitions become user-selected concepts and initial plans before Lead takes over.

### Optional project ideation

When you want to build something but do not yet have a project idea, open a separate Cursor chat with `@idea-session` and run:

```text
/idea-start
```

Give it a vague prompt such as wanting to use a local Llama or Gemma model. It asks focused questions, searches the web for current problems, comparable products, technical capabilities, and constraints, then presents 3–5 scored concepts. After you select a direction, it writes the project brief, modular architecture, development guide, and ordered project plan. It cannot create tasks, sprints, agents, or code, and it refuses to run once a substantive project exists.

### Initial Plan Mode

The first lead session detects planning readiness and asks:

- Missing/partial plan: enter Plan Mode first?
- Existing plan: review, expand, update, or continue unchanged?

Use `/lead-plan` anytime and `/lead-plan-reset` to reopen the initial gate.

### Autopilot

```text
/autopilot
```

The lead continuously selects the next ordered action, delegates, tests, reviews, closes work, and grooms new sprints when needed. State survives sessions in `lead/AUTOPILOT.json`.

```text
/autopilot-status
/autopilot-stop
```

Autopilot never pushes, deploys, publishes, spends money, changes credentials, or performs destructive/high-impact decisions without separate authorization.

### Periodic diagnostics

Open a separate Cursor chat with `@diagnostics-session` and run `/diagnostics-start`. The agent reviews the full project state, compares the current repository with the previous diagnostic baseline, revisits old findings, and records exactly what it covered. It writes `DIAG-NNN` reports and maintenance proposals without touching product code.

When you decide to address findings, return to the lead and run `/diagnostics-adopt` for all or selected findings. This creates the next ordered maintenance sprint; the normal delegation, testing, review, lesson, and handoff loop remains mandatory.

---

## Safety upgrades

- Installer supports `--dry-run`, stack `--profile`, and backed-up `--force` refreshes.
- Existing lead state files are protected from overwrite by default.
- Hooks automatically run `scripts/agent-policy-check.mjs` at session start and after relevant edits; the CLI remains available for CI/manual checks.
- Review transitions are queued in `lead/TEST_QUEUE.md`, surfaced immediately by the hook, and resolved by linked test reports.
- `.cursorignore` and `.cursorindexingignore` keep secrets, logs, and generated files out of agent context.
- Optional integrations start prompt-first; Google Stitch design kickoff is included.
- The kit validates itself with `npm run validate`.

---

## Folder layout (after install)

```text
YourProject/
  agent-project.config.json
  AGENTS.md
  .cursor/
    agents/  hooks/  rules/  commands/
  lead/
    LEAD_PLAYBOOK.md  PLANNING_STATE.json  PROJECT_PLAN.md  SPRINTS.md  sprints/  tasks/  ideation/  diagnostics/  ADR/  integrations/  runs/
  docs/                 # you create — product + architecture
  scripts/
    agent-policy-check.mjs
    lead-sync-check.mjs
```

---

## Customize per project

| File | What to edit first |
|------|---------------------|
| `agent-project.config.json` | Name, code paths, agent prefix, docs paths |
| `lead/ProjectState.md` | Phases, systems, MVP task count |
| `lead/AgentOwnership.md` | Default file ownership per agent |
| `.cursor/agents/*.md` | Fleet generated from actual project boundaries |
| `.cursor/rules/code.mdc` | Globs for your language (optional) |

Profiles: `generic`, `next`, `node-api`, `python`, `game`, `monorepo`, `fullstack`. Profiles seed paths and test-command hints; they do not dictate the final fleet.

Optional integration example:

```text
/design-stitch
```

The lead will create a prompt pack under `lead/integrations/stitch/` for Google Stitch, then wait for human approval before turning the selected design into tasks.

---

## Version

**Kit version:** 2.2.0
**Source:** Satisfy Kingdom agent system (2026-05-21)
