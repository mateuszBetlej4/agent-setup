# Install Agent-Setup into a project

## Prerequisites

- [Cursor](https://cursor.com) with Agent + Hooks support
- **Node.js** 18+ (hooks + scripts)
- Git repo (recommended)

---

## Step 1 — Run installer

From **your project root** (empty or existing):

```powershell
node "C:\Users\mateuszb\Documents\AI Projects\Agent-Setup\scripts\install-agent-setup.mjs" `
  --target "C:\path\to\YourProject" `
  --name "Your Project Display Name" `
  --slug "your-project" `
  --profile next
```

| Flag | Meaning |
|------|---------|
| `--target` | Project root (default: current directory) |
| `--name` | Human name (injected in hooks/docs) |
| `--slug` | Short id (env vars, logs) |
| `--profile` | `generic`, `next`, `node-api`, `python`, or `game` |
| `--dry-run` | Show planned writes/skips without changing files |
| `--force` | Refresh template-managed files; existing files are backed up and lead state is protected |

Installer copies `templates/` → target, writes `agent-project.config.json` if absent, and records `.agent-setup-manifest.json`.

---

## Step 2 — Configure

Edit **`agent-project.config.json`**:

```json
{
  "projectName": "Your Project",
  "projectSlug": "your-project",
  "stack": "Describe stack here",
  "agentPrefix": "dev",
  "architectureDoc": "docs/ARCHITECTURE.md",
  "designDoc": "docs/DEVELOPMENT_GUIDE.md",
  "codePaths": ["src/", "lib/"],
  "leadForbiddenPaths": ["src/", "lib/", "app/"],
  "integrations": {
    "designKickoff": {
      "enabled": true,
      "defaultTool": "stitch",
      "mode": "prompt",
      "askOnLeadStart": true,
      "outputDir": "lead/integrations/stitch"
    }
  },
  "defaultAgents": [
    { "id": "dev-core", "domain": "Core app, config, shared modules" },
    { "id": "dev-ui", "domain": "UI components, pages" }
  ],
  "mvpTaskCount": 9
}
```

Edit **`lead/ProjectState.md`**:

- Snapshot table (stack, playable, etc.)
- Phase gates + MVP task range
- **System status** table (map to your modules)

---

## Step 3 — Add product docs (you write)

Create at minimum:

- `docs/DEVELOPMENT_GUIDE.md` — vision, loops, MVP criteria
- `docs/ARCHITECTURE.md` — how code is organized

Point `agent-project.config.json` at these paths.

---

## Step 4 — Define dev subagents

1. Copy `templates/.cursor/agents/_TEMPLATE.md` → `.cursor/agents/dev-api.md` (etc.)
2. Register in `AGENTS.md` and `lead/AgentOwnership.md`
3. Create first tasks: copy `lead/tasks/_TEMPLATE.md` → `TASK-001.md`

---

## Step 5 — Cursor setup

1. **Reload** Cursor window (loads `.cursor/hooks.json`).
2. **Settings → Hooks** — confirm project hooks appear.
3. New **Lead chat**:
   - `@` → Rules → **lead-session**
   - Paste first message from `lead/LEAD_USER_START.md`
4. Run `/lead-status` — should match ProjectState.
5. If product design is still thin, run `/design-stitch` to create a Google Stitch prompt pack.

---

## Step 6 — Verify hooks (optional)

```powershell
'{"session_id":"test","composer_mode":"agent","is_background_agent":false}' | node .cursor/hooks/session-start.mjs
```

Should print JSON with `additional_context` containing your project name.

```powershell
node scripts/lead-sync-check.mjs
```

Run the stronger policy check:

```powershell
node scripts/agent-policy-check.mjs
```

---

## Optional design kickoff with Google Stitch

The default config enables a prompt-first Stitch workflow:

```text
/design-stitch
```

The lead will:

- Ask whether you want a design kickoff before implementation tasks
- Generate `lead/integrations/stitch/STITCH_PROMPT.md`
- Create `lead/integrations/stitch/DESIGN_IMPORT_NOTES.md`
- Wait for your approval before converting the selected design into TASK files

Set `integrations.designKickoff.enabled` to `false` if a project should skip this.

---

## Updating the kit in an existing project

Preview first:

```powershell
node "C:\Users\mateuszb\Documents\AI Projects\Agent-Setup\scripts\install-agent-setup.mjs" `
  --target "C:\path\to\YourProject" `
  --name "Your Project Display Name" `
  --slug "your-project" `
  --profile next `
  --dry-run
```

Then re-run with `--force` to refresh template-managed files. Existing files that are overwritten are copied to `.agent-setup-backups/<timestamp>/`. Operational files such as `lead/ProjectState.md`, `lead/HANDOFF.md`, `lead/DecisionLog.md`, `lead/AgentOwnership.md`, and `agent-project.config.json` are protected even with `--force`.

---

## What not to copy from game-specific projects

Remove or replace:

- Game engine paths (`objects/`, `.yyp`)
- Asset pack references
- Genre-specific agent names (`gm-*`) unless you keep that prefix by choice

Use `agentPrefix: "dev"` (default) or `fe`, `api`, etc.
