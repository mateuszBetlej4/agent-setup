#!/usr/bin/env node
/**
 * Deterministic guardrail checks for an installed Agent-Setup project.
 *
 * Run from an installed project:
 *   node scripts/agent-policy-check.mjs
 *
 * Or point at a project:
 *   node scripts/agent-policy-check.mjs --root path/to/project
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const SCRIPT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VALID_STATUSES = new Set(["backlog", "ready", "in_progress", "review", "done", "cancelled"]);

function parseArgs(argv) {
  const out = { root: SCRIPT_ROOT, skipGit: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root" && argv[i + 1]) out.root = path.resolve(argv[++i]);
    else if (a === "--skip-git") out.skipGit = true;
    else if (a === "--help") {
      console.log("Usage: node scripts/agent-policy-check.mjs [--root DIR] [--skip-git]");
      process.exit(0);
    } else {
      console.error(`Unknown or incomplete argument: ${a}`);
      process.exit(2);
    }
  }
  return out;
}

function readText(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

function readJson(file) {
  try {
    return JSON.parse(readText(file));
  } catch {
    return null;
  }
}

function toPosix(p) {
  return String(p).replace(/\\/g, "/");
}

function normalizeRel(root, file) {
  const rel = path.isAbsolute(file) ? path.relative(root, file) : file;
  return toPosix(rel).replace(/^\.\//, "");
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

function issue(bucket, severity, message) {
  bucket.push({ severity, message });
}

function parseTask(file) {
  const text = readText(file);
  const id = path.basename(file, ".md").toUpperCase();
  const field = (name) => {
    const re = new RegExp(`\\|\\s*\\*\\*${name}\\*\\*\\s*\\|\\s*([^|]+?)\\s*\\|`, "i");
    const raw = text.match(re)?.[1]?.trim() ?? "";
    return raw.replace(/^`|`$/g, "").trim();
  };
  const filesBlock = text.match(/## Files touched\s*```text\s*([\s\S]*?)```/i)?.[1] ?? "";
  const touched = filesBlock
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.replace(/\\/g, "/"));
  return {
    id,
    file,
    text,
    status: field("Status"),
    owner: field("Owner"),
    blockedBy: field("Blocked by"),
    blocks: field("Blocks"),
    touched,
  };
}

function parseProjectCounts(text) {
  const counts = {};
  const summary = text.match(/## Task queue summary([\s\S]*?)(?:\n---|\n## |\n\*\*Next ready tasks:|$)/i)?.[1] ?? "";
  for (const line of summary.split(/\r?\n/)) {
    const m = line.match(/^\|\s*([a-z_]+)\s*\|\s*(\d+)\s*\|/i);
    if (m) counts[m[1]] = Number(m[2]);
  }
  return counts;
}

function parseLocks(text) {
  const block = text.match(/## Active locks([\s\S]*?)(?:\n---|\n## |$)/i)?.[1] ?? "";
  const locks = [];
  for (const line of block.split(/\r?\n/)) {
    const cols = line
      .split("|")
      .map((col) => col.trim())
      .filter(Boolean);
    if (cols.length < 4) continue;
    if (cols[0].toLowerCase() === "task" || cols[0].startsWith("-")) continue;
    if (/^[—-]+$/.test(cols[0])) continue;
    locks.push({ task: cols[0].toUpperCase(), owner: cols[1], files: cols[3] });
  }
  return locks;
}

function isUnderAnyPath(file, paths) {
  const normalized = normalizeRel("", file);
  return paths.some((p) => {
    const base = toPosix(p).replace(/^\//, "").replace(/\/$/, "");
    return normalized === base || normalized.startsWith(`${base}/`);
  });
}

function pathCoveredByTask(file, tasks) {
  const normalized = normalizeRel("", file);
  return tasks.some((task) =>
    task.touched.some((allowed) => {
      const base = allowed.replace(/\/$/, "");
      return normalized === base || normalized.startsWith(`${base}/`);
    })
  );
}

function getGitChangedFiles(root) {
  const status = spawnSync("git", ["-C", root, "status", "--porcelain"], {
    encoding: "utf8",
    shell: false,
  });
  if (status.status !== 0) return null;
  return status.stdout
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .map((line) => line.slice(3).replace(/^"|"$/g, ""))
    .map((line) => line.split(" -> ").pop())
    .map((line) => toPosix(line));
}

function checkRequiredFiles(root, problems) {
  const required = [
    "agent-project.config.json",
    "AGENTS.md",
    ".cursor/hooks.json",
    ".cursor/commands/design-stitch.md",
    ".cursor/rules/project-agents.mdc",
    ".cursor/rules/lead-session.mdc",
    ".cursor/agents/lead.md",
    "lead/LEAD_PLAYBOOK.md",
    "lead/ProjectState.md",
    "lead/AgentOwnership.md",
    "lead/integrations/STITCH.md",
    "lead/tasks/_TEMPLATE.md",
    "scripts/agent-policy-check.mjs",
  ];
  for (const rel of required) {
    if (!fs.existsSync(path.join(root, rel))) issue(problems, "error", `Missing required file: ${rel}`);
  }
}

function checkHooks(root, problems) {
  const hooks = readJson(path.join(root, ".cursor/hooks.json"));
  if (!hooks) {
    issue(problems, "error", "Missing or invalid .cursor/hooks.json");
    return;
  }
  for (const entries of Object.values(hooks.hooks ?? {})) {
    for (const entry of entries) {
      const script = entry.command?.match(/node\s+(.+?\.mjs)/)?.[1];
      if (script && !fs.existsSync(path.join(root, script))) {
        issue(problems, "error", `Hook command points at missing script: ${entry.command}`);
      }
    }
  }
}

function checkPlaceholders(root, problems) {
  const roots = ["AGENTS.md", ".cursor", "lead", "scripts", "agent-project.config.json"];
  const files = roots.flatMap((rel) => {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) return [];
    return fs.statSync(full).isDirectory() ? listFiles(full) : [full];
  });

  for (const file of files) {
    const rel = normalizeRel(root, file);
    if (rel.startsWith("lead/runs/") || rel.startsWith(".agent-setup-backups/")) continue;
    if (!/\.(md|mdc|mjs|json|gitignore|cursorignore)$/i.test(rel)) continue;
    const text = readText(file);
    const match = text.match(/\{\{[A-Z0-9_]+\}\}/);
    if (match) issue(problems, "error", `Unresolved template placeholder ${match[0]} in ${rel}`);
  }
}

function checkConfigAgents(root, config, problems) {
  for (const agent of config.defaultAgents ?? []) {
    const id = agent.id;
    if (!id) continue;
    const file = path.join(root, ".cursor/agents", `${id}.md`);
    if (!fs.existsSync(file)) issue(problems, "warn", `Configured default agent has no profile: ${id}`);
  }
}

function checkTasks(root, problems) {
  const tasksDir = path.join(root, "lead/tasks");
  const taskFiles = fs.existsSync(tasksDir)
    ? fs.readdirSync(tasksDir).filter((file) => /^TASK-\d{3}\.md$/i.test(file))
    : [];
  const tasks = taskFiles.map((file) => parseTask(path.join(tasksDir, file)));
  const counts = { backlog: 0, ready: 0, in_progress: 0, review: 0, done: 0, cancelled: 0 };

  for (const task of tasks) {
    if (!VALID_STATUSES.has(task.status)) {
      issue(problems, "error", `${task.id} has invalid or missing Status: ${task.status || "(empty)"}`);
    } else {
      counts[task.status]++;
    }
    if (!task.owner || task.owner.includes("Subagent id")) issue(problems, "warn", `${task.id} has no concrete Owner`);
    if (!task.touched.length && ["ready", "in_progress", "review"].includes(task.status)) {
      issue(problems, "warn", `${task.id} is ${task.status} but Files touched is empty`);
    }
  }

  const projectState = readText(path.join(root, "lead/ProjectState.md"));
  const projectCounts = parseProjectCounts(projectState);
  for (const [status, count] of Object.entries(counts)) {
    if (projectCounts[status] !== undefined && projectCounts[status] !== count) {
      issue(
        problems,
        "error",
        `ProjectState count mismatch for ${status}: has ${projectCounts[status]}, task files have ${count}`
      );
    }
  }

  const locks = parseLocks(readText(path.join(root, "lead/AgentOwnership.md")));
  const inProgress = tasks.filter((task) => task.status === "in_progress");
  for (const task of inProgress) {
    if (!locks.some((lock) => lock.task === task.id)) {
      issue(problems, "error", `${task.id} is in_progress but has no active lock`);
    }
  }
  for (const lock of locks) {
    const task = tasks.find((candidate) => candidate.id === lock.task);
    if (!task) issue(problems, "error", `Active lock references missing task: ${lock.task}`);
    else if (task.status !== "in_progress") {
      issue(problems, "error", `Active lock references ${lock.task}, but task status is ${task.status}`);
    }
  }

  return tasks;
}

function checkGitPolicy(root, config, tasks, problems, skipGit) {
  if (skipGit) return;
  const changed = getGitChangedFiles(root);
  if (changed === null) {
    issue(problems, "warn", "Not a git repo or git unavailable; skipped changed-file policy check");
    return;
  }

  const codePaths = config.codePaths ?? config.leadForbiddenPaths ?? [];
  const active = tasks.filter((task) => ["in_progress", "review"].includes(task.status));
  for (const file of changed) {
    if (!isUnderAnyPath(file, codePaths)) continue;
    if (!pathCoveredByTask(file, active)) {
      issue(
        problems,
        "error",
        `Changed code file is not listed in any in_progress/review task Files touched: ${file}`
      );
    }
  }
}

function main() {
  const args = parseArgs(process.argv);
  const root = args.root;
  const problems = [];

  checkRequiredFiles(root, problems);

  const config = readJson(path.join(root, "agent-project.config.json"));
  if (!config) issue(problems, "error", "Missing or invalid agent-project.config.json");
  else checkConfigAgents(root, config, problems);

  checkHooks(root, problems);
  checkPlaceholders(root, problems);
  const tasks = checkTasks(root, problems);
  if (config) checkGitPolicy(root, config, tasks, problems, args.skipGit);

  const errors = problems.filter((p) => p.severity === "error");
  const warnings = problems.filter((p) => p.severity === "warn");

  for (const problem of problems) {
    const prefix = problem.severity === "error" ? "ERROR" : "WARN";
    console.log(`${prefix}: ${problem.message}`);
  }

  if (!problems.length) console.log("Agent policy check passed.");
  else console.log(`\nAgent policy check: ${errors.length} error(s), ${warnings.length} warning(s).`);

  process.exit(errors.length ? 1 : 0);
}

main();
