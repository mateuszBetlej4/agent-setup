#!/usr/bin/env node
/**
 * afterFileEdit — audit edits under configured code paths.
 */
import fs from "fs";
import path from "path";
import { readStdinJson, appendJsonl, isCodePath, normalizePath, ownerForPath, extractTaskId, PROJECT_ROOT, enqueueTestReview, runPolicyCheck } from "./hook-utils.mjs";

const input = readStdinJson();
const file =
  input.file_path ||
  input.path ||
  input.file ||
  (input.edits && input.edits[0]?.path) ||
  "";

if (!file) process.exit(0);

const normalized = normalizePath(file);
const actor = input.subagent_type || input.agent_name || input.agent || input.subagent_id || input.agent_id || "unknown";
const expectedOwner = ownerForPath(normalized);
const projectRelative = normalizePath(path.isAbsolute(file) ? path.relative(PROJECT_ROOT, file) : file).replace(/^\.\//, "");
const ideatorAllowed = ["docs/PROJECT_BRIEF.md", "docs/ARCHITECTURE.md", "docs/DEVELOPMENT_GUIDE.md", "lead/PROJECT_PLAN.md"].includes(projectRelative) || /^lead\/ideation\/research\/IDEA-\d{3}\.md$/i.test(projectRelative);
const diagnosticsAllowed = /^lead\/diagnostics\//i.test(projectRelative);
const mainRoleBoundary = actor === "project-ideator" && !ideatorAllowed
  ? `BOUNDARY: project-ideator may not edit ${projectRelative}; allowed only ideation research and canonical planning documents`
  : actor === "diagnostics" && !diagnosticsAllowed
    ? `BOUNDARY: diagnostics may not edit ${projectRelative}; allowed only lead/diagnostics/`
    : undefined;
const boundaryWarning = mainRoleBoundary || (expectedOwner && actor !== "unknown" && actor !== expectedOwner
  ? `BOUNDARY: ${actor} edited ${normalized}, owned by ${expectedOwner}`
  : undefined);

if (/lead\/tasks\/TASK-\d{3}\.md$/i.test(normalized)) {
  const absolute = path.isAbsolute(file) ? file : path.join(PROJECT_ROOT, file);
  const taskText = (() => { try { return fs.readFileSync(absolute, "utf8"); } catch { return ""; } })();
  const status = taskText.match(/\|\s*\*\*Status\*\*\s*\|\s*`([^`]+)`/i)?.[1];
  const taskId = extractTaskId(normalized);
  const queued = enqueueTestReview(taskId, status, actor);
  const policy = runPolicyCheck({ skipGit: true, timeout: 4000 });
  appendJsonl("task-events.jsonl", {
    event: "taskFileEdit", task_id: taskId, status, actor, policy,
    reminder: queued ? `TEST REVIEW REQUIRED: ${taskId} queued in lead/TEST_QUEUE.md; run /test-task.` : undefined,
  });
  if (queued) process.stderr.write(`TEST REVIEW REQUIRED: ${taskId} queued in lead/TEST_QUEUE.md. Run /test-task before closure.\n`);
  if (policy.ok === false) process.stderr.write(`POLICY WARNING after ${taskId} edit: ${policy.summary}\n`);
}

if (/lead\/(PROJECT_PLAN\.md|SPRINTS\.md|sprints\/SPRINT-\d{3}\.md)$/i.test(normalized)) {
  const policy = runPolicyCheck({ skipGit: true, timeout: 4000 });
  appendJsonl("planning-events.jsonl", { event: "planningFileEdit", file: normalized, actor, policy });
  if (policy.ok === false) process.stderr.write(`SPRINT ORDERING WARNING after ${normalized}: ${policy.summary}\n`);
}

if (boundaryWarning) {
  appendJsonl("hook-warnings.jsonl", { event: "agentBoundary", message: boundaryWarning, file: normalized, actor, expected_owner: expectedOwner });
  process.stderr.write(`${boundaryWarning}\n`);
}

if (!isCodePath(normalized)) process.exit(0);

appendJsonl("file-edits.jsonl", {
  event: "afterFileEdit",
  file: normalized,
  tool: input.tool_name || input.tool || "unknown",
  actor,
  expected_owner: expectedOwner,
  boundary_warning: boundaryWarning,
  reminder:
    "Code path edited — ensure lead/tasks/TASK-XXX.md covers this; lead reviews before done.",
});

const codePolicy = runPolicyCheck({ skipGit: false, timeout: 4000 });
if (codePolicy.ok === false) {
  const message = `POLICY WARNING after code edit ${normalized}: ${codePolicy.summary}`;
  appendJsonl("hook-warnings.jsonl", { event: "codePolicy", message, file: normalized, actor });
  process.stderr.write(`${message}\n`);
}

process.exit(0);
