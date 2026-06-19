# System Dependencies — {{PROJECT_NAME}}

Use before **parallel** delegation. Lower layers first.

## Dependency graph (edit for your project)

Run `/lead-fleet`, then replace this example with the repository's real dependency layers:

```text
foundation/config (assigned specialist)
  → stable contracts
    → independent feature areas (parallel only when files/contracts do not overlap)
      → integration and test evidence
```

## Parallel OK when

- No overlapping `files_touched` in active tasks
- No row dependency in graph above
- Lead logged parallel delegation in both task Logs

## Serial required when

- Shared config / schema / API contract
- Same directory in `files_touched` for two active tasks
