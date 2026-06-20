---
description: Start or resume optional evidence-backed project ideation from a vague prompt
---

1. Run `node scripts/agent-kit.mjs idea status` and stop if `eligible` is false.
2. Run `node scripts/agent-kit.mjs idea start --prompt "<the user's original vague prompt>"`.
3. Read `.cursor/agents/project-ideator.md`. Ask focused discovery questions, perform cited web research, and fill the active `IDEA-NNN` record.
4. Present and score 3–5 distinct concepts. Wait for explicit user selection before writing canonical planning documents.
