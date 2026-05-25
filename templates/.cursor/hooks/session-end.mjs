#!/usr/bin/env node
import { readStdinJson, appendJsonl } from "./hook-utils.mjs";

const input = readStdinJson();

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
});

process.exit(0);
