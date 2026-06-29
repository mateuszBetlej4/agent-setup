---
description: Report a runtime, build, test, or production error with a durable ERR record
---

Lead or user. Capture the failure before fixing it.

1. Gather summary, severity (`P0`/`P1`/`P2`), environment, symptoms, reproduction, and impact.
2. Run:

`node scripts/agent-kit.mjs error report --summary "<one line>" --severity P0 [--environment prod|local|ci] [--reporter user|lead|agent]`

3. Open the generated `lead/errors/reports/ERR-NNN.md` and fill evidence, expected vs actual, and suspected files.
4. For immediate fix work, continue with `/error-fix` or `/error-delegate`.

Reporting does not require sprint approval. It never edits product code directly.
