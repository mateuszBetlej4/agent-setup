#!/usr/bin/env node
import { readStdinJson, appendJsonl, readAutopilotState } from "./hook-utils.mjs";

const input = readStdinJson();
const autopilot = readAutopilotState();

appendJsonl("sessions.jsonl", {
  event: "sessionEnd",
  session_id: input.session_id,
  reason: input.reason,
  duration_ms: input.duration_ms,
  final_status: input.final_status,
  is_background_agent: input.is_background_agent,
  handoff_reminder:
    input.reason === "user_close" || input.reason === "window_close"
      ? "If this was a lead session: update lead/HANDOFF.md §1+§3 (Flow E)."
      : undefined,
  archive_command: "node scripts/agent-kit.mjs handoff archive",
  autopilot_status: autopilot.status,
  autopilot_reminder: autopilot.status === "running" ? "Autopilot remains running in persisted state; update HANDOFF so the next lead session resumes safely." : undefined,
});

process.exit(0);
