#!/usr/bin/env node
/**
 * Deterministic guardrail checks for an installed Agent-Setup project.
 *
 * Run:
 *   node scripts/agent-policy-check.mjs
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const SCRIPT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VALID_STATUSES = new Set(["backlog", "ready", "in_progress", "review", "done", "cancelled"]);
const VALID_SPRINT_STATUSES = new Set(["planned", "active", "completed", "cancelled"]);
const VALID_SPRINT_TYPES = new Set(["delivery", "improvement", "refactor", "quality", "research", "maintenance", "hotfix"]);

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
    sprint: field("Sprint"),
    sprintOrder: Number(field("Sprint order")),
    blockedBy: field("Blocked by"),
    touched,
    testLevel: field("Test level"),
    testReport: field("Test report"),
  };
}

function parseSprint(file) {
  const text = readText(file);
  const field = (name) => {
    const raw = text.match(new RegExp(`\\|\\s*\\*\\*${name}\\*\\*\\s*\\|\\s*([^|]+?)\\s*\\|`, "i"))?.[1]?.trim() ?? "";
    return raw.replace(/^`|`$/g, "").trim();
  };
  return {
    id: path.basename(file, ".md").toUpperCase(), file, text,
    status: field("Status"), sequence: Number(field("Sequence")), type: field("Type"),
    source: field("Source"), sourceRef: field("Source reference"),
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
    ".cursor/commands/lead-resume.md",
    ".cursor/commands/lead-fleet.md",
    ".cursor/commands/task-new.md",
    ".cursor/commands/task-close.md",
    ".cursor/commands/sprint-groom.md",
    ".cursor/commands/sprint-new.md",
    ".cursor/commands/sprint-start.md",
    ".cursor/commands/sprint-close.md",
    ".cursor/commands/task-order.md",
    ".cursor/commands/task-migrate-sprints.md",
    ".cursor/commands/autopilot.md",
    ".cursor/commands/autopilot-stop.md",
    ".cursor/commands/autopilot-status.md",
    ".cursor/commands/lead-plan.md",
    ".cursor/commands/lead-plan-status.md",
    ".cursor/commands/lead-plan-reset.md",
    ".cursor/commands/diagnostics-start.md",
    ".cursor/commands/diagnostics-status.md",
    ".cursor/commands/diagnostics-complete.md",
    ".cursor/commands/diagnostics-adopt.md",
    ".cursor/commands/error-report.md",
    ".cursor/commands/error-status.md",
    ".cursor/commands/error-fix.md",
    ".cursor/commands/error-delegate.md",
    ".cursor/commands/idea-start.md",
    ".cursor/commands/idea-status.md",
    ".cursor/commands/idea-complete.md",
    ".cursor/rules/project-agents.mdc",
    ".cursor/rules/lead-session.mdc",
    ".cursor/rules/diagnostics-session.mdc",
    ".cursor/rules/idea-session.mdc",
    ".cursor/agents/lead.md",
    ".cursor/agents/test-engineer.md",
    ".cursor/agents/diagnostics.md",
    ".cursor/agents/project-ideator.md",
    "lead/LEAD_PLAYBOOK.md",
    "lead/ProjectState.md",
    "lead/PROJECT_PLAN.md",
    "lead/SPRINTS.md",
    "lead/AUTOPILOT.json",
    "lead/AUTOPILOT.md",
    "lead/PLANNING_STATE.json",
    "lead/DIAGNOSTICS_USER_START.md",
    "lead/diagnostics/DIAGNOSTICS_STATE.json",
    "lead/diagnostics/reports/_TEMPLATE.md",
    "lead/diagnostics/proposals/_TEMPLATE.md",
    "lead/errors/ERROR_STATE.json",
    "lead/errors/ERROR_QUEUE.md",
    "lead/errors/reports/_TEMPLATE.md",
    "lead/IDEA_USER_START.md",
    "lead/ideation/IDEATION_STATE.json",
    "lead/ideation/research/_TEMPLATE.md",
    "docs/PROJECT_BRIEF.md",
    "docs/ARCHITECTURE.md",
    "docs/DEVELOPMENT_GUIDE.md",
    "lead/sprints/_TEMPLATE.md",
    "lead/AgentOwnership.md",
    "lead/LESSONS.md",
    "lead/LESSONS_INBOX.md",
    "lead/TEST_QUEUE.md",
    "lead/integrations/STITCH.md",
    "lead/tasks/_TEMPLATE.md",
    "scripts/agent-policy-check.mjs",
    "scripts/agent-kit.mjs",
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
  const fleetStatus = config.fleet?.status ?? "pending";
  if (!new Set(["pending", "ready", "stale"]).has(fleetStatus)) {
    issue(problems, "error", `Invalid fleet.status: ${fleetStatus}`);
  }
  if (fleetStatus !== "ready") issue(problems, "warn", `Agent fleet is ${fleetStatus}; run /lead-fleet before implementation`);
  if (fleetStatus === "ready" && !config.fleet?.lastBuilt) issue(problems, "warn", "Fleet is ready but fleet.lastBuilt is missing");

  const knownAgents = new Set((config.defaultAgents ?? []).map((agent) => agent.id));
  for (const agent of Object.keys(config.ownership ?? {})) {
    if (!knownAgents.has(agent)) issue(problems, "error", `ownership references unconfigured agent: ${agent}`);
  }
}

function checkTasks(root, problems) {
  const tasksDir = path.join(root, "lead/tasks");
  const taskFiles = fs.existsSync(tasksDir)
    ? fs.readdirSync(tasksDir).filter((file) => /^TASK-\d{3}\.md$/i.test(file))
    : [];
  const tasks = taskFiles.map((file) => parseTask(path.join(tasksDir, file)));
  const taskNumbers = tasks.map((task) => Number(task.id.slice(-3))).sort((a, b) => a - b);
  taskNumbers.forEach((number, index) => {
    if (number !== index + 1) issue(problems, "error", `Task IDs must be gap-free: expected TASK-${String(index + 1).padStart(3, "0")}, found TASK-${String(number).padStart(3, "0")}`);
  });
  const counts = { backlog: 0, ready: 0, in_progress: 0, review: 0, done: 0, cancelled: 0 };

  for (const task of tasks) {
    if (!VALID_STATUSES.has(task.status)) {
      issue(problems, "error", `${task.id} has invalid or missing Status: ${task.status || "(empty)"}`);
    } else {
      counts[task.status]++;
    }
    if (!task.owner || task.owner.includes("Subagent id")) issue(problems, "warn", `${task.id} has no concrete Owner`);
    if (!/^SPRINT-\d{3}$/.test(task.sprint)) issue(problems, "error", `${task.id} has invalid or missing Sprint: ${task.sprint || "(empty)"}`);
    if (!Number.isInteger(task.sprintOrder) || task.sprintOrder < 1) issue(problems, "error", `${task.id} has invalid Sprint order: ${task.sprintOrder || "(empty)"}`);
    if (!task.touched.length && ["ready", "in_progress", "review"].includes(task.status)) {
      issue(problems, "warn", `${task.id} is ${task.status} but Files touched is empty`);
    }
    const testable = task.testLevel && !/^none\b/i.test(task.testLevel);
    const missingReport = !task.testReport || task.testReport === "—" || task.testReport.includes("lead/test-reports/...");
    if (task.status === "done" && testable && missingReport) {
      issue(problems, "error", `${task.id} is done with test level ${task.testLevel} but has no linked test report`);
    } else if (task.status === "review" && testable && missingReport) {
      issue(problems, "warn", `${task.id} is in review and still needs a linked test report`);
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

function parsePlanItems(root) {
  return readText(path.join(root, "lead/PROJECT_PLAN.md")).split(/\r?\n/).map((line) => {
    const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
    if (!/^\d+$/.test(cols[0] || "") || !/^PLAN-\d{3}$/i.test(cols[1] || "")) return null;
    return { order: Number(cols[0]), id: cols[1].toUpperCase(), status: cols[3] };
  }).filter(Boolean);
}

function checkSprints(root, tasks, problems) {
  const dir = path.join(root, "lead/sprints");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => /^SPRINT-\d{3}\.md$/i.test(file)).sort() : [];
  const sprints = files.map((file) => parseSprint(path.join(dir, file))).sort((a, b) => a.sequence - b.sequence);
  sprints.forEach((sprint, index) => {
    const expected = index + 1;
    if (sprint.id !== `SPRINT-${String(expected).padStart(3, "0")}` || sprint.sequence !== expected) issue(problems, "error", `Sprint IDs/sequences must be gap-free at position ${expected}: found ${sprint.id} sequence ${sprint.sequence}`);
    if (!VALID_SPRINT_STATUSES.has(sprint.status)) issue(problems, "error", `${sprint.id} has invalid Status: ${sprint.status || "(empty)"}`);
    if (!VALID_SPRINT_TYPES.has(sprint.type)) issue(problems, "error", `${sprint.id} has invalid Type: ${sprint.type || "(empty)"}`);
    if (!new Set(["plan", "research", "diagnostic", "error"]).has(sprint.source)) issue(problems, "error", `${sprint.id} has invalid Source: ${sprint.source || "(empty)"}`);
    if (sprint.source === "research") {
      const source = path.isAbsolute(sprint.sourceRef) ? sprint.sourceRef : path.join(root, sprint.sourceRef);
      if (!sprint.sourceRef || !fs.existsSync(source)) issue(problems, "error", `${sprint.id} research source does not exist: ${sprint.sourceRef || "(empty)"}`);
    }
    if (sprint.source === "diagnostic") {
      const source = path.isAbsolute(sprint.sourceRef) ? sprint.sourceRef : path.join(root, sprint.sourceRef);
      const proposal = readText(source);
      if (!sprint.sourceRef || !proposal) issue(problems, "error", `${sprint.id} diagnostic proposal does not exist: ${sprint.sourceRef || "(empty)"}`);
      else if (!/\*\*Adoption status:\*\*\s*`approved`/i.test(proposal)) issue(problems, "error", `${sprint.id} diagnostic proposal is not user-approved: ${sprint.sourceRef}`);
    }
    if (sprint.source === "error") {
      const source = path.isAbsolute(sprint.sourceRef) ? sprint.sourceRef : path.join(root, sprint.sourceRef);
      if (!sprint.sourceRef || !readText(source)) issue(problems, "error", `${sprint.id} error report does not exist: ${sprint.sourceRef || "(empty)"}`);
    }
    const sprintTasks = tasks.filter((task) => task.sprint === sprint.id).sort((a, b) => a.sprintOrder - b.sprintOrder);
    sprintTasks.forEach((task, taskIndex) => {
      if (task.sprintOrder !== taskIndex + 1) issue(problems, "error", `${sprint.id} task order must be contiguous: expected ${taskIndex + 1}, found ${task.sprintOrder} on ${task.id}`);
      const dependencies = (task.blockedBy.match(/TASK-\d{3}/gi) || []).map((id) => id.toUpperCase());
      for (const dependencyId of dependencies) {
        const dependency = tasks.find((candidate) => candidate.id === dependencyId);
        if (!dependency) issue(problems, "error", `${task.id} depends on missing ${dependencyId}`);
        else if (dependency.sprint === task.sprint && dependency.sprintOrder >= task.sprintOrder) issue(problems, "error", `${task.id} dependency ${dependencyId} must appear earlier in ${task.sprint}`);
      }
    });
    if (sprint.status === "completed") {
      if (!sprintTasks.length) issue(problems, "error", `${sprint.id} is completed but has no tasks`);
      const open = sprintTasks.filter((task) => !["done", "cancelled"].includes(task.status));
      if (open.length) issue(problems, "error", `${sprint.id} is completed but has open tasks: ${open.map((task) => task.id).join(", ")}`);
    }
  });
  if (sprints.filter((sprint) => sprint.status === "active").length > 1) issue(problems, "error", "Only one sprint may be active");
  const active = sprints.find((sprint) => sprint.status === "active");
  if (active) {
    if (!tasks.some((task) => task.sprint === active.id)) issue(problems, "error", `${active.id} is active but has no tasks`);
    const isHotfix = active.type === "hotfix" && active.source === "error";
    if (!isHotfix) {
      const earlier = sprints.filter((sprint) => sprint.sequence < active.sequence && !["completed", "cancelled"].includes(sprint.status));
      if (earlier.length) issue(problems, "error", `${active.id} is active before earlier sprints are closed: ${earlier.map((sprint) => sprint.id).join(", ")}`);
    }
  }
  for (const task of tasks) {
    const sprint = sprints.find((candidate) => candidate.id === task.sprint);
    if (task.sprint && !sprint) issue(problems, "error", `${task.id} references missing sprint ${task.sprint}`);
    if (sprint && ["in_progress", "review"].includes(task.status) && sprint.status !== "active") issue(problems, "error", `${task.id} is ${task.status} while parent ${sprint.id} is ${sprint.status}`);
  }
  const planItems = parsePlanItems(root);
  planItems.sort((a, b) => a.order - b.order).forEach((item, index) => {
    const expected = index + 1;
    if (item.order !== expected || item.id !== `PLAN-${String(expected).padStart(3, "0")}`) issue(problems, "error", `Project plan must be gap-free at order ${expected}: found ${item.id} order ${item.order}`);
    if (!["planned", "in_progress", "done", "deferred", "cancelled"].includes(item.status)) issue(problems, "error", `${item.id} has invalid plan status: ${item.status || "(empty)"}`);
  });
  const planIds = new Set(planItems.map((item) => item.id));
  for (const sprint of sprints.filter((candidate) => candidate.source === "plan")) {
    const refs = sprint.sourceRef.split(",").map((value) => value.trim().toUpperCase()).filter(Boolean);
    if (!refs.length || refs.some((id) => !planIds.has(id))) issue(problems, "error", `${sprint.id} has invalid plan source reference: ${sprint.sourceRef || "(empty)"}`);
  }
  const unfinished = planItems.filter((item) => ["planned", "in_progress"].includes(item.status)).sort((a, b) => a.order - b.order);
  const nextOpenSprint = sprints.find((sprint) => ["planned", "active"].includes(sprint.status));
  if (unfinished.length && nextOpenSprint?.source === "research") issue(problems, "error", `${nextOpenSprint.id} is research-sourced while unfinished plan item ${unfinished[0].id} remains`);
  if (unfinished.length && nextOpenSprint?.source === "plan" && !nextOpenSprint.sourceRef.split(",").map((value) => value.trim().toUpperCase()).includes(unfinished[0].id)) issue(problems, "error", `${nextOpenSprint.id} skips earliest unfinished plan item ${unfinished[0].id}`);
  const registryText = readText(path.join(root, "lead/SPRINTS.md"));
  const registryBlock = registryText.match(/<!-- SPRINT_REGISTRY_START -->([\s\S]*?)<!-- SPRINT_REGISTRY_END -->/)?.[1] ?? "";
  const registryIds = registryBlock.split(/\r?\n/).map((line) => line.match(/^\|\s*\d+\s*\|\s*(SPRINT-\d{3})\s*\|/i)?.[1]?.toUpperCase()).filter(Boolean);
  if (registryIds.join(",") !== sprints.map((sprint) => sprint.id).join(",")) issue(problems, "error", "SPRINTS.md registry is out of sync; run agent-kit.mjs sprint sync");
  const expectedCurrent = active?.id || "none";
  const registryCurrent = registryText.match(/\*\*Current sprint:\*\*\s*([^\r\n]+)/i)?.[1]?.trim();
  if (registryCurrent !== expectedCurrent) issue(problems, "error", `SPRINTS.md current sprint mismatch: expected ${expectedCurrent}, found ${registryCurrent || "empty"}`);
  const expectedNext = `SPRINT-${String(sprints.length + 1).padStart(3, "0")}`;
  const registryNext = registryText.match(/\*\*Next sprint id:\*\*\s*(SPRINT-\d{3})/i)?.[1];
  if (registryNext !== expectedNext) issue(problems, "error", `SPRINTS.md next id mismatch: expected ${expectedNext}, found ${registryNext || "empty"}`);
  const projectState = readText(path.join(root, "lead/ProjectState.md"));
  const sprintSummary = projectState.match(/## Sprint summary([\s\S]*?)(?=\n---|\n## |$)/i)?.[1] ?? "";
  for (const status of VALID_SPRINT_STATUSES) {
    const recorded = Number(sprintSummary.match(new RegExp(`^\\|\\s*${status}\\s*\\|\\s*(\\d+)`, "im"))?.[1]);
    const actual = sprints.filter((sprint) => sprint.status === status).length;
    if (recorded !== actual) issue(problems, "error", `ProjectState sprint count mismatch for ${status}: has ${Number.isNaN(recorded) ? "missing" : recorded}, sprint files have ${actual}`);
  }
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
    const pathOwner = Object.entries(config.ownership ?? {}).find(([, paths]) => isUnderAnyPath(file, paths || []))?.[0];
    const covering = active.filter((task) => pathCoveredByTask(file, [task]));
    if (pathOwner && covering.length && !covering.some((task) => task.owner === pathOwner)) {
      issue(problems, "error", `Changed file ${file} is owned by ${pathOwner}, but covering task owner differs`);
    }
  }
}

function checkLessons(root, problems) {
  const inbox = readText(path.join(root, "lead/LESSONS_INBOX.md"));
  for (const line of inbox.split(/\r?\n/)) {
    const m = line.match(/^\|\s*(L-\d{3})\s*\|.*\|\s*([^|]+)\s*\|\s*$/i);
    if (m && !["proposed", "verified", "promoted", "rejected"].includes(m[2].trim())) {
      issue(problems, "error", `${m[1]} has invalid lesson status: ${m[2].trim()}`);
    }
  }
}

function checkTestQueue(root, problems) {
  const queue = readText(path.join(root, "lead/TEST_QUEUE.md"));
  const seenPending = new Set();
  for (const line of queue.split(/\r?\n/)) {
    const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
    if (!/^TASK-\d{3}$/i.test(cols[0] || "")) continue;
    const status = cols[5];
    if (!["pending", "report_created", "waived", "closed"].includes(status)) issue(problems, "error", `${cols[0]} has invalid test queue status: ${status || "empty"}`);
    if (status === "pending" && seenPending.has(cols[0])) issue(problems, "error", `${cols[0]} has duplicate pending test queue rows`);
    if (status === "pending") seenPending.add(cols[0]);
  }
}

function checkAutopilot(root, config, tasks, problems) {
  const state = readJson(path.join(root, "lead/AUTOPILOT.json"));
  if (!state) return issue(problems, "error", "Missing or invalid lead/AUTOPILOT.json");
  if (!["idle", "running", "stopped", "blocked"].includes(state.status)) issue(problems, "error", `Invalid autopilot status: ${state.status || "empty"}`);
  if (config?.autopilot?.allowPush === true) issue(problems, "error", "autopilot.allowPush must be false; remote pushes require explicit user authorization");
  if (state.status === "running" && config?.autopilot?.enabled === false) issue(problems, "error", "Autopilot state is running while config disables autopilot");
  const planningState = readJson(path.join(root, "lead/PLANNING_STATE.json"));
  if (state.status === "running" && config?.planning?.requireInitialPlanChoice !== false && !planningState?.onboardingComplete) issue(problems, "error", "Autopilot is running before the initial planning gate is complete");
  if (state.stopRequested && state.status === "running") issue(problems, "warn", "Autopilot stop is requested; lead must stop before the next action");
  if (state.currentTask && !tasks.some((task) => task.id === state.currentTask)) issue(problems, "error", `Autopilot references missing task ${state.currentTask}`);
}

function checkPlanning(root, config, problems) {
  const state = readJson(path.join(root, "lead/PLANNING_STATE.json"));
  if (!state) return issue(problems, "error", "Missing or invalid lead/PLANNING_STATE.json");
  if (state.lastChoice && !["plan", "review", "expand", "update", "continue", "skip"].includes(state.lastChoice)) issue(problems, "error", `Invalid planning choice: ${state.lastChoice}`);
  if (!Number.isInteger(Number(state.planRevision)) || Number(state.planRevision) < 0) issue(problems, "error", `Invalid planning revision: ${state.planRevision}`);
  const paths = [config?.planning?.projectBrief || "docs/PROJECT_BRIEF.md", config?.architectureDoc || "docs/ARCHITECTURE.md", config?.designDoc || "docs/DEVELOPMENT_GUIDE.md", config?.planning?.planFile || "lead/PROJECT_PLAN.md"];
  for (const rel of paths) if (!fs.existsSync(path.isAbsolute(rel) ? rel : path.join(root, rel))) issue(problems, "error", `Planning document is missing: ${rel}`);
  const hasExecutionRecords = ["lead/tasks", "lead/sprints"].some((rel) => fs.existsSync(path.join(root, rel)) && fs.readdirSync(path.join(root, rel)).some((file) => /^(TASK|SPRINT)-\d{3}\.md$/i.test(file)));
  if (config?.planning?.requireInitialPlanChoice !== false && !state.onboardingComplete && hasExecutionRecords) issue(problems, "error", "Tasks/sprints exist while the initial planning gate is unresolved; run /lead-plan and record the user choice");
}

function checkDiagnostics(root, problems) {
  const state = readJson(path.join(root, "lead/diagnostics/DIAGNOSTICS_STATE.json"));
  if (!state) return issue(problems, "error", "Missing or invalid diagnostics state");
  if (!["idle", "running", "completed", "blocked"].includes(state.status)) issue(problems, "error", `Invalid diagnostics status: ${state.status || "empty"}`);
  const reportsDir = path.join(root, "lead/diagnostics/reports");
  const proposalsDir = path.join(root, "lead/diagnostics/proposals");
  const reports = fs.existsSync(reportsDir) ? fs.readdirSync(reportsDir).filter((file) => /^DIAG-\d{3}\.md$/i.test(file)).sort() : [];
  reports.forEach((file, index) => {
    const expected = `DIAG-${String(index + 1).padStart(3, "0")}`;
    const id = file.slice(0, -3).toUpperCase();
    if (id !== expected) issue(problems, "error", `Diagnostics IDs must be gap-free: expected ${expected}, found ${id}`);
    if (!fs.existsSync(path.join(proposalsDir, `${id}-MAINTENANCE.md`))) issue(problems, "error", `${id} is missing its maintenance proposal`);
  });
  if (Number(state.nextRun || 1) !== reports.length + 1 && !["running", "blocked"].includes(state.status)) issue(problems, "error", `Diagnostics nextRun must be ${reports.length + 1}, found ${state.nextRun}`);
  if (["running", "blocked"].includes(state.status) && !reports.includes(`${state.currentRun}.md`)) issue(problems, "error", `Active diagnostics run is missing report: ${state.currentRun || "none"}`);
  const history = Array.isArray(state.history) ? state.history : [];
  history.forEach((entry, index) => {
    const expected = `DIAG-${String(index + 1).padStart(3, "0")}`;
    if (entry.id !== expected) issue(problems, "error", `Diagnostics history must be gap-free: expected ${expected}, found ${entry.id || "empty"}`);
  });
}

function checkIdeation(root, problems) {
  const state = readJson(path.join(root, "lead/ideation/IDEATION_STATE.json"));
  if (!state) return issue(problems, "error", "Missing or invalid ideation state");
  if (!["idle", "running", "completed", "blocked"].includes(state.status)) issue(problems, "error", `Invalid ideation status: ${state.status || "empty"}`);
  const dir = path.join(root, "lead/ideation/research");
  const records = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => /^IDEA-\d{3}\.md$/i.test(file)).sort() : [];
  records.forEach((file, index) => {
    const expected = `IDEA-${String(index + 1).padStart(3, "0")}`;
    if (file.slice(0, -3).toUpperCase() !== expected) issue(problems, "error", `Ideation IDs must be gap-free: expected ${expected}, found ${file.slice(0, -3)}`);
  });
  if (Number(state.nextRun || 1) !== records.length + 1 && !["running", "blocked"].includes(state.status)) issue(problems, "error", `Ideation nextRun must be ${records.length + 1}, found ${state.nextRun}`);
  if (["running", "blocked"].includes(state.status) && !records.includes(`${state.currentRun}.md`)) issue(problems, "error", `Active ideation run is missing research record: ${state.currentRun || "none"}`);
  const history = Array.isArray(state.history) ? state.history : [];
  history.forEach((entry, index) => {
    const expected = `IDEA-${String(index + 1).padStart(3, "0")}`;
    if (entry.id !== expected) issue(problems, "error", `Ideation history must be gap-free: expected ${expected}, found ${entry.id || "empty"}`);
  });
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
  checkSprints(root, tasks, problems);
  if (config) checkGitPolicy(root, config, tasks, problems, args.skipGit);
  checkDiagnostics(root, problems);
  checkIdeation(root, problems);
  checkLessons(root, problems);
  checkTestQueue(root, problems);
  checkPlanning(root, config, problems);
  checkAutopilot(root, config, tasks, problems);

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
