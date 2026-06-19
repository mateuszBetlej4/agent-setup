#!/usr/bin/env node
import { readStdinJson, writeStdoutJson, appendJsonl, extractTaskId } from "./hook-utils.mjs";

const input = readStdinJson();
const taskId = extractTaskId(input.task) || extractTaskId(input.description);

appendJsonl("subagents.jsonl", {
  event: "subagentStart",
  subagent_id: input.subagent_id,
  subagent_type: input.subagent_type,
  task: input.task,
  description: input.description,
  task_id: taskId,
  parent_conversation_id: input.parent_conversation_id,
  conversation_id: input.conversation_id,
  session_id: input.session_id,
  is_parallel_worker: input.is_parallel_worker,
});

writeStdoutJson({ permission: "allow" });
