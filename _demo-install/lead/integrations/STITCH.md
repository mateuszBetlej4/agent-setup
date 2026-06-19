# Google Stitch Design Kickoff

Use this workflow when a project should start with an AI-assisted product design pass before implementation.

## Purpose

Google Stitch can generate UI designs from natural-language prompts and can help explore screens, flows, and visual directions. In this kit, Stitch is treated as an optional design input, not as an authority over product scope.

## Modes

| Mode | Meaning |
|------|---------|
| `prompt` | Lead writes a polished prompt for the human to paste into Stitch. Default and safest. |
| `assisted` | Lead uses a configured browser/MCP/tool integration after human approval. |
| `off` | Skip Stitch and work from local docs only. |

Configure in `agent-project.config.json`:

```json
{
  "integrations": {
    "designKickoff": {
      "enabled": true,
      "defaultTool": "stitch",
      "mode": "prompt",
      "askOnLeadStart": true,
      "outputDir": "lead/integrations/stitch"
    }
  }
}
```

## Lead Startup Behavior

When `askOnLeadStart` is true and the design doc is missing, thin, or marked draft, the lead should ask:

```text
Do you want a Stitch design kickoff before we create implementation tasks?
I can either generate a ready-to-paste Stitch prompt, or use a configured Stitch/browser integration if you have one available.
```

## Prompt Pack

Create `lead/integrations/stitch/STITCH_PROMPT.md` with:

- Product name and one-sentence product outcome
- Target users
- Primary workflow
- Required screens
- Visual direction
- Platform constraints
- Accessibility and responsive requirements
- Things to avoid
- Output requested from Stitch

## Import Notes

After the human runs Stitch, capture results in `lead/integrations/stitch/DESIGN_IMPORT_NOTES.md`:

```md
# Stitch Design Import Notes

**Date:** YYYY-MM-DD
**Stitch link:** 
**Selected direction:** 

## Screens

| Screen | Notes | Implementation owner |
|--------|-------|----------------------|
| Dashboard | | project UI specialist |

## Decisions

- 

## Follow-up tasks to create

- TASK-XXX:
```

## Safety Rules

- Do not send secrets, private customer data, credentials, or unreleased business-sensitive data to external tools.
- Do not let Stitch output silently replace `docs/DEVELOPMENT_GUIDE.md`; the lead must summarize accepted decisions into project docs.
- Do not create dev tasks from Stitch output until the human approves the direction.
- If using browser/tool automation, ask permission before interacting with external services.
