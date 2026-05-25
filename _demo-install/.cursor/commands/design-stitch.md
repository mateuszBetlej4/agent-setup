---
description: Prepare a Google Stitch design kickoff prompt and import plan
---

Lead session: run Flow G from `lead/LEAD_PLAYBOOK.md`.

Goal: help the user create or refine the product design using Google Stitch before dev tasks expand.

1. Read `agent-project.config.json`, `docs/DEVELOPMENT_GUIDE.md`, `docs/ARCHITECTURE.md`, `lead/ProjectState.md`, and `lead/integrations/STITCH.md`.
2. If `integrations.designKickoff.enabled` is false, ask whether to enable a one-off prompt-only run.
3. Ask the human for any missing product basics: target user, primary workflow, visual tone, platforms, must-have screens.
4. Create or update `lead/integrations/stitch/STITCH_PROMPT.md` with a ready-to-paste prompt.
5. Create or update `lead/integrations/stitch/DESIGN_IMPORT_NOTES.md` with fields for Stitch output links, screenshots, selected direction, and implementation notes.
6. Do not edit product code. Do not create implementation tasks until the human accepts the design direction.

If a configured browser/MCP/tool integration for Stitch exists, ask for permission before using it. Otherwise provide the prompt for the human to paste into Stitch.
