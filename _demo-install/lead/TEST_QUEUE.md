# Test review queue

Task transitions to `review` or `done` are queued automatically by the file-edit hook. The test engineer creates a report; the lead closes the task only after evidence or an explicit justified waiver.

| Task | Requested | Trigger status | Actor | Required action | Queue status |
|------|-----------|----------------|-------|-----------------|--------------|
| — | — | — | — | — | — |

Queue status: `pending`, `report_created`, `waived`, or `closed`.
