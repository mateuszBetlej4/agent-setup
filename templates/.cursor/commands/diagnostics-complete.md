---
description: Validate and close a diagnostics run after its report and proposal are complete
---

Confirm the report has no placeholder finding row and accurately records completed/blocked coverage. Then run:

`node scripts/agent-kit.mjs diagnostics complete --id DIAG-NNN --summary "<concise result>" --areas "architecture,security,reliability,data,performance,dependencies,testing,operations,ux,workflow"`

Report the critical/high findings and the maintenance proposal path. Do not adopt it automatically.
