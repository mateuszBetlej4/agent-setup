# Install Agent-Setup into a project

## Prerequisites

- [Cursor](https://cursor.com) with Agent + Hooks support
- **Node.js** 18+ (hooks + scripts)
- Git repo (recommended)

---

## Step 1 — Run installer

From **your project root** (empty or existing):

```powershell
& "C:\path\to\Agent-Setup\install.ps1" `
  -Target "C:\path\to\YourProject" `
  -Name "Your Project Display Name" `
  -Slug "your-project" `
  -Profile next
```

| Flag | Meaning |
|------|---------|
| `--target` | Project root (default: current directory) |
| `--name` | Human name (injected in hooks/docs) |
| `--slug` | Short id (env vars, logs) |
| `--profile` | `generic`, `next`, `node-api`, `python`, `game`, `monorepo`, or `fullstack` |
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
  "fleet": { "status": "pending", "lastBuilt": null },
  "ownership": {},
  "testing": {
    "reportDir": "lead/test-reports",
    "targetedFirst": true,
    "allowToolInstallWithoutApproval": false,
    "preferredCommands": []
  },
  "defaultAgents": [
    { "id": "implementer", "domain": "Temporary implementation fallback" },
    { "id": "test-engineer", "domain": "Targeted tests and reports" },
    { "id": "researcher", "domain": "Bounded research" }
  ],
  "mvpTaskCount": 9
}
```

Edit **`lead/ProjectState.md`**:

- Snapshot table (stack, playable, etc.)
- Phase gates + MVP task range
- **System status** table (map to your modules)

Edit **`lead/PROJECT_PLAN.md`**:

- Replace the placeholder with ordered `PLAN-NNN` outcomes.
- Mark whether the horizon is `limited` or `continuous`.
- Add measurable success criteria and explicit non-goals.

---

## Step 3 — Add product docs (you write)

Create at minimum:

- `docs/DEVELOPMENT_GUIDE.md` — vision, loops, MVP criteria
- `docs/ARCHITECTURE.md` — how code is organized

Point `agent-project.config.json` at these paths.

---

## Step 4 — Build the project-specific fleet

Start the lead chat and run `/lead-fleet`. The lead inspects manifests, package boundaries, test configuration, and architecture, then creates a lean roster with explicit ownership. Next run `/sprint-groom`: it consumes unfinished plan outcomes first, or creates a dated research brief before post-plan expansion. The installed `implementer` is only a temporary fallback; `test-engineer` remains the evidence specialist.

---

## Step 5 — Cursor setup

1. **Reload** Cursor window (loads `.cursor/hooks.json`).
2. **Settings → Hooks** — confirm project hooks appear.
3. New **Lead chat**:
   - `@` → Rules → **lead-session**
   - Paste first message from `lead/LEAD_USER_START.md`
4. Run `/lead-resume` — should match ProjectState and active task files.
5. Run `/lead-fleet` before implementation delegation.
6. Run `/sprint-groom`, `/sprint-new`, and `/sprint-start`; create tasks only inside that sprint.
7. Optional: run `/autopilot` to let the lead execute the ordered closed loop until `/autopilot-stop` or a hard blocker.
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
& "C:\path\to\Agent-Setup\install.ps1" -Target "C:\path\to\YourProject" -Name "Your Project Display Name" -Slug "your-project" -Profile next -DryRun
```

Then re-run with `-Force` to refresh template-managed files. Overwritten files are backed up. Obsolete unmodified managed files are also backed up and removed; locally modified or operational files remain protected.

When upgrading from a version that predates sprint metadata, create the first migration sprint and run `/task-migrate-sprints`. This assigns existing tasks in task-ID order without changing their IDs or lifecycle state; review the resulting order before activation.

---

## What not to copy from game-specific projects

Remove or replace:

- Game engine paths (`objects/`, `.yyp`)
- Asset pack references
- Genre-specific agent names (`gm-*`) unless you keep that prefix by choice

Use `agentPrefix: "dev"` (default) or `fe`, `api`, etc.
