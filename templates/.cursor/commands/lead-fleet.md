---
description: Discover the repository and create a lean project-specific subagent fleet
---

Lead-only fleet bootstrap:

1. Inspect repository structure, manifests, build/test configs, architecture docs, CODEOWNERS, and major boundaries. Do not edit product code.
2. Propose the smallest useful fleet. Prefer 2–5 specialists with non-overlapping ownership; avoid one agent per folder and vague “does everything” roles.
3. Always retain `test-engineer`. Keep `researcher` only when evidence work is useful. `implementer` remains a fallback until specialists are verified.
4. For each specialist define purpose, owned paths, forbidden paths, preferred repo-native commands, required inputs, and output contract.
5. Ask for human confirmation if the proposed ownership changes a meaningful project boundary. Otherwise create profiles from `.cursor/agents/_TEMPLATE.md`.
6. Update `agent-project.config.json` `defaultAgents` and `ownership`, `AGENTS.md`, `lead/AgentOwnership.md`, and `lead/SystemDependencies.md`.
7. Set `fleet.status` to `ready`, add `fleet.lastBuilt`, and log the reasoning in DecisionLog.
8. Run `node scripts/agent-policy-check.mjs` and fix setup-only errors.

Report the final roster as a compact table with agent, owns, forbidden, and preferred verification.
