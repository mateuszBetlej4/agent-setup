# Sources

**Agent-Setup v1.0.0** generalized from:

- **Satisfy Kingdom** — `c:\Users\mateuszb\Documents\GameMakerProjects\Satisfy Kingdom`
- Date extracted: 2026-05-21

## What was generalized

| Original (game-specific) | Kit (generic) |
|--------------------------|---------------|
| `gm-*` agents | `dev-*` + configurable `agentPrefix` |
| `objects/`, `scripts/`, `rooms/` | `agent-project.config.json` → `codePaths` |
| Satisfy Kingdom in hooks | `loadProjectConfig()` |
| `docs/ARCHITECTURE_GML.md` | `docs/ARCHITECTURE.md` (you write) |
| 752-line playbook | `LEAD_PLAYBOOK.md` (~400 lines, stack-agnostic) |

## Keep as reference

The Satisfy Kingdom repo remains the **worked example** for GameMaker + Sunnyside. Install this kit into new repos; do not delete SK's `gm-*` agents there.
