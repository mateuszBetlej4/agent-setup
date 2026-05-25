#!/usr/bin/env node
/**
 * Validates the reusable Agent-Setup kit before shipping.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: KIT_ROOT,
    encoding: "utf8",
    shell: false,
    ...options,
  });
  return result;
}

function fail(message, detail = "") {
  console.error(`ERROR: ${message}`);
  if (detail) console.error(detail.trim());
  process.exitCode = 1;
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function checkNodeSyntax() {
  const files = walk(KIT_ROOT).filter((file) => file.endsWith(".mjs"));
  for (const file of files) {
    if (file.includes(`${path.sep}.agent-setup-backups${path.sep}`)) continue;
    const result = run(process.execPath, ["--check", file]);
    if (result.status !== 0) fail(`Syntax check failed: ${path.relative(KIT_ROOT, file)}`, result.stderr);
  }
}

function checkTemplatePlaceholders() {
  const allowed = new Set([
    "PROJECT_NAME",
    "PROJECT_SLUG",
    "PROJECT_SLUG_ENV",
    "STACK",
    "AGENT_PREFIX",
    "MVP_TASK_COUNT",
    "ARCH_DOC",
    "DESIGN_DOC",
    "FORBIDDEN_PATHS_LIST",
    "CODE_PATHS_GLOB",
  ]);
  for (const file of walk(path.join(KIT_ROOT, "templates"))) {
    const rel = path.relative(KIT_ROOT, file).replace(/\\/g, "/");
    if (!/\.(md|mdc|mjs|json|gitignore|cursorignore)$/i.test(rel)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)) {
      if (!allowed.has(match[1])) fail(`Unknown template placeholder {{${match[1]}}} in ${rel}`);
    }
  }
}

function checkInstallerDryRun() {
  const target = path.join(os.tmpdir(), `agent-setup-validate-${Date.now()}`);
  const result = run(process.execPath, [
    "scripts/install-agent-setup.mjs",
    "--target",
    target,
    "--name",
    "Validate App",
    "--slug",
    "validate-app",
    "--profile",
    "next",
    "--dry-run",
  ]);
  if (result.status !== 0) fail("Installer dry-run failed", result.stderr || result.stdout);
  if (fs.existsSync(target)) fail("Installer dry-run created target directory");
}

function checkDemoInstall() {
  const demo = path.join(KIT_ROOT, "_demo-install");
  if (!fs.existsSync(demo)) return;
  const result = run(process.execPath, ["scripts/agent-policy-check.mjs", "--root", demo, "--skip-git"]);
  if (result.status !== 0) fail("Demo install policy check failed", result.stdout || result.stderr);
}

function main() {
  checkNodeSyntax();
  checkTemplatePlaceholders();
  checkInstallerDryRun();
  checkDemoInstall();

  if (process.exitCode) return;
  console.log("Agent-Setup kit validation passed.");
}

main();
