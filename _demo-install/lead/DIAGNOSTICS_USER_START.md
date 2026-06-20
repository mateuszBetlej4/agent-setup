# Start a persistent diagnostics session

Attach `@diagnostics-session` in a dedicated Cursor chat, then paste:

> Start or resume the project diagnostics role. Run `/diagnostics-status`, read the complete project state and the prior diagnostics history, then use `/diagnostics-start` if no run is active. Compare the current repository baseline with the previous run, revisit unresolved findings, inspect changed and newly added areas, and complete the coverage ledger. Do not implement fixes or create canonical sprints/tasks. Produce the numbered report and maintenance proposal, then run `/diagnostics-complete`.

The diagnostics chat may be reopened every few sprints. Its durable memory is `lead/diagnostics/`, not chat history.
