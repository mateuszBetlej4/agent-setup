# Agent Ownership — {{PROJECT_NAME}}

## Roster

| Agent id | Domain | Default paths (guidance) |
|----------|--------|--------------------------|
| lead | Orchestration, lead/, tasks | No product code paths |
| implementer | Temporary fallback until fleet bootstrap | task-listed files only |
| test-engineer | Tests and test evidence | test paths + `lead/test-reports/` |
| researcher | Bounded research | `lead/research/` only |

Run `/lead-fleet` to replace/supplement this bootstrap roster with project-specific specialists. Keep ownership path sets non-overlapping where practical and mirror them in `agent-project.config.json` → `ownership`.

---

## Active locks

| Task | Owner | Since | Files |
|------|-------|-------|-------|
| — | — | — | — |

---

## Rules

- One lock per task while `in_progress`
- Lead alone adds lock on delegate and removes it after review/closure
- Do not edit another agent's locked files
- Subagents never edit ProjectState or manage locks
