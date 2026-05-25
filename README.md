# Agent-Setup — Reusable multi-agent project system

A **portable kit** for Cursor-based projects: lead orchestration, task tracking, HANDOFF, subagents, hooks, and slash commands.

Extracted and generalized from the [Satisfy Kingdom](https://github.com/) agent system (GameMaker). Use on **any** codebase (web, game, backend, tools).

---

## What you get

| Layer | Purpose |
|-------|---------|
| **`lead/`** | Operational truth: ProjectState, tasks, HANDOFF, ADRs, decisions |
| **`.cursor/agents/`** | Subagent prompts (lead, dev-*, qa, research) |
| **`.cursor/rules/`** | Always-on + lead-session + optional code rules |
| **`.cursor/commands/`** | `/lead-status`, `/lead-delegate`, `/lead-handoff`, `/design-stitch` |
| **`.cursor/hooks/`** | sessionStart inject, subagent logs, file-edit audit |
| **`AGENTS.md`** | Entry point for humans and AI |
| **`scripts/`** | installer + deterministic policy checks |

---

## Quick start (new project)

```powershell
cd "C:\path\to\YourProject"
node "C:\Users\mateuszb\Documents\AI Projects\Agent-Setup\scripts\install-agent-setup.mjs" `
  --name "My Project" `
  --slug "my-project" `
  --profile next
```

Then:

1. Edit `agent-project.config.json` (stack, code paths, dev agents).
2. Customize `lead/ProjectState.md` system table + phase gates.
3. Open Cursor → new chat → `@lead-session` → paste startup from `lead/LEAD_USER_START.md`.
4. Reload Cursor so hooks load.
5. Run `node scripts/agent-policy-check.mjs`.

Full guide: [INSTALL.md](./INSTALL.md)

---

## Philosophy

1. **Lead orchestrates; dev subagents implement.**
2. **No task, no code** — work maps to `lead/tasks/TASK-XXX.md`.
3. **HANDOFF + ProjectState** — zero chat history continuity.
4. **Roster is extensible** — add `.cursor/agents/<id>.md` anytime.
5. **Hooks supplement rules** — not a replacement for `@lead-session`.

---

## Safety upgrades

- Installer supports `--dry-run`, stack `--profile`, and backed-up `--force` refreshes.
- Existing lead state files are protected from overwrite by default.
- Installed projects include `scripts/agent-policy-check.mjs` for task/lock/state drift.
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
    LEAD_PLAYBOOK.md  ProjectState.md  tasks/  ADR/  integrations/  runs/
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
| `.cursor/agents/dev-*.md` | Add specialists for your stack |
| `.cursor/rules/code.mdc` | Globs for your language (optional) |

Profiles: `generic`, `next`, `node-api`, `python`, `game`.

Optional integration example:

```text
/design-stitch
```

The lead will create a prompt pack under `lead/integrations/stitch/` for Google Stitch, then wait for human approval before turning the selected design into tasks.

---

## Version

**Kit version:** 1.1.0  
**Source:** Satisfy Kingdom agent system (2026-05-21)
