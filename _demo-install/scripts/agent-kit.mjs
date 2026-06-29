#!/usr/bin/env node
/** Deterministic lifecycle helpers used by Agent-Setup slash commands. */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TASKS = path.join(ROOT, "lead", "tasks");
const SPRINTS = path.join(ROOT, "lead", "sprints");
const REPORTS = path.join(ROOT, "lead", "test-reports");
const AUTOPILOT = path.join(ROOT, "lead", "AUTOPILOT.json");
const PLANNING_STATE = path.join(ROOT, "lead", "PLANNING_STATE.json");
const DIAGNOSTICS = path.join(ROOT, "lead", "diagnostics");
const DIAGNOSTICS_STATE = path.join(DIAGNOSTICS, "DIAGNOSTICS_STATE.json");
const ERRORS = path.join(ROOT, "lead", "errors");
const ERROR_STATE = path.join(ERRORS, "ERROR_STATE.json");
const IDEATION = path.join(ROOT, "lead", "ideation");
const IDEATION_STATE = path.join(IDEATION, "IDEATION_STATE.json");
const VALID = new Set(["backlog", "ready", "in_progress", "review", "done", "cancelled"]);
const VALID_SPRINT = new Set(["planned", "active", "completed", "cancelled"]);
const VALID_SPRINT_TYPES = new Set(["delivery", "improvement", "refactor", "quality", "research", "maintenance", "hotfix"]);
const VALID_ERROR_STATUS = new Set(["reported", "triaged", "fix_in_progress", "resolved", "waived"]);

