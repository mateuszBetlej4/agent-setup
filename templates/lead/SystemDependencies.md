# System Dependencies — {{PROJECT_NAME}}

Use before **parallel** delegation. Lower layers first.

## Dependency graph (edit for your project)

```text
scaffold (dev-core)
  → UI shell (dev-ui) — may parallel after scaffold stable
  → features (dev-*) — per TASK blocked_by
```

## Parallel OK when

- No overlapping `files_touched` in active tasks
- No row dependency in graph above
- Lead logged parallel delegation in both task Logs

## Serial required when

- Shared config / schema / API contract
- Same directory in `files_touched` for two active tasks
