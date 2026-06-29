/**
 * Shared utilities for Agent-Setup Cursor hooks.
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const HOOK_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(HOOK_DIR, "../..");
export const RUNS_DIR = path.join(PROJECT_ROOT, "lead", "runs");
const CONFIG_PATH = path.join(PROJECT_ROOT, "agent-project.config.json");

let _config;

export function loadProjectConfig() {
  if (_config) return _config;
  try {
    _config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  } catch {
    _config = {
      projectName: "{{PROJECT_NAME}}",
      projectSlug: "{{PROJECT_SLUG}}",
      agentPrefix: "{{AGENT_PREFIX}}",
      envPrefix: "{{PROJECT_SLUG_ENV}}",
      architectureDoc: "{{ARCH_DOC}}",
      designDoc: "{{DESIGN_DOC}}",
      codePaths: ["src/", "lib/", "app/"],
      leadForbiddenPaths: ["src/", "lib/", "app/"],
    };
  }
  return _config;
}

export function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, "utf8");
    if (!raw.trim()) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function writeStdoutJson(obj) {
  process.stdout.write(JSON.stringify(obj));
}

export function readProjectFile(rel) {
  try {
    return fs.readFileSync(path.join(PROJECT_ROOT, rel), "utf8");
  } catch {
    return "";
  }
}

export function ensureRunsDir() {
  if (!fs.existsSync(RUNS_DIR)) {
    fs.mkdirSync(RUNS_DIR, { recursive: true });
  }
}

export function appendJsonl(filename, record) {
  ensureRunsDir();
  const line = JSON.stringify({ ts: new Date().toISOString(), ...record });
  fs.appendFileSync(path.join(RUNS_DIR, filename), line + "\n", "utf8");
}

export function extractTaskId(text) {
  if (!text) return null;
  const m = String(text).match(/TASK-\d{3}/i);
  return m ? m[0].toUpperCase() : null;
}

export function parseProjectSnapshot() {
  const ps = readProjectFile("lead/ProjectState.md");
  const phase = ps.match(/\*\*Phase:\*\*\s*`([^`]+)`/)?.[1] ?? "unknown";
  const mvp = ps.match(/\*\*MVP progress:\*\*\s*([^\n]+)/)?.[1]?.trim() ?? "unknown";
  const nextReady =
    ps.match(/\*\*Next ready tasks:\*\*\s*([^\n]+)/)?.[1]?.trim() ?? "see ProjectState.md";
  const cfg = loadProjectConfig();
  const prefix = (cfg.agentPrefix || "dev").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const ao = readProjectFile("lead/AgentOwnership.md");
  const lockBlock = (ao.split("## Active locks")[1] ?? "").split(/^## /m)[0];
  const lockRe = new RegExp(`\\|\\s*[^|]+\\s*\\|\\s*(${prefix}|lead)\\s*\\|\\s*TASK-`, "i");
  const hasLocks = lockRe.test(lockBlock);
  const activeTasks = listTasks(["in_progress", "review"]);
  const sprintRegistry = readProjectFile("lead/SPRINTS.md");
  const currentSprint = sprintRegistry.match(/\*\*Current sprint:\*\*\s*([^\r\n]+)/i)?.[1]?.trim() ?? "none";
  const nextSprint = sprintRegistry.match(/\*\*Next sprint id:\*\*\s*([^\r\n]+)/i)?.[1]?.trim() ?? "SPRINT-001";
  return { phase, mvp, nextReady, hasLocks, activeTasks, currentSprint, nextSprint };
}

export function listTasks(statuses = []) {
  const dir = path.join(PROJECT_ROOT, "lead", "tasks");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((file) => /^TASK-\d{3}\.md$/i.test(file))
    .map((file) => {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const get = (name) => text.match(new RegExp(`\\|\\s*\\*\\*${name}\\*\\*\\s*\\|\\s*([^|]+?)\\s*\\|`, "i"))?.[1]?.replace(/^`|`$/g, "").trim() ?? "";
      return { id: file.slice(0, -3).toUpperCase(), status: get("Status"), owner: get("Owner"), title: text.match(/^#\s+TASK-\d{3}:\s*(.+)$/m)?.[1] ?? "" };
    })
    .filter((task) => !statuses.length || statuses.includes(task.status));
}

export function ownerForPath(file) {
  const normalized = projectRelativePath(file);
  const ownership = loadProjectConfig().ownership || {};
  for (const [agent, paths] of Object.entries(ownership)) {
    if ((paths || []).some((entry) => {
      const base = normalizePath(entry).replace(/^\//, "").replace(/\/$/, "");
      return normalized === base || normalized.startsWith(`${base}/`);
    })) return agent;
  }
  return null;
}

export function appendLessonProposal({ taskId = "—", reporter = "hook", symptom, evidence = "See subagent run log" }) {
  const file = path.join(PROJECT_ROOT, "lead", "LESSONS_INBOX.md");
  if (!fs.existsSync(file)) return;
  const safe = (value) => String(value || "—").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").slice(0, 300);
  const existing = fs.readFileSync(file, "utf8");
  const numbers = [...existing.matchAll(/^\|\s*L-(\d{3})\s*\|/gm)].map((match) => Number(match[1]));
  const id = `L-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
  const row = `| ${id} | ${new Date().toISOString()} | ${safe(taskId)} | ${safe(reporter)} | ${safe(symptom)} | Needs lead verification | Add a regression check or workflow guard after root cause is verified | ${safe(evidence)} | proposed |`;
  fs.appendFileSync(file, `\n${row}\n`, "utf8");
}

export function runPolicyCheck({ skipGit = true, timeout = 8000 } = {}) {
  const script = path.join(PROJECT_ROOT, "scripts", "agent-policy-check.mjs");
  if (!fs.existsSync(script)) return { ok: false, summary: "Policy checker missing" };
  const args = [script, "--root", PROJECT_ROOT];
  if (skipGit) args.push("--skip-git");
  const result = spawnSync(process.execPath, args, {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
    timeout,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
  });
  if (result.error) return { ok: null, skipped: true, status: null, timedOut: result.error.code === "ETIMEDOUT", summary: `Policy process unavailable: ${result.error.code || result.error.message}` };
  const output = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  const summary = output.split(/\r?\n/).filter(Boolean).slice(-3).join(" | ") || "No output";
  return { ok: result.status === 0, skipped: false, status: result.status, timedOut: false, summary };
}

export function enqueueTestReview(taskId, status, actor = "unknown") {
  if (!taskId || !["review", "done"].includes(status)) return null;
  const file = path.join(PROJECT_ROOT, "lead", "TEST_QUEUE.md");
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf8");
  const pending = new RegExp(`^\\|\\s*${taskId}\\s*\\|.*\\|\\s*pending\\s*\\|`, "mi");
  if (pending.test(text)) return taskId;
  const handled = new RegExp(`^\\|\\s*${taskId}\\s*\\|.*\\|\\s*(report_created|waived|closed)\\s*\\|`, "mi");
  if (handled.test(text)) return null;
  const safeActor = String(actor).replace(/\|/g, "\\|").slice(0, 80);
  const row = `| ${taskId} | ${new Date().toISOString()} | ${status} | ${safeActor} | Run /test-task; link report before /task-close | pending |`;
  fs.appendFileSync(file, `\n${row}\n`, "utf8");
  return taskId;
}

export function readPendingTestQueue() {
  const text = readProjectFile("lead/TEST_QUEUE.md");
  return text.split(/\r?\n/)
    .filter((line) => /^\|\s*TASK-\d{3}\s*\|/i.test(line) && /\|\s*pending\s*\|\s*$/i.test(line))
    .map((line) => line.split("|")[1].trim().toUpperCase());
}

export function readRecentHookWarnings(limit = 5) {
  const file = path.join(RUNS_DIR, "hook-warnings.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").trim().split(/\r?\n/).filter(Boolean).slice(-limit).map((line) => {
    try { return JSON.parse(line); } catch { return null; }
  }).filter(Boolean);
}

export function readAutopilotState() {
  try { return JSON.parse(readProjectFile("lead/AUTOPILOT.json")); } catch { return { status: "idle", stopRequested: false }; }
}

export function readDiagnosticsState() {
  try { return JSON.parse(readProjectFile("lead/diagnostics/DIAGNOSTICS_STATE.json")); } catch { return { status: "idle", nextRun: 1, currentRun: null, history: [] }; }
}

export function readOpenErrors() {
  const text = readProjectFile("lead/errors/ERROR_QUEUE.md");
  return text.split(/\r?\n/)
    .filter((line) => /^\|\s*ERR-\d{3}\s*\|/i.test(line) && !/\|\s*(resolved|waived)\s*\|\s*$/i.test(line))
    .map((line) => {
      const cols = line.split("|").map((col) => col.trim()).filter(Boolean);
      return { id: cols[0], severity: cols[2], summary: cols[3], fixTask: cols[4], queueStatus: cols[5] };
    });
}

export function readIdeationState() {
  try { return JSON.parse(readProjectFile("lead/ideation/IDEATION_STATE.json")); } catch { return { status: "idle", nextRun: 1, currentRun: null, history: [] }; }
}

export function parsePlanningReadiness() {
  const config = loadProjectConfig();
  const state = (() => { try { return JSON.parse(readProjectFile("lead/PLANNING_STATE.json")); } catch { return { onboardingComplete: false }; } })();
  const planning = config.planning || {};
  const inspect = (rel, signals = []) => {
    const text = readProjectFile(rel);
    const explicit = text.match(/\*\*Planning status:\*\*\s*`([^`]+)`/i)?.[1]?.toLowerCase();
    const placeholder = signals.some((signal) => text.includes(signal));
    return Boolean(text) && !placeholder && (explicit ? !["draft", "missing"].includes(explicit) : text.trim().length >= 500);
  };
  const brief = inspect(planning.projectBrief || "docs/PROJECT_BRIEF.md", ["What problem should this project solve?", "Define the smallest meaningful outcome."]);
  const architecture = inspect(config.architectureDoc || "docs/ARCHITECTURE.md", ["<feature-or-domain>", "Describe users, external systems"]);
  const development = inspect(config.designDoc || "docs/DEVELOPMENT_GUIDE.md", ["Add language, framework, formatting"]);
  const planText = readProjectFile(planning.planFile || "lead/PROJECT_PLAN.md");
  const delivery = /\|\s*\d+\s*\|\s*PLAN-\d{3}\s*\|/i.test(planText) && !planText.includes("Define the first concrete project outcome");
  const count = [brief, architecture, development, delivery].filter(Boolean).length;
  const readiness = delivery || count >= 2 ? "existing" : count > 0 ? "partial" : "missing";
  return { readiness, onboardingComplete: Boolean(state.onboardingComplete), lastChoice: state.lastChoice || null, planRevision: state.planRevision || 0 };
}

export function normalizePath(p) {
  return String(p).replace(/\\/g, "/");
}

export function projectRelativePath(p) {
  const value = String(p);
  return normalizePath(path.isAbsolute(value) ? path.relative(PROJECT_ROOT, value) : value).replace(/^\.\//, "");
}

export function isCodePath(file) {
  const cfg = loadProjectConfig();
  const normalized = projectRelativePath(file);
  const paths = cfg.codePaths || cfg.leadForbiddenPaths || [];
  return paths.some((p) => {
    const base = p.replace(/^\//, "").replace(/\/$/, "");
    return normalized.startsWith(base + "/") || normalized === base;
  });
}
