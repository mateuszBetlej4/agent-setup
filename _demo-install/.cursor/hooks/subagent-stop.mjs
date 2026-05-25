#!/usr/bin/env node
import { readStdinJson, appendJsonl, extractTaskId } from "./hook-utils.mjs";

const input = readStdinJson();
const taskId = extractTaskId(input.task) || extractTaskId(input.description);

appendJsonl("subagents.jsonl", {
  event: "subagentStop",
  subagent_type: input.subagent_type,
  status: input.status,
  task: input.task,
  task_id: taskId,
  duration_ms: input.duration_ms,
  tool_call_count: input.tool_call_count,
  modified_files: input.modified_files,
  summary_preview: (input.summary || "").slice(0, 500),
  lead_note:
    input.status === "completed" && taskId
      ? `Lead: review ${taskId} → Flow C in LEAD_PLAYBOOK.md`
      : input.status === "error"
        ? `Lead: check task Log; re-delegate or fix`
        : undefined,
});

process.exit(0);
