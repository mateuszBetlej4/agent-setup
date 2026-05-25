# ADR-001: Agent-Setup multi-agent workflow

**Status:** accepted  
**Date:** YYYY-MM-DD

## Context

Project uses Cursor agents for implementation with human/lead orchestration.

## Decision

Adopt Agent-Setup kit: lead/ tracking, `.cursor/agents/`, hooks, `lead-session` rule.

## Consequences

- All feature work requires TASK files
- Lead does not edit product code paths in `agent-project.config.json`
- Devs end at `review`; lead sets `done`
