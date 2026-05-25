/**
 * Shared utilities for Agent-Setup Cursor hooks.
 */
import fs from "fs";
import path from "path";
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
  return { phase, mvp, nextReady, hasLocks };
}

export function normalizePath(p) {
  return String(p).replace(/\\/g, "/");
}

export function isCodePath(file) {
  const cfg = loadProjectConfig();
  const normalized = normalizePath(file);
  const paths = cfg.codePaths || cfg.leadForbiddenPaths || [];
  return paths.some((p) => {
    const base = p.replace(/^\//, "").replace(/\/$/, "");
    return normalized.startsWith(base + "/") || normalized === base;
  });
}
