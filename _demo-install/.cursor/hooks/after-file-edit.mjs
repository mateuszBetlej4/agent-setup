#!/usr/bin/env node
/**
 * afterFileEdit — audit edits under configured code paths.
 */
import { readStdinJson, appendJsonl, isCodePath, normalizePath } from "./hook-utils.mjs";

const input = readStdinJson();
const file =
  input.file_path ||
  input.path ||
  input.file ||
  (input.edits && input.edits[0]?.path) ||
  "";

if (!file) process.exit(0);

const normalized = normalizePath(file);
if (!isCodePath(normalized)) process.exit(0);

appendJsonl("file-edits.jsonl", {
  event: "afterFileEdit",
  file: normalized,
  tool: input.tool_name || input.tool || "unknown",
  reminder:
    "Code path edited — ensure lead/tasks/TASK-XXX.md covers this; lead reviews before done.",
});

process.exit(0);
