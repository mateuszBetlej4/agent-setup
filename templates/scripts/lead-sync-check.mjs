#!/usr/bin/env node
/**
 * Legacy quick check for lead task files vs ProjectState summary (best-effort).
 * Run: node scripts/lead-sync-check.mjs
 *
 * Prefer the stronger guardrail:
 *   node scripts/agent-policy-check.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const tasksDir = path.join(root, "lead", "tasks");
const projectStatePath = path.join(root, "lead", "ProjectState.md");

if (!fs.existsSync(tasksDir)) {
  console.log("No lead/tasks/ yet — OK for new project");
  process.exit(0);
}

const statusRe = /\*\*Status\*\*\s*\|\s*`([^`]+)`/;
const files = fs.readdirSync(tasksDir).filter((f) => /^TASK-\d+\.md$/.test(f));

const counts = { backlog: 0, ready: 0, in_progress: 0, review: 0, done: 0, cancelled: 0, other: 0 };

for (const file of files) {
  const text = fs.readFileSync(path.join(tasksDir, file), "utf8");
  const m = text.match(statusRe);
  const status = m ? m[1] : "other";
  if (counts[status] !== undefined) counts[status]++;
  else counts.other++;
  console.log(`  ${file}: ${status}`);
}

console.log("\nTask files:", files.length);
console.log(counts);

let exit = 0;
if (fs.existsSync(projectStatePath)) {
  const ps = fs.readFileSync(projectStatePath, "utf8");
  const readyInFiles = counts.ready;
  if (!ps.includes(`ready | ${readyInFiles}`) && ps.includes("| ready |")) {
    console.warn("\nWARN: ProjectState 'ready' count may not match task files.");
    exit = 1;
  }
}

if (counts.in_progress > 0) {
  const locksPath = path.join(root, "lead", "AgentOwnership.md");
  const locks = fs.readFileSync(locksPath, "utf8");
  if (locks.includes("| — | — | — | — |")) {
    console.warn("\nWARN: in_progress tasks but AgentOwnership has no active locks.");
    exit = 1;
  }
}

process.exit(exit);