function fail(message) { console.error(`ERROR: ${message}`); process.exit(1); }
function read(file) { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } }
function write(file, text) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text, "utf8"); }
function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(temporary, file);
}
function today() { return new Date().toISOString().slice(0, 10); }
function stamp() { return new Date().toISOString().replace(/[:.]/g, "-"); }
function slug(text) { return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "item"; }
function arg(name, fallback = "") { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] ?? fallback : fallback; }
function taskFiles() { return fs.existsSync(TASKS) ? fs.readdirSync(TASKS).filter((f) => /^TASK-\d{3}\.md$/i.test(f)).sort() : []; }
function sprintFiles() { return fs.existsSync(SPRINTS) ? fs.readdirSync(SPRINTS).filter((f) => /^SPRINT-\d{3}\.md$/i.test(f)).sort() : []; }
function field(text, name) { return text.match(new RegExp(`\\|\\s*\\*\\*${name}\\*\\*\\s*\\|\\s*([^|]+?)\\s*\\|`, "i"))?.[1]?.replace(/^`|`$/g, "").trim() ?? ""; }
function replaceField(text, name, value) {
  const re = new RegExp(`(\\|\\s*\\*\\*${name}\\*\\*\\s*\\|)\\s*[^|]+?(\\s*\\|)`, "i");
  if (!re.test(text)) fail(`Record is missing field: ${name}`);
  return text.replace(re, `$1 \`${value}\` $2`);
}
function ensureFieldAfter(text, afterName, name, value) {
  if (new RegExp(`\\|\\s*\\*\\*${name}\\*\\*\\s*\\|`, "i").test(text)) return replaceField(text, name, value);
  const re = new RegExp(`(^\\|\\s*\\*\\*${afterName}\\*\\*\\s*\\|[^\\r\\n]+$)`, "im");
  if (!re.test(text)) fail(`Cannot insert ${name}; missing ${afterName}`);
  return text.replace(re, `$1\n| **${name}** | \`${value}\` |`);
}
function getSprint(id) {
  const normalized = String(id).toUpperCase();
  if (!/^SPRINT-\d{3}$/.test(normalized)) fail(`Invalid sprint id: ${id}`);
  const file = path.join(SPRINTS, `${normalized}.md`);
  if (!fs.existsSync(file)) fail(`Sprint not found: ${normalized}`);
  return { id: normalized, file, text: read(file) };
}
function getTask(id) {
  const normalized = String(id).toUpperCase();
  if (!/^TASK-\d{3}$/.test(normalized)) fail(`Invalid task id: ${id}`);
  const file = path.join(TASKS, `${normalized}.md`);
  if (!fs.existsSync(file)) fail(`Task not found: ${normalized}`);
  return { id: normalized, file, text: read(file) };
}
function appendLog(text, agent, entry) {
  const row = `| ${new Date().toISOString()} | ${agent} | ${entry.replace(/\|/g, "\\|")} |`;
  const marker = "|-----------|-------|-------|";
  return text.includes(marker) ? text.replace(marker, `${marker}\n${row}`) : `${text.trim()}\n\n${row}\n`;
}
function appendDecision(decision, rationale, reference) {
  const file = path.join(ROOT, "lead", "DecisionLog.md");
  let text = read(file);
  if (!text) return;
  const numbers = [...text.matchAll(/^\|\s*D-(\d{3})\s*\|/gm)].map((match) => Number(match[1]));
  const id = `D-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
  const row = `| ${id} | ${today()} | ${decision.replace(/\|/g, "\\|")} | ${rationale.replace(/\|/g, "\\|")} | ${reference} |`;
  const marker = "|----|------|----------|-----------|-------------|";
  text = text.includes(marker) ? text.replace(marker, `${marker}\n${row}`) : `${text.trim()}\n${row}\n`;
  write(file, text);
}
function updateTestQueue(taskId, status, note) {
  const file = path.join(ROOT, "lead", "TEST_QUEUE.md");
  if (!fs.existsSync(file)) return;
  const text = read(file);
  const lines = text.split(/\r?\n/);
  let changed = false;
  const updated = lines.map((line) => {
    if (!new RegExp(`^\\|\\s*${taskId}\\s*\\|`, "i").test(line) || !/\|\s*pending\s*\|\s*$/i.test(line)) return line;
    changed = true;
    const cols = line.split("|");
    cols[5] = ` ${note} `;
    cols[6] = ` ${status} `;
    return cols.join("|");
  });
  if (changed) write(file, updated.join("\n"));
}
function syncProjectState() {
  const file = path.join(ROOT, "lead", "ProjectState.md");
  let text = read(file);
  if (!text) return;
  const tasks = taskFiles().map((name) => {
    const taskText = read(path.join(TASKS, name));
    return { id: name.slice(0, -3), status: field(taskText, "Status") };
  });
  for (const status of VALID) {
    const count = tasks.filter((task) => task.status === status).length;
    const re = new RegExp(`(^\\|\\s*${status}\\s*\\|)\\s*\\d+(\\s*\\|)`, "im");
    if (re.test(text)) text = text.replace(re, `$1 ${count}$2`);
  }
  const ready = taskRecords().filter((task) => task.status === "ready").sort((a, b) => a.sprint.localeCompare(b.sprint) || a.order - b.order).map((task) => task.id).join(", ") || "(none)";
  text = text.replace(/\*\*Next ready tasks:\*\*[^\r\n]*/i, `**Next ready tasks:** ${ready}`);
  text = text.replace(/\*\*Last updated:\*\*[^\r\n]*/i, `**Last updated:** ${today()}`);
  const sprints = sprintFiles().map((name) => ({ id: name.slice(0, -3), status: field(read(path.join(SPRINTS, name)), "Status") }));
  for (const status of VALID_SPRINT) {
    const count = sprints.filter((sprint) => sprint.status === status).length;
    const section = text.match(/## Sprint summary[\s\S]*?(?=\n---|\n## |$)/i)?.[0] ?? "";
    const updated = section.replace(new RegExp(`(^\\|\\s*${status}\\s*\\|)\\s*\\d+(\\s*\\|)`, "im"), `$1 ${count}$2`);
    if (section && updated !== section) text = text.replace(section, updated);
  }
  const current = sprints.find((sprint) => sprint.status === "active")?.id || "none";
  const nextSprint = `SPRINT-${String(Math.max(0, ...sprints.map((sprint) => Number(sprint.id.slice(-3)))) + 1).padStart(3, "0")}`;
  text = text.replace(/\*\*Current sprint:\*\*[^\r\n]*/i, `**Current sprint:** ${current}`);
  text = text.replace(/\*\*Next sprint:\*\*[^\r\n]*/i, `**Next sprint:** ${nextSprint}`);
  text = text.replace(/(^\|\s*Current sprint\s*\|)\s*[^|]+(\|)/im, `$1 ${current} $2`);
  write(file, text);
}
function taskRecords() {
  return taskFiles().map((name) => {
    const file = path.join(TASKS, name);
    const text = read(file);
    return { id: name.slice(0, -3), file, text, sprint: field(text, "Sprint"), order: Number(field(text, "Sprint order")), status: field(text, "Status"), owner: field(text, "Owner"), goal: text.match(/## Goal\s*([\s\S]*?)(?=\n---|\n## )/i)?.[1]?.trim().replace(/\r?\n/g, " ") ?? "", blockedBy: field(text, "Blocked by") };
  });
}
function syncSprintTasks(sprintId) {
  const sprint = getSprint(sprintId);
  const rows = taskRecords().filter((task) => task.sprint === sprint.id).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const table = [
    "| Order | Task | Status | Owner | Goal | Depends on |",
    "|-------|------|--------|-------|------|------------|",
    ...(rows.length ? rows.map((task) => `| ${task.order} | ${task.id} | ${task.status} | ${task.owner} | ${task.goal.replace(/\|/g, "\\|")} | ${task.blockedBy || "—"} |`) : ["| — | — | — | — | — | — |"]),
  ].join("\n");
  const text = sprint.text.replace(/<!-- SPRINT_TASKS_START -->[\s\S]*?<!-- SPRINT_TASKS_END -->/, `<!-- SPRINT_TASKS_START -->\n${table}\n<!-- SPRINT_TASKS_END -->`);
  write(sprint.file, text);
}
function syncSprintRegistry() {
  const records = sprintFiles().map((name) => {
    const text = read(path.join(SPRINTS, name));
    return { id: name.slice(0, -3), sequence: Number(field(text, "Sequence")), status: field(text, "Status"), type: field(text, "Type"), source: field(text, "Source"), goal: text.match(/## Goal\s*([\s\S]*?)(?=\n## |\n---)/i)?.[1]?.trim().replace(/\r?\n/g, " ") ?? "" };
  }).sort((a, b) => a.sequence - b.sequence);
  const file = path.join(ROOT, "lead", "SPRINTS.md");
  let text = read(file);
  if (!text) return;
  const rows = records.length ? records.map((sprint) => `| ${sprint.sequence} | ${sprint.id} | ${sprint.status} | ${sprint.type} | ${sprint.source} | ${sprint.goal.replace(/\|/g, "\\|")} |`) : ["| — | — | — | — | — | — |"];
  const table = ["| Sequence | Sprint | Status | Type | Source | Goal |", "|----------|--------|--------|------|--------|------|", ...rows].join("\n");
  const current = records.find((sprint) => sprint.status === "active")?.id || "none";
  const next = `SPRINT-${String(Math.max(0, ...records.map((sprint) => sprint.sequence)) + 1).padStart(3, "0")}`;
  text = text.replace(/<!-- SPRINT_REGISTRY_START -->[\s\S]*?<!-- SPRINT_REGISTRY_END -->/, `<!-- SPRINT_REGISTRY_START -->\n${table}\n<!-- SPRINT_REGISTRY_END -->`);
  text = text.replace(/\*\*Current sprint:\*\*[^\r\n]*/i, `**Current sprint:** ${current}`);
  text = text.replace(/\*\*Next sprint id:\*\*[^\r\n]*/i, `**Next sprint id:** ${next}`);
  text = text.replace(/\*\*Last synchronized:\*\*[^\r\n]*/i, `**Last synchronized:** ${today()}`);
  write(file, text);
  syncProjectState();
}
function planItems() {
  const file = path.join(ROOT, "lead", "PROJECT_PLAN.md");
  return read(file).split(/\r?\n/).map((line) => {
    const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
    if (!/^\d+$/.test(cols[0] || "") || !/^PLAN-\d{3}$/i.test(cols[1] || "")) return null;
    return { order: Number(cols[0]), id: cols[1].toUpperCase(), outcome: cols[2], status: cols[3], targetSprint: cols[4], line };
  }).filter(Boolean).sort((a, b) => a.order - b.order);
}
function projectConfig() {
  try { return JSON.parse(read(path.join(ROOT, "agent-project.config.json"))); } catch { return {}; }
}
function planningState() {
  try { return JSON.parse(read(PLANNING_STATE)); } catch { return { version: 1, onboardingComplete: false, planRevision: 0 }; }
}
function diagnosticsState() {
  try { return JSON.parse(read(DIAGNOSTICS_STATE)); } catch { return { version: 1, status: "idle", nextRun: 1, currentRun: null, history: [], coverage: {} }; }
}
function errorState() {
  try { return JSON.parse(read(ERROR_STATE)); } catch { return { version: 1, nextId: 1, openCount: 0, history: [] }; }
}
function errorId(number) { return `ERR-${String(number).padStart(3, "0")}`; }
function errorReportFile(id) { return path.join(ERRORS, "reports", `${id}.md`); }
function updateErrorQueue(errorIdValue, fields = {}) {
  const file = path.join(ERRORS, "ERROR_QUEUE.md");
  if (!fs.existsSync(file)) return;
  const text = read(file);
  const lines = text.split(/\r?\n/);
  const rowRe = new RegExp(`^\\|\\s*${errorIdValue}\\s*\\|`, "i");
  const hasRow = lines.some((line) => rowRe.test(line));
  const row = `| ${errorIdValue} | ${fields.reported || today()} | ${fields.severity || "P1"} | ${(fields.summary || "—").replace(/\|/g, "\\|")} | ${fields.fixTask || "—"} | ${fields.queueStatus || "reported"} |`;
  const updated = hasRow
    ? lines.map((line) => (rowRe.test(line) ? row : line))
    : (() => {
        const marker = "| — | — | — | — | — | — |";
        const index = lines.findIndex((line) => line.trim() === marker);
        if (index >= 0) lines[index] = row;
        else lines.push(row);
        return lines;
      })();
  write(file, updated.join("\n"));
  const state = errorState();
  const open = updated.filter((line) => /^\|\s*ERR-\d{3}/i.test(line) && !/\|\s*(resolved|waived)\s*\|\s*$/i.test(line)).length;
  state.openCount = open;
  writeJsonAtomic(ERROR_STATE, state);
}
function syncErrorOpenCount() {
  const file = path.join(ERRORS, "ERROR_QUEUE.md");
  if (!fs.existsSync(file)) return;
  const open = read(file).split(/\r?\n/).filter((line) => /^\|\s*ERR-\d{3}/i.test(line) && !/\|\s*(resolved|waived)\s*\|\s*$/i.test(line)).length;
  const state = errorState();
  state.openCount = open;
  writeJsonAtomic(ERROR_STATE, state);
}
function errorStatus() {
  const state = errorState();
  const queue = read(path.join(ERRORS, "ERROR_QUEUE.md"));
  const open = queue.split(/\r?\n/).filter((line) => /^\|\s*ERR-\d{3}/i.test(line) && !/\|\s*(resolved|waived)\s*\|\s*$/i.test(line)).map((line) => {
    const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
    return { id: cols[0], reported: cols[1], severity: cols[2], summary: cols[3], fixTask: cols[4], queueStatus: cols[5] };
  });
  console.log(JSON.stringify({ state, open, reports: fs.existsSync(path.join(ERRORS, "reports")) ? fs.readdirSync(path.join(ERRORS, "reports")).filter((name) => /^ERR-\d{3}\.md$/i.test(name)).sort() : [] }, null, 2));
}
function errorReport() {
  const summary = arg("summary");
  const severity = arg("severity", "P1").toUpperCase();
  const environment = arg("environment", "—");
  const reporter = arg("reporter", "user");
  if (!summary) fail("--summary is required");
  if (!["P0", "P1", "P2"].includes(severity)) fail("--severity must be P0, P1, or P2");
  const state = errorState();
  const id = errorId(Number(state.nextId || 1));
  let report = read(path.join(ERRORS, "reports", "_TEMPLATE.md"));
  if (!report) fail("Missing lead/errors/reports/_TEMPLATE.md");
  report = report.replaceAll("ERR-XXX", id).replaceAll("YYYY-MM-DD", today()).replace("One-line description of the failure.", summary).replace("| **Severity** | `P1` |", `| **Severity** | \`${severity}\` |`).replace("| **Environment** | `—` |", `| **Environment** | \`${environment}\` |`).replace("| **Reporter** | `—` |", `| **Reporter** | \`${reporter}\` |`);
  write(errorReportFile(id), report);
  updateErrorQueue(id, { reported: today(), severity, summary, fixTask: "—", queueStatus: "reported" });
  state.history = [...(state.history || []), { id, summary, severity, reportedAt: new Date().toISOString(), report: path.relative(ROOT, errorReportFile(id)).replace(/\\/g, "/") }];
  state.nextId = Number(id.slice(-3)) + 1;
  writeJsonAtomic(ERROR_STATE, state);
  console.log(JSON.stringify({ id, summary, severity, report: path.relative(ROOT, errorReportFile(id)).replace(/\\/g, "/") }, null, 2));
}
function getErrorReport(id) {
  const normalized = String(id).toUpperCase();
  if (!/^ERR-\d{3}$/.test(normalized)) fail(`Invalid error id: ${id}`);
  const file = errorReportFile(normalized);
  if (!fs.existsSync(file)) fail(`Error report not found: ${normalized}`);
  return { id: normalized, file, text: read(file) };
}
function activateSprintForError(sprintId) {
  const sprint = getSprint(sprintId);
  const status = field(sprint.text, "Status");
  if (status === "active") return sprint;
  const sequence = Number(field(sprint.text, "Sequence"));
  const records = sprintFiles().map((name) => { const text = read(path.join(SPRINTS, name)); return { id: name.slice(0, -3), status: field(text, "Status"), sequence: Number(field(text, "Sequence")), type: field(text, "Type"), source: field(text, "Source") }; });
  const other = records.find((record) => record.status === "active" && record.id !== sprint.id);
  if (other) fail(`${other.id} is already active; use /error-fix with --sprint ${other.id} to inject the fix task`);
  const sprintType = field(sprint.text, "Type");
  const sprintSource = field(sprint.text, "Source");
  const isHotfix = sprintType === "hotfix" && sprintSource === "error";
  if (!isHotfix) {
    const earlier = records.find((record) => record.sequence < sequence && !["completed", "cancelled"].includes(record.status));
    if (earlier) fail(`${earlier.id} must be completed or cancelled before ${sprint.id} starts`);
  }
  if (!taskRecords().some((task) => task.sprint === sprint.id)) fail(`${sprint.id} has no groomed tasks`);
  let text = replaceField(sprint.text, "Status", "active");
  if (field(text, "Started") === "—") text = replaceField(text, "Started", today());
  write(sprint.file, text);
  syncSprintRegistry();
  return getSprint(sprintId);
}
function createTaskInSprint({ sprintId, title, owner, priority, status, source, testLevel, goal, blockedBy, blocks, skipGate = false }) {
  if (!skipGate) requirePlanningGate("create a task");
  const sprint = getSprint(sprintId);
  const sprintStatusValue = field(sprint.text, "Status");
  if (!["planned", "active"].includes(sprintStatusValue)) fail(`${sprint.id} does not accept new tasks while ${sprintStatusValue}`);
  const sprintOrder = Math.max(0, ...taskRecords().filter((task) => task.sprint === sprint.id).map((task) => task.order || 0)) + 1;
  const next = Math.max(0, ...taskFiles().map((f) => Number(f.match(/\d{3}/)[0]))) + 1;
  const id = `TASK-${String(next).padStart(3, "0")}`;
  let text = read(path.join(TASKS, "_TEMPLATE.md"));
  if (!text) fail("Missing lead/tasks/_TEMPLATE.md");
  text = text.replace("TASK-XXX: Title", `${id}: ${title}`);
  text = replaceField(text, "Status", status);
  text = replaceField(text, "Sprint", sprint.id);
  text = replaceField(text, "Sprint order", String(sprintOrder));
  text = replaceField(text, "Source", source || sprint.id);
  text = replaceField(text, "Owner", owner);
  text = replaceField(text, "Priority", priority);
  text = replaceField(text, "Test level", testLevel || "unit");
  text = replaceField(text, "Blocked by", blockedBy || "—");
  text = replaceField(text, "Blocks", blocks || "—");
  text = replaceField(text, "Created", today());
  text = text.replace("One sentence outcome.", goal || title);
  text = text.replace("| YYYY-MM-DD | lead | Task created |", `| ${new Date().toISOString()} | lead | Task created from ${source || sprint.id} |`);
  write(path.join(TASKS, `${id}.md`), text);
  syncSprintTasks(sprint.id);
  syncProjectState();
  return { id, sprintId: sprint.id, order: sprintOrder };
}
function moveTaskToPosition(taskId, position) {
  const task = getTask(taskId);
  const sprintId = field(task.text, "Sprint");
  const sprint = getSprint(sprintId);
  if (!["planned", "active"].includes(field(sprint.text, "Status"))) fail(`Cannot reorder tasks in ${sprintId} while ${field(sprint.text, "Status")}`);
  const records = taskRecords().filter((record) => record.sprint === sprintId).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  if (!Number.isInteger(position) || position < 1 || position > records.length) fail(`--position must be between 1 and ${records.length}`);
  const reordered = records.filter((record) => record.id !== task.id);
  reordered.splice(position - 1, 0, records.find((record) => record.id === task.id));
  const positions = new Map(reordered.map((record, index) => [record.id, index + 1]));
  for (const record of reordered) {
    const dependencies = (record.blockedBy.match(/TASK-\d{3}/gi) || []).map((id) => id.toUpperCase());
    for (const dependency of dependencies) {
      if (positions.has(dependency) && positions.get(dependency) >= positions.get(record.id)) fail(`Reorder would place dependency ${dependency} after ${record.id}`);
    }
  }
  reordered.forEach((record, index) => write(record.file, replaceField(read(record.file), "Sprint order", String(index + 1))));
  syncSprintTasks(sprintId);
}
function resolveErrorSprint(errorIdValue, title) {
  const explicit = arg("sprint");
  if (explicit) return getSprint(explicit).id;
  const records = sprintFiles().map((name) => { const text = read(path.join(SPRINTS, name)); return { id: name.slice(0, -3), status: field(text, "Status") }; });
  const active = records.find((record) => record.status === "active");
  if (active) return active.id;
  const reportRel = path.relative(ROOT, errorReportFile(errorIdValue)).replace(/\\/g, "/");
  sprintNew({ title: arg("sprint-title", `Hotfix: ${title}`), goal: arg("sprint-goal", `Resolve ${errorIdValue} and restore expected behavior`), type: "hotfix", source: "error", sourceRef: reportRel, skipPlanningGate: true, skipOrderingChecks: true });
  const created = sprintFiles().map((name) => name.slice(0, -3)).sort().at(-1);
  return created;
}
function errorFix() {
  const error = getErrorReport(arg("id"));
  const existingTask = field(error.text, "Fix task");
  if (existingTask && existingTask !== "—") fail(`${error.id} already has fix task ${existingTask}`);
  const title = arg("title");
  const owner = arg("owner", "unassigned");
  if (!title) fail("--title is required");
  const severity = field(error.text, "Severity") || "P1";
  const sprintId = resolveErrorSprint(error.id, title);
  const created = createTaskInSprint({
    sprintId,
    title,
    owner,
    priority: severity,
    status: owner === "unassigned" ? "backlog" : "ready",
    source: error.id,
    testLevel: arg("test-level", "unit"),
    goal: arg("goal", `Fix ${error.id}: ${title}`),
    skipGate: true,
  });
  const position = Number(arg("position", "1"));
  const records = taskRecords().filter((record) => record.sprint === sprintId);
  if (position >= 1 && position <= records.length && created.order !== position) moveTaskToPosition(created.id, position);
  let report = replaceField(error.text, "Status", "triaged");
  report = replaceField(report, "Fix task", created.id);
  write(error.file, report);
  const summary = report.match(/## Summary\s*([\s\S]*?)(?=\n---|\n## )/i)?.[1]?.trim().replace(/\r?\n/g, " ") || title;
  updateErrorQueue(error.id, { reported: field(error.text, "Reported"), severity, summary, fixTask: created.id, queueStatus: "task_created" });
  const sprint = getSprint(sprintId);
  if (field(sprint.text, "Status") !== "active") activateSprintForError(sprintId);
  return { errorId: error.id, taskId: created.id, sprintId, position, owner, readyToDelegate: owner !== "unassigned" };
}
function errorDelegate() {
  const error = getErrorReport(arg("id"));
  let taskId = field(error.text, "Fix task");
  let created = false;
  if (!taskId || taskId === "—") {
    if (!arg("title")) fail("--title is required when no fix task exists yet");
    ({ taskId } = errorFix());
    created = true;
    error.text = read(error.file);
  } else {
    taskId = taskId.toUpperCase();
  }
  const owner = arg("owner", field(getTask(taskId).text, "Owner"));
  if (owner === "unassigned") fail("Specify --owner before delegation");
  const task = getTask(taskId);
  const currentStatus = field(task.text, "Status");
  if (!["ready", "backlog"].includes(currentStatus)) fail(`Task ${taskId} is ${currentStatus}; cannot delegate`);
  let taskText = task.text;
  if (currentStatus === "backlog") {
    taskText = replaceField(taskText, "Status", "ready");
    taskText = replaceField(taskText, "Owner", owner);
    write(task.file, taskText);
  }
  const old = field(taskText, "Status");
  taskText = replaceField(taskText, "Status", "in_progress");
  taskText = appendLog(taskText, "lead", `delegated to ${owner} for ${error.id}`);
  write(task.file, taskText);
  syncProjectState();
  syncSprintTasks(field(taskText, "Sprint"));
  let report = replaceField(read(error.file), "Status", "fix_in_progress");
  write(error.file, report);
  updateErrorQueue(error.id, { reported: field(report, "Reported"), severity: field(report, "Severity"), summary: report.match(/## Summary\s*([\s\S]*?)(?=\n---|\n## )/i)?.[1]?.trim().replace(/\r?\n/g, " ") || taskId, fixTask: taskId, queueStatus: "in_progress" });
  console.log(JSON.stringify({ errorId: error.id, taskId, sprintId: field(taskText, "Sprint"), owner, created, status: `${old} -> in_progress`, delegate: `Use the ${owner} subagent to complete ${taskId}.` }, null, 2));
}
function errorWaive() {
  const error = getErrorReport(arg("id"));
  const reason = arg("reason", "waived by lead");
  let report = replaceField(error.text, "Status", "waived");
  report = replaceField(report, "Resolved", today());
  write(error.file, report);
  updateErrorQueue(error.id, { reported: field(error.text, "Reported"), severity: field(error.text, "Severity"), summary: report.match(/## Summary\s*([\s\S]*?)(?=\n---|\n## )/i)?.[1]?.trim().replace(/\r?\n/g, " ") || error.id, fixTask: field(error.text, "Fix task"), queueStatus: "waived" });
  appendDecision(`Waive ${error.id}`, reason, error.id);
  console.log(JSON.stringify({ errorId: error.id, status: "waived", reason }, null, 2));
}
function resolveLinkedError(taskId, taskText) {
  const source = field(taskText, "Source");
  if (!/^ERR-\d{3}$/i.test(source)) return;
  const error = getErrorReport(source);
  let report = replaceField(error.text, "Status", "resolved");
  report = replaceField(report, "Resolved", today());
  write(error.file, report);
  updateErrorQueue(error.id, { reported: field(error.text, "Reported"), severity: field(error.text, "Severity"), summary: report.match(/## Summary\s*([\s\S]*?)(?=\n---|\n## )/i)?.[1]?.trim().replace(/\r?\n/g, " ") || taskId, fixTask: taskId, queueStatus: "resolved" });
}
function ideationState() {
  try { return JSON.parse(read(IDEATION_STATE)); } catch { return { version: 1, status: "idle", nextRun: 1, currentRun: null, history: [] }; }
}
function ideaId(number) { return `IDEA-${String(number).padStart(3, "0")}`; }
function ideaResearchFile(id) { return path.join(IDEATION, "research", `${id}.md`); }
function hasDeliveryRecords() { return taskFiles().length > 0 || sprintFiles().length > 0; }
function ideationEligibility() {
  const planning = planningReadiness();
  const eligible = planning.readiness !== "existing" && !hasDeliveryRecords();
  return { eligible, reason: eligible ? "No substantive project plan or delivery records exist" : planning.readiness === "existing" ? "A substantive plan already exists; use the Lead planning review flow" : "Delivery records already exist; ideation cannot rewrite an active project", planning, hasDeliveryRecords: hasDeliveryRecords() };
}
function ideationStatus() {
  console.log(JSON.stringify({ state: ideationState(), eligibility: ideationEligibility() }, null, 2));
}
function ideationStart() {
  const eligibility = ideationEligibility();
  if (!eligibility.eligible) fail(eligibility.reason);
  const state = ideationState();
  if (state.status === "running") {
    console.log(JSON.stringify({ id: state.currentRun, resumed: true, prompt: state.prompt, research: path.relative(ROOT, ideaResearchFile(state.currentRun)).replace(/\\/g, "/") }, null, 2));
    return;
  }
  if (state.status === "blocked" && state.currentRun && fs.existsSync(ideaResearchFile(state.currentRun))) {
    state.status = "running";
    state.blocker = null;
    state.resumedAt = new Date().toISOString();
    writeJsonAtomic(IDEATION_STATE, state);
    console.log(JSON.stringify({ id: state.currentRun, resumed: true, prompt: state.prompt, research: path.relative(ROOT, ideaResearchFile(state.currentRun)).replace(/\\/g, "/") }, null, 2));
    return;
  }
  const prompt = arg("prompt");
  if (!prompt) fail("--prompt is required");
  const id = ideaId(Number(state.nextRun || 1));
  let research = read(path.join(IDEATION, "research", "_TEMPLATE.md"));
  if (!research) fail("Missing ideation research template");
  research = research.replaceAll("IDEA-XXX", id).replace("YYYY-MM-DD", today()).replace("USER_PROMPT", prompt);
  write(ideaResearchFile(id), research);
  state.status = "running";
  state.currentRun = id;
  state.prompt = prompt;
  state.startedAt = new Date().toISOString();
  state.blocker = null;
  writeJsonAtomic(IDEATION_STATE, state);
  console.log(JSON.stringify({ id, prompt, research: path.relative(ROOT, ideaResearchFile(id)).replace(/\\/g, "/") }, null, 2));
}
function ideationComplete() {
  const state = ideationState();
  const id = arg("id", state.currentRun || "").toUpperCase();
  if (state.status !== "running" || id !== state.currentRun) fail(`Ideation run ${id || "(none)"} is not active`);
  const selected = arg("selected");
  if (!selected) fail("--selected is required");
  const researchFile = ideaResearchFile(id);
  let research = read(researchFile);
  if (!research) fail(`Missing research record for ${id}`);
  const urls = (research.match(/https?:\/\/[^\s)>|]+/g) || []).filter((url) => !/example\.com/i.test(url));
  if (urls.length < 2) fail(`${id} requires at least two cited web sources before completion`);
  if (/\|\s*OPTION-\d+\s*\|/i.test(research) || /—/i.test(research.match(/## Recommendation[\s\S]*?(?=\n## |$)/i)?.[0] || "")) fail(`${id} still contains incomplete option/recommendation placeholders`);
  if (hasDeliveryRecords()) fail("Ideation cannot complete after sprint/task delivery records have been created");
  const readiness = planningReadiness();
  if (!Object.values(readiness.documents).every((document) => document.complete)) fail("All four canonical planning documents must be substantive before ideation completion");
  research = research.replace("**Status:** `researching`", "**Status:** `completed`").replace("**Selected concept:** —", `**Selected concept:** ${selected}`);
  write(researchFile, research);
  const completedAt = new Date().toISOString();
  const entry = { id, prompt: state.prompt, selected, completedAt, research: path.relative(ROOT, researchFile).replace(/\\/g, "/") };
  state.history = [...(state.history || []), entry];
  state.status = "completed";
  state.currentRun = null;
  state.completedAt = completedAt;
  state.nextRun = Number(id.slice(-3)) + 1;
  writeJsonAtomic(IDEATION_STATE, state);
  const planning = planningState();
  planning.onboardingComplete = false;
  planning.lastChoice = null;
  planning.notes = `${id} produced an initial plan; Lead review is required`;
  writeJsonAtomic(PLANNING_STATE, planning);
  console.log(JSON.stringify({ ...entry, leadHandoff: "Open @lead-session and review/expand/update/continue the generated plan via /lead-plan" }, null, 2));
}
function ideationBlock() {
  const state = ideationState();
  if (state.status !== "running") fail("No ideation run is active");
  state.status = "blocked";
  state.blocker = arg("reason", "user decision or evidence required");
  state.blockedAt = new Date().toISOString();
  writeJsonAtomic(IDEATION_STATE, state);
  console.log(JSON.stringify(state, null, 2));
}
function diagnosticId(number) { return `DIAG-${String(number).padStart(3, "0")}`; }
function repositoryBaseline(previousCommit = null) {
  const head = spawnSync("git", ["-C", ROOT, "rev-parse", "HEAD"], { encoding: "utf8", shell: false });
  const status = spawnSync("git", ["-C", ROOT, "status", "--porcelain"], { encoding: "utf8", shell: false });
  const files = status.status === 0 ? status.stdout.split(/\r?\n/).filter(Boolean).map((line) => line.slice(3).split(" -> ").pop().replace(/^"|"$/g, "")).sort() : [];
  const commit = head.status === 0 ? head.stdout.trim() : null;
  const diff = previousCommit && commit && previousCommit !== commit
    ? spawnSync("git", ["-C", ROOT, "diff", "--name-only", previousCommit, commit], { encoding: "utf8", shell: false })
    : null;
  const committedChanges = diff?.status === 0 ? diff.stdout.split(/\r?\n/).filter(Boolean) : [];
  const changedSincePrevious = [...new Set([...committedChanges, ...files])].sort();
  const fingerprint = crypto.createHash("sha256").update(`${commit || "no-head"}\n${files.join("\n")}`).digest("hex").slice(0, 16);
  return { commit, dirtyFiles: files, changedSincePrevious, fingerprint };
}
function diagnosticReportFile(id) { return path.join(DIAGNOSTICS, "reports", `${id}.md`); }
function diagnosticProposalFile(id) { return path.join(DIAGNOSTICS, "proposals", `${id}-MAINTENANCE.md`); }
function diagnosticsStatus() {
  const state = diagnosticsState();
  const previous = state.history.at(-1) || null;
  console.log(JSON.stringify({ state, currentBaseline: repositoryBaseline(previous?.baseline?.commit), latestReport: previous }, null, 2));
}
function diagnosticsStart() {
  const state = diagnosticsState();
  if (state.status === "running") fail(`${state.currentRun} is already running`);
  if (state.status === "blocked" && state.currentRun && fs.existsSync(diagnosticReportFile(state.currentRun))) {
    state.status = "running";
    state.blocker = null;
    state.resumedAt = new Date().toISOString();
    writeJsonAtomic(DIAGNOSTICS_STATE, state);
    console.log(JSON.stringify({ id: state.currentRun, resumed: true, report: path.relative(ROOT, diagnosticReportFile(state.currentRun)).replace(/\\/g, "/") }, null, 2));
    return;
  }
  const number = Number(state.nextRun || 1);
  const id = diagnosticId(number);
  const previous = state.history.at(-1) || null;
  const baseline = repositoryBaseline(previous?.baseline?.commit);
  let report = read(path.join(DIAGNOSTICS, "reports", "_TEMPLATE.md"));
  let proposal = read(path.join(DIAGNOSTICS, "proposals", "_TEMPLATE.md"));
  if (!report || !proposal) fail("Missing diagnostics report/proposal templates");
  report = report.replaceAll("DIAG-XXX", id).replace("YYYY-MM-DD", today()).replace("PREVIOUS_RUN", previous?.id || "none").replace("BASELINE_FINGERPRINT", baseline.fingerprint).replace("BASELINE_COMMIT", baseline.commit || "unavailable");
  proposal = proposal.replaceAll("DIAG-XXX", id).replace("YYYY-MM-DD", today());
  write(diagnosticReportFile(id), report);
  write(diagnosticProposalFile(id), proposal);
  state.status = "running";
  state.currentRun = id;
  state.startedAt = new Date().toISOString();
  state.previousRun = previous?.id || null;
  state.baseline = baseline;
  state.blocker = null;
  writeJsonAtomic(DIAGNOSTICS_STATE, state);
  console.log(JSON.stringify({ id, report: path.relative(ROOT, diagnosticReportFile(id)).replace(/\\/g, "/"), proposal: path.relative(ROOT, diagnosticProposalFile(id)).replace(/\\/g, "/"), previousRun: state.previousRun, baseline }, null, 2));
}
function diagnosticsComplete() {
  const state = diagnosticsState();
  const id = (arg("id", state.currentRun || "")).toUpperCase();
  if (state.status !== "running" || id !== state.currentRun) fail(`Diagnostics run ${id || "(none)"} is not active`);
  const reportFile = diagnosticReportFile(id);
  const proposalFile = diagnosticProposalFile(id);
  let report = read(reportFile);
  let proposal = read(proposalFile);
  if (!report || !proposal) fail(`Missing report or proposal for ${id}`);
  const summary = arg("summary");
  const areas = arg("areas").split(",").map((value) => value.trim()).filter(Boolean);
  if (!summary || !areas.length) fail("--summary and comma-separated --areas are required");
  if (/\|\s*FINDING-XXX\s*\|/i.test(report)) fail(`Replace the placeholder finding row in ${path.relative(ROOT, reportFile)} before completion`);
  report = report.replace("**Run status:** `running`", "**Run status:** `completed`").replace("**Executive summary:** —", `**Executive summary:** ${summary}`);
  proposal = proposal.replace("**Proposal status:** `draft`", "**Proposal status:** `ready_for_user_review`");
  write(reportFile, report);
  write(proposalFile, proposal);
  const completedAt = new Date().toISOString();
  const entry = { id, completedAt, baseline: state.baseline, coverage: areas, report: path.relative(ROOT, reportFile).replace(/\\/g, "/"), proposal: path.relative(ROOT, proposalFile).replace(/\\/g, "/"), summary };
  state.history = [...(state.history || []), entry];
  state.coverage ||= {};
  for (const area of areas) state.coverage[area] = { lastRun: id, reviewedAt: completedAt };
  state.status = "completed";
  state.currentRun = null;
  state.completedAt = completedAt;
  state.nextRun = Number(id.slice(-3)) + 1;
  writeJsonAtomic(DIAGNOSTICS_STATE, state);
  console.log(JSON.stringify(entry, null, 2));
}
function diagnosticsBlock() {
  const state = diagnosticsState();
  if (state.status !== "running") fail("No diagnostics run is active");
  state.status = "blocked";
  state.blocker = arg("reason", "unspecified blocker");
  state.blockedAt = new Date().toISOString();
  writeJsonAtomic(DIAGNOSTICS_STATE, state);
  console.log(JSON.stringify(state, null, 2));
}
function planningDocument(pathValue, templateSignals = []) {
  const file = path.isAbsolute(pathValue) ? pathValue : path.join(ROOT, pathValue);
  const text = read(file);
  const explicit = text.match(/\*\*Planning status:\*\*\s*`([^`]+)`/i)?.[1]?.toLowerCase();
  const placeholder = templateSignals.some((signal) => text.includes(signal));
  const substantial = text.trim().length >= 500;
  return { path: pathValue, exists: Boolean(text), explicitStatus: explicit || null, complete: Boolean(text) && !placeholder && (explicit ? !["draft", "missing"].includes(explicit) : substantial), placeholder };
}
function planningReadiness() {
  const config = projectConfig();
  const planning = config.planning || {};
  const brief = planningDocument(planning.projectBrief || "docs/PROJECT_BRIEF.md", ["What problem should this project solve?", "Define the smallest meaningful outcome."]);
  const architecture = planningDocument(config.architectureDoc || "docs/ARCHITECTURE.md", ["<feature-or-domain>", "Describe users, external systems"]);
  const development = planningDocument(config.designDoc || "docs/DEVELOPMENT_GUIDE.md", ["Add language, framework, formatting"]);
  const plan = planItems();
  const deliveryComplete = plan.length > 0 && !plan.some((item) => /Define the first concrete project outcome/i.test(item.outcome || ""));
  const completed = [brief.complete, architecture.complete, development.complete, deliveryComplete].filter(Boolean).length;
  const readiness = deliveryComplete || completed >= 2 ? "existing" : completed > 0 ? "partial" : "missing";
  return {
    readiness,
    onboarding: planningState(),
    documents: { brief, architecture, development, projectPlan: { path: planning.planFile || "lead/PROJECT_PLAN.md", complete: deliveryComplete, itemCount: plan.length } },
    recommendation: readiness === "existing" ? "Ask whether to review, expand, update, or continue unchanged." : "Ask whether to enter Plan mode before execution.",
  };
}
function planStatus() { console.log(JSON.stringify(planningReadiness(), null, 2)); }
function planChoice() {
  const choice = arg("choice").toLowerCase();
  if (!["plan", "review", "expand", "update", "continue", "skip"].includes(choice)) fail("--choice must be plan, review, expand, update, continue, or skip");
  const state = planningState();
  state.lastOfferedAt = new Date().toISOString();
  state.lastChoice = choice;
  state.onboardingComplete = ["continue", "skip"].includes(choice);
  state.notes = arg("notes", state.notes || "") || null;
  writeJsonAtomic(PLANNING_STATE, state);
  console.log(JSON.stringify(state, null, 2));
}
function planComplete() {
  const state = planningState();
  state.onboardingComplete = true;
  state.lastReviewedAt = new Date().toISOString();
  state.planRevision = Number(state.planRevision || 0) + 1;
  state.notes = arg("notes", state.notes || "Plan reviewed and accepted") || null;
  writeJsonAtomic(PLANNING_STATE, state);
  console.log(JSON.stringify(state, null, 2));
}
function planReset() {
  const state = planningState();
  state.onboardingComplete = false;
  state.lastChoice = null;
  state.notes = arg("notes", "Planning review requested again");
  writeJsonAtomic(PLANNING_STATE, state);
  console.log(JSON.stringify(state, null, 2));
}
function requirePlanningGate(action) {
  if (projectConfig().planning?.requireInitialPlanChoice !== false && !planningState().onboardingComplete) fail(`Cannot ${action} before the initial planning choice is resolved; run /lead-plan`);
}
function autopilotState() {
  try { return JSON.parse(read(AUTOPILOT)); } catch { return { version: 1, status: "idle", stopRequested: false, cycle: 0 }; }
}
function appendAutopilotLog(event, state, detail = {}) {
  const file = path.join(ROOT, "lead", "runs", "autopilot.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify({ ts: new Date().toISOString(), event, status: state.status, cycle: state.cycle, ...detail })}\n`, "utf8");
}
function saveAutopilot(state, event, detail = {}) {
  state.lastHeartbeat = new Date().toISOString();
  writeJsonAtomic(AUTOPILOT, state);
  appendAutopilotLog(event, state, detail);
  return state;
}
function autopilotStart() {
  const fullConfig = projectConfig();
  const config = fullConfig.autopilot || {};
  if (config.enabled === false) fail("Autopilot is disabled in agent-project.config.json");
  if (config.allowPush === true) fail("autopilot.allowPush must remain false; remote mutation requires explicit user action");
  if (fullConfig.planning?.requireInitialPlanChoice !== false && !planningState().onboardingComplete) fail("Initial planning choice is incomplete; run /lead-plan before autopilot");
  const state = autopilotState();
  state.status = "running";
  state.stopRequested = false;
  state.startedAt = new Date().toISOString();
  state.stoppedAt = null;
  state.blocker = null;
  state.cycle = 0;
  state.lastOutcome = null;
  state.startedBy = arg("by", "user");
  saveAutopilot(state, "start");
  console.log(JSON.stringify(state, null, 2));
}
function autopilotStop() {
  const state = autopilotState();
  state.stopRequested = true;
  state.status = "stopped";
  state.stoppedAt = new Date().toISOString();
  state.currentAction = null;
  saveAutopilot(state, "stop", { reason: arg("reason", "user requested stop") });
  console.log(JSON.stringify(state, null, 2));
}
function autopilotBlock() {
  const state = autopilotState();
  state.status = "blocked";
  state.blocker = arg("reason", "unspecified blocker");
  state.currentAction = null;
  saveAutopilot(state, "blocked", { reason: state.blocker });
  console.log(JSON.stringify(state, null, 2));
}
function dependenciesSatisfied(task, tasks) {
  const ids = (task.blockedBy.match(/TASK-\d{3}/gi) || []).map((id) => id.toUpperCase());
  return ids.every((id) => ["done", "cancelled"].includes(tasks.find((candidate) => candidate.id === id)?.status));
}
function pendingDecisionFor(targets) {
  const wanted = new Set(["all", "autopilot", ...targets.filter(Boolean).map((value) => value.toUpperCase())]);
  for (const line of read(path.join(ROOT, "lead", "PENDING_DECISIONS.md")).split(/\r?\n/)) {
    const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
    if (!/^PD-\d{3}$/i.test(cols[0] || "") || String(cols[6] || "pending").toLowerCase() === "resolved") continue;
    const blocks = String(cols[4] || "").split(",").map((value) => value.trim().toUpperCase());
    if (blocks.some((value) => wanted.has(value.toLowerCase()) || wanted.has(value))) return { id: cols[0].toUpperCase(), question: cols[1], blocks: cols[4] };
  }
  return null;
}
function selectAutopilotAction({ persist = true } = {}) {
  const state = autopilotState();
  if (state.status !== "running" || state.stopRequested) return { action: "stop", reason: state.stopRequested ? "stop requested" : `autopilot is ${state.status}` };
  const fullConfig = projectConfig();
  const config = fullConfig.autopilot || {};
  const sprints = sprintFiles().map((name) => {
    const text = read(path.join(SPRINTS, name));
    return { id: name.slice(0, -3), sequence: Number(field(text, "Sequence")), status: field(text, "Status"), source: field(text, "Source") };
  }).sort((a, b) => a.sequence - b.sequence);
  const tasks = taskRecords().sort((a, b) => a.sprint.localeCompare(b.sprint) || a.order - b.order);
  const active = sprints.find((sprint) => sprint.status === "active");
  let selected;
  if (fullConfig.planning?.requireInitialPlanChoice !== false && !planningState().onboardingComplete) {
    selected = { action: "planning_gate", reason: "initial planning choice/review is incomplete" };
  } else if (fullConfig.fleet?.status !== "ready") {
    selected = { action: "build_fleet", reason: `fleet is ${fullConfig.fleet?.status || "pending"}` };
  } else if (active) {
    const activeTasks = tasks.filter((task) => task.sprint === active.id);
    const review = activeTasks.find((task) => task.status === "review");
    const inProgress = activeTasks.find((task) => task.status === "in_progress");
    const ready = activeTasks.find((task) => task.status === "ready" && dependenciesSatisfied(task, tasks));
    const backlog = activeTasks.find((task) => task.status === "backlog" && dependenciesSatisfied(task, tasks));
    if (review && config.allowTestingAndClosure === false) selected = { action: "block", sprint: active.id, task: review.id, reason: "testing/closure is disabled in autopilot config" };
    else if (review) selected = { action: "test_and_review_task", sprint: active.id, task: review.id, reason: "review work has priority" };
    else if (inProgress) selected = { action: "continue_or_recover_task", sprint: active.id, task: inProgress.id, reason: "task is already in progress" };
    else if (ready && config.allowDelegation !== false) selected = { action: "delegate_task", sprint: active.id, task: ready.id, reason: "next dependency-ready task by sprint order" };
    else if (backlog && config.allowTaskCreation !== false) selected = { action: "prepare_task", sprint: active.id, task: backlog.id, reason: "next ordered backlog task needs readiness" };
    else if (activeTasks.length && activeTasks.every((task) => ["done", "cancelled"].includes(task.status))) selected = { action: "close_sprint", sprint: active.id, reason: "all sprint tasks are reconciled" };
    else selected = { action: "resolve_blocker", sprint: active.id, reason: "active sprint has no executable task" };
  } else {
    const planned = sprints.find((sprint) => sprint.status === "planned");
    if (planned) {
      const plannedTasks = tasks.filter((task) => task.sprint === planned.id);
      selected = plannedTasks.length
        ? { action: "start_sprint", sprint: planned.id, reason: "next planned sprint has groomed tasks" }
        : config.allowTaskCreation === false
          ? { action: "block", sprint: planned.id, reason: "task creation is disabled in autopilot config" }
          : { action: "groom_sprint_tasks", sprint: planned.id, reason: "planned sprint has no ordered tasks" };
    } else {
      const remaining = planItems().filter((item) => ["planned", "in_progress"].includes(item.status)).sort((a, b) => a.order - b.order);
      selected = config.allowSprintGrooming === false
        ? { action: "block", reason: "sprint grooming is disabled in autopilot config" }
        : remaining.length
        ? { action: "groom_sprint_from_plan", planItem: remaining[0].id, reason: "earliest unfinished plan outcome" }
        : config.allowResearchAfterPlan === false
          ? { action: "block", reason: "plan exhausted and post-plan research is disabled" }
          : { action: "groom_sprint_from_research", reason: "plan exhausted; research next evidence-backed increment" };
    }
  }
  const decision = pendingDecisionFor([selected.sprint, selected.task]);
  if (decision) selected = { action: "block", sprint: selected.sprint, task: selected.task, reason: `pending decision ${decision.id} blocks ${decision.blocks}: ${decision.question}` };
  if (persist) {
    state.currentAction = selected.action;
    state.currentSprint = selected.sprint || null;
    state.currentTask = selected.task || null;
    saveAutopilot(state, "select", selected);
  }
  return selected;
}
function autopilotNext() {
  const selected = selectAutopilotAction();
  console.log(JSON.stringify(selected, null, 2));
}
function autopilotCheckpoint() {
  const state = autopilotState();
  state.cycle = Number(state.cycle || 0) + 1;
  state.lastOutcome = arg("outcome", "completed checkpoint");
  state.currentAction = null;
  state.currentSprint = arg("sprint", state.currentSprint || "") || null;
  state.currentTask = arg("task", state.currentTask || "") || null;
  saveAutopilot(state, "checkpoint", { action: arg("action", "unknown"), outcome: state.lastOutcome, sprint: state.currentSprint, task: state.currentTask });
  console.log(JSON.stringify(state, null, 2));
}
function autopilotStatus() {
  console.log(JSON.stringify({ state: autopilotState(), next: selectAutopilotAction({ persist: false }) }, null, 2));
}
function updatePlanItems(ids, status, sprintId) {
  const file = path.join(ROOT, "lead", "PROJECT_PLAN.md");
  let text = read(file);
  const wanted = new Set(ids);
  const lines = text.split(/\r?\n/).map((line) => {
    const cols = line.split("|");
    if (cols.length < 7 || !wanted.has(cols[2]?.trim().toUpperCase())) return line;
    cols[4] = ` ${status} `;
    cols[5] = ` ${sprintId} `;
    return cols.join("|");
  });
  text = lines.join("\n").replace(/\*\*Last reviewed:\*\*[^\r\n]*/i, `**Last reviewed:** ${today()}`);
  write(file, text);
}
function sprintNew(options = {}) {
  if (!options.skipPlanningGate) requirePlanningGate("create a sprint");
  const title = options.title || arg("title");
  const goal = options.goal || arg("goal");
  const type = options.type || arg("type", "delivery");
  const source = options.source || arg("source");
  const sourceRef = options.sourceRef || arg("source-ref");
  if (!title || !goal) fail("--title and --goal are required");
  if (!VALID_SPRINT_TYPES.has(type)) fail(`Invalid sprint type: ${type}`);
  if (!new Set(["plan", "research", "diagnostic", "error"]).has(source)) fail("--source must be plan, research, diagnostic, or error");
  if (!sourceRef) fail("--source-ref is required");
  if (source === "research" && !fs.existsSync(path.join(ROOT, sourceRef))) fail(`Research source does not exist: ${sourceRef}`);
  if (source === "diagnostic") {
    const proposal = read(path.isAbsolute(sourceRef) ? sourceRef : path.join(ROOT, sourceRef));
    if (!proposal) fail(`Diagnostic proposal does not exist: ${sourceRef}`);
    if (!/\*\*Adoption status:\*\*\s*`approved`/i.test(proposal)) fail(`Diagnostic proposal is not user-approved: ${sourceRef}`);
  }
  if (source === "error") {
    const report = read(path.isAbsolute(sourceRef) ? sourceRef : path.join(ROOT, sourceRef));
    if (!report) fail(`Error report does not exist: ${sourceRef}`);
  }
  const remainingPlan = planItems().filter((item) => ["planned", "in_progress"].includes(item.status));
  const planRefs = sourceRef.split(",").map((value) => value.trim().toUpperCase()).filter(Boolean);
  if (!options.skipOrderingChecks) {
    if (source === "plan") {
      const known = new Set(planItems().map((item) => item.id));
      if (!planRefs.length || planRefs.some((id) => !known.has(id))) fail(`Unknown plan source reference: ${sourceRef}`);
      if (remainingPlan.length && !planRefs.includes(remainingPlan[0].id)) fail(`Next sprint must include the earliest unfinished plan item: ${remainingPlan[0].id}`);
    }
    if (source === "research" && remainingPlan.length) fail(`Plan still has unfinished work (${remainingPlan[0].id}); groom from the plan before expansion research`);
  }
  const sequence = Math.max(0, ...sprintFiles().map((name) => Number(name.match(/\d{3}/)[0]))) + 1;
  const id = `SPRINT-${String(sequence).padStart(3, "0")}`;
  let text = read(path.join(SPRINTS, "_TEMPLATE.md"));
  if (!text) fail("Missing lead/sprints/_TEMPLATE.md");
  text = text.replace("SPRINT-XXX: Title", `${id}: ${title}`);
  text = replaceField(text, "Sequence", String(sequence));
  text = replaceField(text, "Type", type);
  text = replaceField(text, "Source", source);
  text = replaceField(text, "Source reference", sourceRef);
  text = replaceField(text, "Created", today());
  text = text.replace("One measurable sprint outcome.", goal);
  write(path.join(SPRINTS, `${id}.md`), text);
  if (source === "plan") updatePlanItems(planRefs, "in_progress", id);
  appendDecision(`Create ${id}: ${title}`, `Sprint source=${source}; goal=${goal}`, sourceRef);
  syncSprintRegistry();
  console.log(`${id} created: ${title}`);
}
function diagnosticsAdopt() {
  requirePlanningGate("adopt diagnostics work");
  const id = arg("id").toUpperCase();
  if (!/^DIAG-\d{3}$/.test(id)) fail("--id must be DIAG-NNN");
  const state = diagnosticsState();
  if (!(state.history || []).some((entry) => entry.id === id)) fail(`${id} is not a completed diagnostics run`);
  const proposalFile = diagnosticProposalFile(id);
  let proposal = read(proposalFile);
  if (!proposal) fail(`Missing maintenance proposal for ${id}`);
  if (!/\*\*Proposal status:\*\*\s*`ready_for_user_review`/i.test(proposal)) fail(`${id} proposal is not ready for review`);
  if (!/\*\*Adoption status:\*\*\s*`pending`/i.test(proposal)) fail(`${id} proposal has already been adopted or is not pending`);
  const findings = arg("findings", "all");
  proposal = proposal.replace("**Adoption status:** `pending`", "**Adoption status:** `approved`").replace("**Selected findings:** —", `**Selected findings:** ${findings}`).replace("**Approved:** —", `**Approved:** ${new Date().toISOString()} by user instruction`);
  write(proposalFile, proposal);
  sprintNew({ title: arg("title", `${id} maintenance`), goal: arg("goal", `Resolve the user-approved limitations from ${id}`), type: "maintenance", source: "diagnostic", sourceRef: path.relative(ROOT, proposalFile).replace(/\\/g, "/") });
  proposal = read(proposalFile).replace("**Proposal status:** `ready_for_user_review`", "**Proposal status:** `adopted`");
  write(proposalFile, proposal);
}
function sprintStatus() {
  requirePlanningGate("change sprint status");
  const sprint = getSprint(arg("id"));
  const status = arg("status");
  if (!VALID_SPRINT.has(status)) fail(`Invalid sprint status: ${status}`);
  const sequence = Number(field(sprint.text, "Sequence"));
  const records = sprintFiles().map((name) => { const text = read(path.join(SPRINTS, name)); return { id: name.slice(0, -3), status: field(text, "Status"), sequence: Number(field(text, "Sequence")) }; });
  if (status === "active") {
    const other = records.find((record) => record.status === "active" && record.id !== sprint.id);
    if (other) fail(`${other.id} is already active`);
    const sprintType = field(sprint.text, "Type");
    const sprintSource = field(sprint.text, "Source");
    const isHotfix = sprintType === "hotfix" && sprintSource === "error";
    if (!isHotfix) {
      const earlier = records.find((record) => record.sequence < sequence && !["completed", "cancelled"].includes(record.status));
      if (earlier) fail(`${earlier.id} must be completed or cancelled before ${sprint.id} starts`);
    }
    if (!taskRecords().some((task) => task.sprint === sprint.id)) fail(`${sprint.id} has no groomed tasks`);
  }
  if (status === "completed") {
    const sprintTasks = taskRecords().filter((task) => task.sprint === sprint.id);
    if (!sprintTasks.length) fail(`Cannot complete empty sprint ${sprint.id}`);
    const open = sprintTasks.filter((task) => !["done", "cancelled"].includes(task.status));
    if (open.length) fail(`Cannot complete ${sprint.id}; open tasks: ${open.map((task) => task.id).join(", ")}`);
  }
  let text = replaceField(sprint.text, "Status", status);
  if (status === "active" && field(text, "Started") === "—") text = replaceField(text, "Started", today());
  if (status === "completed") text = replaceField(text, "Completed", today());
  write(sprint.file, text);
  const source = field(text, "Source");
  const refs = field(text, "Source reference").split(",").map((value) => value.trim().toUpperCase()).filter((value) => /^PLAN-\d{3}$/.test(value));
  if (source === "plan" && status === "completed") updatePlanItems(refs, "done", sprint.id);
  if (source === "plan" && status === "cancelled") updatePlanItems(refs, "planned", "—");
  syncSprintRegistry();
  console.log(`${sprint.id}: ${field(sprint.text, "Status")} -> ${status}`);
}
function taskNew() {
  requirePlanningGate("create a task");
  const title = arg("title");
  const owner = arg("owner", "unassigned");
  const priority = arg("priority", "P1");
  const status = arg("status", owner === "unassigned" ? "backlog" : "ready");
  const sprint = getSprint(arg("sprint"));
  const sprintStatusValue = field(sprint.text, "Status");
  if (!title) fail("--title is required");
  if (!VALID.has(status)) fail(`Invalid status: ${status}`);
  if (!["planned", "active"].includes(sprintStatusValue)) fail(`${sprint.id} does not accept new tasks while ${sprintStatusValue}`);
  const sprintOrder = Math.max(0, ...taskRecords().filter((task) => task.sprint === sprint.id).map((task) => task.order || 0)) + 1;
  const next = Math.max(0, ...taskFiles().map((f) => Number(f.match(/\d{3}/)[0]))) + 1;
  const id = `TASK-${String(next).padStart(3, "0")}`;
  let text = read(path.join(TASKS, "_TEMPLATE.md"));
  if (!text) fail("Missing lead/tasks/_TEMPLATE.md");
  text = text.replace("TASK-XXX: Title", `${id}: ${title}`);
  text = replaceField(text, "Status", status);
  text = replaceField(text, "Sprint", sprint.id);
  text = replaceField(text, "Sprint order", String(sprintOrder));
  text = replaceField(text, "Source", sprint.id);
  text = replaceField(text, "Owner", owner);
  text = replaceField(text, "Priority", priority);
  text = replaceField(text, "Test level", arg("test-level", "unit"));
  text = replaceField(text, "Blocked by", arg("blocked-by", "—"));
  text = replaceField(text, "Blocks", arg("blocks", "—"));
  text = replaceField(text, "Created", today());
  text = text.replace("One sentence outcome.", arg("goal", title));
  text = text.replace("| YYYY-MM-DD | lead | Task created |", `| ${new Date().toISOString()} | lead | Task created |`);
  write(path.join(TASKS, `${id}.md`), text);
  syncSprintTasks(sprint.id);
  syncProjectState();
  console.log(`${id} created in ${sprint.id} at order ${sprintOrder}: ${title}`);
}
function taskOrder() {
  requirePlanningGate("reorder tasks");
  const task = getTask(arg("id"));
  const sprintId = field(task.text, "Sprint");
  const sprint = getSprint(sprintId);
  if (!["planned", "active"].includes(field(sprint.text, "Status"))) fail(`Cannot reorder tasks in ${sprintId} while ${field(sprint.text, "Status")}`);
  const position = Number(arg("position"));
  const records = taskRecords().filter((record) => record.sprint === sprintId).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  if (!Number.isInteger(position) || position < 1 || position > records.length) fail(`--position must be between 1 and ${records.length}`);
  const reordered = records.filter((record) => record.id !== task.id);
  reordered.splice(position - 1, 0, records.find((record) => record.id === task.id));
  const positions = new Map(reordered.map((record, index) => [record.id, index + 1]));
  for (const record of reordered) {
    const dependencies = (record.blockedBy.match(/TASK-\d{3}/gi) || []).map((id) => id.toUpperCase());
    for (const dependency of dependencies) {
      if (positions.has(dependency) && positions.get(dependency) >= positions.get(record.id)) fail(`Reorder would place dependency ${dependency} after ${record.id}`);
    }
  }
  reordered.forEach((record, index) => write(record.file, replaceField(read(record.file), "Sprint order", String(index + 1))));
  syncSprintTasks(sprintId);
  console.log(`${task.id} moved to ${sprintId} order ${position}`);
}
function taskMigrate() {
  requirePlanningGate("migrate tasks");
  const sprint = getSprint(arg("sprint"));
  if (!["planned", "active"].includes(field(sprint.text, "Status"))) fail(`${sprint.id} cannot receive migrated tasks while ${field(sprint.text, "Status")}`);
  const existing = taskRecords().filter((task) => task.sprint === sprint.id);
  let order = Math.max(0, ...existing.map((task) => task.order || 0));
  let migrated = 0;
  for (const name of taskFiles()) {
    const file = path.join(TASKS, name);
    let text = read(file);
    const currentSprint = field(text, "Sprint");
    if (/^SPRINT-\d{3}$/.test(currentSprint)) continue;
    order++;
    text = ensureFieldAfter(text, "Status", "Sprint", sprint.id);
    text = ensureFieldAfter(text, "Sprint", "Sprint order", String(order));
    text = ensureFieldAfter(text, "Sprint order", "Source", sprint.id);
    text = appendLog(text, "lead", `Migrated legacy task into ${sprint.id} at order ${order}`);
    write(file, text);
    migrated++;
  }
  syncSprintTasks(sprint.id);
  syncSprintRegistry();
  console.log(`Migrated ${migrated} legacy task(s) into ${sprint.id}`);
}
function taskStatus() {
  requirePlanningGate("change task status");
  const task = getTask(arg("id"));
  const status = arg("status");
  if (!VALID.has(status)) fail(`Invalid status: ${status}`);
  const sprintId = field(task.text, "Sprint");
  const sprint = getSprint(sprintId);
  if (["in_progress", "review", "done"].includes(status) && field(sprint.text, "Status") !== "active") fail(`${task.id} cannot become ${status} while ${sprint.id} is ${field(sprint.text, "Status")}`);
  const old = field(task.text, "Status");
  let text = replaceField(task.text, "Status", status);
  if (status === "done") text = replaceField(text, "Completed", today());
  text = appendLog(text, arg("agent", "lead"), `Status ${old} -> ${status}${arg("note") ? `: ${arg("note")}` : ""}`);
  write(task.file, text);
  if (status === "done") {
    updateTestQueue(task.id, "closed", "Lead review complete");
    try { resolveLinkedError(task.id, text); } catch { /* ignore missing error linkage */ }
  }
  syncProjectState();
  if (sprintId) syncSprintTasks(sprintId);
  console.log(`${task.id}: ${old} -> ${status}`);
}
function reportNew() {
  const task = getTask(arg("task"));
  const file = path.join(REPORTS, `${task.id}-${stamp()}.md`);
  const relative = path.relative(ROOT, file).replace(/\\/g, "/");
  const content = `# Test report — ${task.id}\n\n**Date:** ${new Date().toISOString()}  \n**Tester:** ${arg("agent", "test-engineer")}  \n**Verdict:** \`pending\`\n\n## Scope\n\n${arg("scope", "Acceptance criteria and changed behavior for this task.")}\n\n## Environment\n\n- Commit/worktree: \n- Runtime: \n\n## Commands and results\n\n| Command | Result | Duration |\n|---------|--------|----------|\n| | | |\n\n## Acceptance criteria\n\n| Criterion | Pass | Evidence |\n|-----------|------|----------|\n| | | |\n\n## Failures / regressions\n\nNone recorded.\n\n## Tests added or changed\n\nNone.\n\n## Recommended follow-up tasks\n\nNone.\n`;
  write(file, content);
  let taskText = replaceField(task.text, "Test report", relative);
  taskText = appendLog(taskText, arg("agent", "test-engineer"), `Created test report: ${relative}`);
  write(task.file, taskText);
  updateTestQueue(task.id, "report_created", `Report: ${relative}`);
  console.log(relative);
}
function handoffArchive() {
  const src = path.join(ROOT, "lead", "HANDOFF.md");
  if (!fs.existsSync(src)) fail("Missing lead/HANDOFF.md");
  const dest = path.join(ROOT, "lead", "runs", `HANDOFF-${stamp()}.md`);
  write(dest, read(src));
  console.log(path.relative(ROOT, dest).replace(/\\/g, "/"));
}
function status() {
  const tasks = taskFiles().map((file) => { const text = read(path.join(TASKS, file)); return { id: file.slice(0, -3), sprint: field(text, "Sprint"), sprintOrder: Number(field(text, "Sprint order")), status: field(text, "Status"), owner: field(text, "Owner"), title: text.match(/^#\s+TASK-\d{3}:\s*(.+)$/m)?.[1] ?? "" }; });
  const grouped = Object.fromEntries([...VALID].map((s) => [s, tasks.filter((t) => t.status === s)]));
  const sprints = sprintFiles().map((file) => { const text = read(path.join(SPRINTS, file)); return { id: file.slice(0, -3), sequence: Number(field(text, "Sequence")), status: field(text, "Status"), type: field(text, "Type"), source: field(text, "Source") }; });
  console.log(JSON.stringify({ generatedAt: new Date().toISOString(), currentSprint: sprints.find((sprint) => sprint.status === "active") || null, sprints, counts: Object.fromEntries(Object.entries(grouped).map(([k,v]) => [k,v.length])), tasks: grouped }, null, 2));
}
function briefing() {
  const config = (() => { try { return JSON.parse(read(path.join(ROOT, "agent-project.config.json"))); } catch { return {}; } })();
  const projectState = read(path.join(ROOT, "lead", "ProjectState.md"));
  const handoff = read(path.join(ROOT, "lead", "HANDOFF.md"));
  const queue = read(path.join(ROOT, "lead", "TEST_QUEUE.md"));
  const lessons = read(path.join(ROOT, "lead", "LESSONS_INBOX.md"));
  const pick = (text, re, fallback = "unknown") => text.match(re)?.[1]?.trim() ?? fallback;
  const tasks = taskFiles().map((file) => { const text = read(path.join(TASKS, file)); return { id: file.slice(0, -3), status: field(text, "Status"), owner: field(text, "Owner"), title: text.match(/^#\s+TASK-\d{3}:\s*(.+)$/m)?.[1] ?? "" }; });
  const pendingTests = queue.split(/\r?\n/).filter((line) => /^\|\s*TASK-\d{3}/i.test(line) && /\|\s*pending\s*\|\s*$/i.test(line)).map((line) => line.split("|")[1].trim());
  const lessonProposals = lessons.split(/\r?\n/).filter((line) => /^\|\s*L-\d{3}/i.test(line) && /\|\s*proposed\s*\|\s*$/i.test(line)).map((line) => line.split("|")[1].trim());
  const handoffSections = handoff.match(/## §1[\s\S]*?(?=\n## §2|$)/)?.[0] ?? "No handoff snapshot";
  console.log(JSON.stringify({
    generatedAt: new Date().toISOString(),
    project: { name: config.projectName, slug: config.projectSlug, stack: config.stack, fleet: config.fleet },
    planning: planningReadiness(),
    autopilot: autopilotState(),
    diagnostics: diagnosticsState(),
    errors: errorState(),
    ideation: ideationState(),
    state: {
      phase: pick(projectState, /\*\*Phase:\*\*\s*`([^`]+)`/),
      mvp: pick(projectState, /\*\*MVP progress:\*\*\s*([^\n]+)/),
      nextReady: pick(projectState, /\*\*Next ready tasks:\*\*\s*([^\n]+)/),
    },
    tasks: {
      inProgress: tasks.filter((task) => task.status === "in_progress"),
      review: tasks.filter((task) => task.status === "review"),
      ready: tasks.filter((task) => task.status === "ready"),
    },
    sprints: sprintFiles().map((file) => { const text = read(path.join(SPRINTS, file)); return { id: file.slice(0, -3), status: field(text, "Status"), source: field(text, "Source"), sourceRef: field(text, "Source reference") }; }),
    pendingTests,
    lessonProposals,
    handoffSnapshot: handoffSections,
  }, null, 2));
}

const [command, subcommand] = process.argv.slice(2);
if (command === "task" && subcommand === "new") taskNew();
else if (command === "task" && subcommand === "status") taskStatus();
else if (command === "task" && subcommand === "order") taskOrder();
else if (command === "task" && subcommand === "migrate") taskMigrate();
else if (command === "sprint" && subcommand === "new") sprintNew();
else if (command === "sprint" && subcommand === "status") sprintStatus();
else if (command === "sprint" && subcommand === "sync") { syncSprintRegistry(); for (const file of sprintFiles()) syncSprintTasks(file.slice(0, -3)); console.log("Sprint registry synchronized"); }
else if (command === "autopilot" && subcommand === "start") autopilotStart();
else if (command === "autopilot" && subcommand === "stop") autopilotStop();
else if (command === "autopilot" && subcommand === "block") autopilotBlock();
else if (command === "autopilot" && subcommand === "next") autopilotNext();
else if (command === "autopilot" && subcommand === "checkpoint") autopilotCheckpoint();
else if (command === "autopilot" && subcommand === "status") autopilotStatus();
else if (command === "plan" && subcommand === "status") planStatus();
else if (command === "plan" && subcommand === "choice") planChoice();
else if (command === "plan" && subcommand === "complete") planComplete();
else if (command === "plan" && subcommand === "reset") planReset();
else if (command === "diagnostics" && subcommand === "start") diagnosticsStart();
else if (command === "diagnostics" && subcommand === "status") diagnosticsStatus();
else if (command === "diagnostics" && subcommand === "complete") diagnosticsComplete();
else if (command === "diagnostics" && subcommand === "block") diagnosticsBlock();
else if (command === "diagnostics" && subcommand === "adopt") diagnosticsAdopt();
else if (command === "error" && subcommand === "report") errorReport();
else if (command === "error" && subcommand === "status") errorStatus();
else if (command === "error" && subcommand === "fix") console.log(JSON.stringify(errorFix(), null, 2));
else if (command === "error" && subcommand === "delegate") errorDelegate();
else if (command === "error" && subcommand === "waive") errorWaive();
else if (command === "idea" && subcommand === "start") ideationStart();
else if (command === "idea" && subcommand === "status") ideationStatus();
else if (command === "idea" && subcommand === "complete") ideationComplete();
else if (command === "idea" && subcommand === "block") ideationBlock();
else if (command === "report" && subcommand === "new") reportNew();
else if (command === "handoff" && subcommand === "archive") handoffArchive();
else if (command === "status") status();
else if (command === "briefing") briefing();
else {
  console.log("Usage:\n  agent-kit.mjs plan status|choice|complete|reset\n  agent-kit.mjs idea start|status|complete|block\n  agent-kit.mjs diagnostics start|status|complete|block|adopt\n  agent-kit.mjs error report|status|fix|delegate|waive\n  agent-kit.mjs autopilot start|stop|status|next|checkpoint|block\n  agent-kit.mjs sprint new --title TITLE --goal GOAL --type delivery --source plan --source-ref PLAN-001\n  agent-kit.mjs sprint status --id SPRINT-001 --status active\n  agent-kit.mjs sprint sync\n  agent-kit.mjs task new --sprint SPRINT-001 --title TITLE [--owner ID] [--test-level unit]\n  agent-kit.mjs task order --id TASK-001 --position 1\n  agent-kit.mjs task migrate --sprint SPRINT-001\n  agent-kit.mjs task status --id TASK-001 --status review [--note TEXT]\n  agent-kit.mjs report new --task TASK-001\n  agent-kit.mjs handoff archive\n  agent-kit.mjs status\n  agent-kit.mjs briefing");
  process.exit(command ? 2 : 0);
}
