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
    "ACTIVE_TASKS",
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

function checkFreshInstallLifecycle() {
  const target = path.join(os.tmpdir(), `agent-setup-lifecycle-${Date.now()}`);
  try {
    let result = run(process.execPath, ["scripts/install-agent-setup.mjs", "--target", target, "--name", "Lifecycle", "--slug", "lifecycle", "--profile", "monorepo"]);
    if (result.status !== 0) return fail("Fresh installer run failed", result.stderr || result.stdout);
    const firstManifest = JSON.parse(fs.readFileSync(path.join(target, ".agent-setup-manifest.json"), "utf8"));

    const researchRel = "lead/research/sprint-grooming/2026-06-20-next-direction.md";
    fs.writeFileSync(path.join(target, researchRel), "# Grooming evidence\n\nValidated next direction.\n", "utf8");

    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "start"]);
    if (result.status !== 0 || !result.stdout.includes('"id": "DIAG-001"')) return fail("Diagnostics did not start independently of the planning gate", result.stderr || result.stdout);
    const completeDiagnosticFixture = (id) => {
      const reportFile = path.join(target, "lead", "diagnostics", "reports", `${id}.md`);
      let report = fs.readFileSync(reportFile, "utf8");
      report = report.replace("| FINDING-XXX | high | medium | — | — | — | — | — |", `| ${id}-F01 | high | high | architecture | source evidence | limitation | corrective action | architecture changes |`);
      fs.writeFileSync(reportFile, report, "utf8");
      return run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "complete", "--id", id, "--summary", `${id} validated`, "--areas", "architecture,security,reliability,testing,workflow"]);
    };
    result = completeDiagnosticFixture("DIAG-001");
    if (result.status !== 0) return fail("First diagnostics completion failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "start"]);
    if (result.status !== 0 || !result.stdout.includes('"id": "DIAG-002"') || !result.stdout.includes('"previousRun": "DIAG-001"')) return fail("Incremental diagnostics run did not reference its predecessor", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "block", "--reason", "validator pause"]);
    if (result.status !== 0 || !result.stdout.includes('"status": "blocked"')) return fail("Diagnostics block state failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "start"]);
    if (result.status !== 0 || !result.stdout.includes('"resumed": true')) return fail("Blocked diagnostics run did not resume without allocating a new ID", result.stderr || result.stdout);
    result = completeDiagnosticFixture("DIAG-002");
    if (result.status !== 0) return fail("Second diagnostics completion failed", result.stderr || result.stdout);

    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "plan", "status"]);
    if (result.status !== 0 || !result.stdout.includes('"readiness": "missing"') || !result.stdout.includes('"onboardingComplete": false')) return fail("Fresh planning readiness detection failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, ".cursor", "hooks", "session-start.mjs")], {
      input: JSON.stringify({ session_id: "planning-validation", composer_mode: "agent", is_background_agent: false }),
    });
    if (result.status !== 0 || !result.stdout.includes("PLANNING GATE")) return fail("Session hook did not inject the initial planning question", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "start", "--by", "validator"]);
    if (result.status === 0 || !result.stderr.includes("Initial planning choice is incomplete")) return fail("Autopilot started before the initial planning gate was resolved", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "plan", "choice", "--choice", "continue", "--notes", "validator accepted existing draft path"]);
    if (result.status !== 0 || !result.stdout.includes('"onboardingComplete": true')) return fail("Planning choice was not persisted", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "start", "--by", "validator"]);
    if (result.status !== 0) return fail("Autopilot start failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, ".cursor", "hooks", "session-start.mjs")], {
      input: JSON.stringify({ session_id: "autopilot-validation", composer_mode: "agent", is_background_agent: false }),
    });
    if (result.status !== 0 || !result.stdout.includes("AUTOPILOT IS RUNNING")) return fail("Session hook did not inject autopilot resume context", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "next"]);
    if (result.status !== 0 || !result.stdout.includes('"action": "build_fleet"')) return fail("Autopilot did not prioritize pending fleet setup", result.stderr || result.stdout);
    const initialConfigPath = path.join(target, "agent-project.config.json");
    const initialConfig = JSON.parse(fs.readFileSync(initialConfigPath, "utf8"));
    initialConfig.fleet.status = "ready";
    initialConfig.fleet.lastBuilt = "2026-06-20";
    fs.writeFileSync(initialConfigPath, `${JSON.stringify(initialConfig, null, 2)}\n`, "utf8");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "next"]);
    if (result.status !== 0 || !result.stdout.includes('"action": "groom_sprint_from_plan"') || !result.stdout.includes("PLAN-001")) return fail("Autopilot did not select the earliest unfinished plan item", result.stderr || result.stdout);

    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "sprint", "new", "--title", "Foundation", "--goal", "Validate sprint lifecycle", "--type", "delivery", "--source", "plan", "--source-ref", "PLAN-001"]);
    if (result.status !== 0) return fail("Sprint creation lifecycle failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "sprint", "new", "--title", "Premature expansion", "--goal", "Must be rejected", "--type", "improvement", "--source", "research", "--source-ref", researchRel]);
    if (result.status === 0) return fail("Research-sourced sprint was allowed while plan work remained");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "new", "--sprint", "SPRINT-001", "--title", "Lifecycle check", "--owner", "implementer", "--test-level", "unit"]);
    if (result.status !== 0) return fail("Task creation lifecycle failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "new", "--sprint", "SPRINT-001", "--title", "Ordering check", "--owner", "implementer", "--test-level", "none — validator"]);
    if (result.status !== 0) return fail("Second ordered task creation failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "order", "--id", "TASK-002", "--position", "1"]);
    if (result.status !== 0) return fail("Task reorder lifecycle failed", result.stderr || result.stdout);
    const firstOrder = fs.readFileSync(path.join(target, "lead", "tasks", "TASK-001.md"), "utf8");
    const secondOrder = fs.readFileSync(path.join(target, "lead", "tasks", "TASK-002.md"), "utf8");
    if (!/\*\*Sprint order\*\*\s*\|\s*`2`/i.test(firstOrder) || !/\*\*Sprint order\*\*\s*\|\s*`1`/i.test(secondOrder)) fail("Task reorder did not shift sprint positions atomically");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "sprint", "status", "--id", "SPRINT-001", "--status", "active"]);
    if (result.status !== 0) return fail("Sprint activation lifecycle failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "next"]);
    if (result.status !== 0 || !result.stdout.includes('"action": "delegate_task"') || !result.stdout.includes('"task": "TASK-002"')) return fail("Autopilot did not select the first ordered ready task", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "status", "--id", "TASK-001", "--status", "review", "--agent", "implementer"]);
    if (result.status !== 0) return fail("Task status lifecycle failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, ".cursor", "hooks", "after-file-edit.mjs")], {
      input: JSON.stringify({ file_path: path.join(target, "lead", "tasks", "TASK-001.md"), agent_name: "implementer" }),
    });
    if (result.status !== 0) return fail("Task transition hook failed", result.stderr || result.stdout);
    let queue = fs.readFileSync(path.join(target, "lead", "TEST_QUEUE.md"), "utf8");
    if (!/\|\s*TASK-001\s*\|.*\|\s*pending\s*\|/i.test(queue)) fail("Review transition did not enqueue TASK-001 for testing");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "report", "new", "--task", "TASK-001"]);
    if (result.status !== 0) return fail("Test report lifecycle failed", result.stderr || result.stdout);
    const task = fs.readFileSync(path.join(target, "lead", "tasks", "TASK-001.md"), "utf8");
    if (!task.includes("lead/test-reports/TASK-001-")) fail("Generated test report was not linked from TASK-001");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "next"]);
    if (result.status !== 0 || !result.stdout.includes('"action": "test_and_review_task"') || !result.stdout.includes('"task": "TASK-001"')) return fail("Autopilot did not prioritize review/testing", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "checkpoint", "--action", "test_and_review_task", "--outcome", "report created", "--sprint", "SPRINT-001", "--task", "TASK-001"]);
    if (result.status !== 0 || !result.stdout.includes('"cycle": 1')) return fail("Autopilot checkpoint failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "stop", "--reason", "validator stop"]);
    if (result.status !== 0 || !result.stdout.includes('"status": "stopped"')) return fail("Autopilot stop failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "autopilot", "next"]);
    if (result.status !== 0 || !result.stdout.includes('"action": "stop"')) return fail("Autopilot selected work after stop", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "plan", "reset", "--notes", "validator review"]);
    if (result.status !== 0 || !result.stdout.includes('"onboardingComplete": false')) return fail("Planning reset failed", result.stderr || result.stdout);
    const approvePlanningDoc = (relative, replacements) => {
      const file = path.join(target, relative);
      let text = fs.readFileSync(file, "utf8").replace("`draft`", "`approved`");
      for (const [from, to] of replacements) text = text.replace(from, to);
      fs.writeFileSync(file, text, "utf8");
    };
    approvePlanningDoc("docs/PROJECT_BRIEF.md", [["What problem should this project solve?", "Validated customer problem"], ["Define the smallest meaningful outcome.", "Deliver the validated primary workflow."]]);
    approvePlanningDoc("docs/ARCHITECTURE.md", [["<feature-or-domain>", "core-domain"], ["Describe users, external systems", "Users and external systems are defined"]]);
    approvePlanningDoc("docs/DEVELOPMENT_GUIDE.md", [["Add language, framework, formatting", "Stack conventions are documented for language, framework, formatting"]]);
    const completedPlanPath = path.join(target, "lead", "PROJECT_PLAN.md");
    fs.writeFileSync(completedPlanPath, fs.readFileSync(completedPlanPath, "utf8").replace("Define the first concrete project outcome", "Deliver the validated foundation"), "utf8");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "plan", "status"]);
    if (result.status !== 0 || !result.stdout.includes('"readiness": "existing"')) return fail("Existing planning readiness detection failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, ".cursor", "hooks", "session-start.mjs")], {
      input: JSON.stringify({ session_id: "planning-review-validation", composer_mode: "agent", is_background_agent: false }),
    });
    if (result.status !== 0 || !result.stdout.includes("review, expand, update, or continue")) return fail("Existing plan did not receive the review/expand/update prompt", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "plan", "complete", "--notes", "validator completed planning review"]);
    if (result.status !== 0 || !result.stdout.includes('"planRevision": 1')) return fail("Planning completion/revision failed", result.stderr || result.stdout);
    queue = fs.readFileSync(path.join(target, "lead", "TEST_QUEUE.md"), "utf8");
    if (!/\|\s*TASK-001\s*\|.*\|\s*report_created\s*\|/i.test(queue)) fail("Test report did not resolve the pending queue row");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "briefing"]);
    if (result.status !== 0 || !result.stdout.includes('"pendingTests"')) fail("Live briefing generation failed", result.stderr || result.stdout);

    const configPath = path.join(target, "agent-project.config.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    config.projectName = "Configured Lifecycle";
    config.stack = "Configured Stack";
    config.ownership = { "test-engineer": ["src/"] };
    fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
    result = run(process.execPath, [path.join(target, ".cursor", "hooks", "after-file-edit.mjs")], {
      input: JSON.stringify({ file_path: path.join(target, "src", "owned.js"), agent_name: "implementer" }),
    });
    if (!result.stderr.includes("BOUNDARY:")) fail("Out-of-domain edit did not emit an immediate boundary warning", result.stderr || result.stdout);
    const warnings = fs.readFileSync(path.join(target, "lead", "runs", "hook-warnings.jsonl"), "utf8");
    if (!warnings.includes('"event":"agentBoundary"')) fail("Boundary warning was not persisted for the next session");
    result = run(process.execPath, ["scripts/install-agent-setup.mjs", "--target", target, "--name", "Wrong CLI Name", "--slug", "wrong-cli", "--profile", "generic", "--force"]);
    if (result.status !== 0) return fail("Force installer run failed", result.stderr || result.stdout);
    const start = fs.readFileSync(path.join(target, "lead", "LEAD_USER_START.md"), "utf8");
    if (!start.includes("Configured Lifecycle") || !start.includes("Configured Stack") || !start.includes("TASK-001 (review)")) fail("Force update did not generate startup guidance from current config and active tasks");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "status", "--id", "TASK-001", "--status", "done", "--agent", "lead"]);
    if (result.status !== 0) return fail("Task closure lifecycle failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "status", "--id", "TASK-002", "--status", "cancelled", "--agent", "lead"]);
    if (result.status !== 0) return fail("Task cancellation lifecycle failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "sprint", "status", "--id", "SPRINT-001", "--status", "completed"]);
    if (result.status !== 0) return fail("Sprint completion lifecycle failed", result.stderr || result.stdout);
    const plan = fs.readFileSync(path.join(target, "lead", "PROJECT_PLAN.md"), "utf8");
    if (!/PLAN-001\s*\|[^\r\n]*\|\s*done\s*\|\s*SPRINT-001/i.test(plan)) fail("Sprint completion did not close its project-plan source item");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "adopt", "--id", "DIAG-002", "--findings", "DIAG-002-F01", "--title", "Diagnostic maintenance", "--goal", "Resolve the approved architecture limitation"]);
    if (result.status !== 0 || !result.stdout.includes("SPRINT-002")) return fail("Approved diagnostics proposal did not create the next maintenance sprint", result.stderr || result.stdout);
    const diagnosticSprint = fs.readFileSync(path.join(target, "lead", "sprints", "SPRINT-002.md"), "utf8");
    if (!/\*\*Source\*\*\s*\|\s*`diagnostic`/i.test(diagnosticSprint) || !diagnosticSprint.includes("DIAG-002-MAINTENANCE.md")) fail("Diagnostic maintenance sprint lost its approved source");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "diagnostics", "adopt", "--id", "DIAG-002", "--findings", "all"]);
    if (result.status === 0) fail("Diagnostics proposal was adopted twice");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "sprint", "new", "--title", "Evidence-backed next", "--goal", "Validate post-plan grooming", "--type", "improvement", "--source", "research", "--source-ref", researchRel]);
    if (result.status !== 0 || !result.stdout.includes("SPRINT-003")) return fail("Research-sourced sprint was not created after plan exhaustion", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-policy-check.mjs"), "--root", target, "--skip-git"]);
    if (result.status !== 0) return fail("Completed sprint lifecycle failed final policy validation", result.stdout || result.stderr);

    result = run(process.execPath, ["scripts/install-agent-setup.mjs", "--target", target, "--name", "Lifecycle", "--slug", "lifecycle", "--profile", "monorepo"]);
    if (result.status !== 0) return fail("Installer re-run failed", result.stderr || result.stdout);
    const secondManifest = JSON.parse(fs.readFileSync(path.join(target, ".agent-setup-manifest.json"), "utf8"));
    if (secondManifest.files.length !== firstManifest.files.length) fail("Installer re-run lost managed manifest entries");
  } finally {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

function checkLegacyTaskMigration() {
  const target = path.join(os.tmpdir(), `agent-setup-migration-${Date.now()}`);
  try {
    let result = run(process.execPath, ["scripts/install-agent-setup.mjs", "--target", target, "--name", "Migration", "--slug", "migration", "--profile", "generic"]);
    if (result.status !== 0) return fail("Migration fixture install failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "plan", "choice", "--choice", "continue"]);
    if (result.status !== 0) return fail("Migration planning gate setup failed", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "sprint", "new", "--title", "Legacy migration", "--goal", "Adopt ordered sprint metadata", "--type", "maintenance", "--source", "plan", "--source-ref", "PLAN-001"]);
    if (result.status !== 0) return fail("Migration sprint creation failed", result.stderr || result.stdout);
    const legacy = "# TASK-001: Legacy\n\n| Field | Value |\n|-------|-------|\n| **Status** | `backlog` |\n| **Owner** | `implementer` |\n\n## Goal\n\nMigrate me.\n\n## Log\n\n| Timestamp | Agent | Entry |\n|-----------|-------|-------|\n| 2026-01-01 | lead | Legacy task |\n";
    fs.writeFileSync(path.join(target, "lead", "tasks", "TASK-001.md"), legacy, "utf8");
    result = run(process.execPath, [path.join(target, "scripts", "agent-kit.mjs"), "task", "migrate", "--sprint", "SPRINT-001"]);
    if (result.status !== 0) return fail("Legacy task migration failed", result.stderr || result.stdout);
    const migrated = fs.readFileSync(path.join(target, "lead", "tasks", "TASK-001.md"), "utf8");
    if (!migrated.includes("| **Sprint** | `SPRINT-001` |") || !migrated.includes("| **Sprint order** | `1` |")) fail("Legacy task migration did not insert ordered sprint metadata");
  } finally {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

function checkIdeationLifecycle() {
  const target = path.join(os.tmpdir(), `agent-setup-ideation-${Date.now()}`);
  try {
    let result = run(process.execPath, ["scripts/install-agent-setup.mjs", "--target", target, "--name", "Idea Lab", "--slug", "idea-lab", "--profile", "generic"]);
    if (result.status !== 0) return fail("Ideation fixture install failed", result.stderr || result.stdout);
    const kit = path.join(target, "scripts", "agent-kit.mjs");
    result = run(process.execPath, [kit, "idea", "status"]);
    if (result.status !== 0 || !result.stdout.includes('"eligible": true')) return fail("Fresh project was not eligible for ideation", result.stderr || result.stdout);
    result = run(process.execPath, [kit, "idea", "start", "--prompt", "I want to build something useful with a local model but have no idea yet"]);
    if (result.status !== 0 || !result.stdout.includes('"id": "IDEA-001"')) return fail("Ideation run did not start", result.stderr || result.stdout);
    result = run(process.execPath, [kit, "idea", "block", "--reason", "awaiting hardware details"]);
    if (result.status !== 0 || !result.stdout.includes('"status": "blocked"')) return fail("Ideation block state failed", result.stderr || result.stdout);
    result = run(process.execPath, [kit, "idea", "start", "--prompt", "ignored on resume"]);
    if (result.status !== 0 || !result.stdout.includes('"resumed": true')) return fail("Blocked ideation did not resume", result.stderr || result.stdout);
    result = run(process.execPath, [kit, "idea", "complete", "--id", "IDEA-001", "--selected", "Local knowledge assistant"]);
    if (result.status === 0) return fail("Incomplete ideation was allowed to complete");

    const researchPath = path.join(target, "lead", "ideation", "research", "IDEA-001.md");
    let research = fs.readFileSync(researchPath, "utf8");
    research = research
      .replace("https://example.com/source-one", "https://ollama.com/library/llama3.2")
      .replace("https://example.com/source-two", "https://ai.google.dev/gemma/docs")
      .replace(/\| OPTION-1 \|[^\n]+/, "| Local knowledge assistant | Private document users | Search and summarize local files | 5 | 5 | 4 | 4 | cited runtime docs | retrieval quality |")
      .replace(/\| OPTION-2 \|[^\n]+/, "| Offline meeting analyst | Teams with private recordings | Transcribe and extract actions | 4 | 4 | 3 | 3 | cited model docs | audio pipeline |")
      .replace(/\| OPTION-3 \|[^\n]+/, "| Local code explainer | Learners | Explain repositories privately | 4 | 4 | 4 | 2 | cited model docs | crowded category |")
      .replace(/## Recommendation[\s\S]*?(?=\n## User decision)/, "## Recommendation\n\n- Recommended concept: Local knowledge assistant\n- Why it wins: Strong privacy value and local-model fit\n- Smallest useful version: Index and answer questions over one folder\n- What evidence could invalidate it: Unacceptable retrieval quality\n- Runner-up and when it would be preferable: Meeting analyst for audio-first users\n");
    fs.writeFileSync(researchPath, research, "utf8");

    const approve = (relative, replacements) => {
      const file = path.join(target, relative);
      let text = fs.readFileSync(file, "utf8").replace("`draft`", "`approved`");
      for (const [from, to] of replacements) text = text.replace(from, to);
      fs.writeFileSync(file, text, "utf8");
    };
    approve("docs/PROJECT_BRIEF.md", [["What problem should this project solve?", "Users need private answers from local documents."], ["Define the smallest meaningful outcome.", "Answer cited questions over one local folder."]]);
    approve("docs/ARCHITECTURE.md", [["<feature-or-domain>", "local-knowledge"], ["Describe users, external systems", "Local users, filesystem, embedding index, and Ollama runtime"]]);
    approve("docs/DEVELOPMENT_GUIDE.md", [["Add language, framework, formatting", "TypeScript, modular feature folders, formatting, tests, and local runtime conventions"]]);
    const planPath = path.join(target, "lead", "PROJECT_PLAN.md");
    fs.writeFileSync(planPath, fs.readFileSync(planPath, "utf8").replace("Define the first concrete project outcome", "Deliver cited question answering over one local folder"), "utf8");

    result = run(process.execPath, [kit, "idea", "complete", "--id", "IDEA-001", "--selected", "Local knowledge assistant"]);
    if (result.status !== 0 || !result.stdout.includes('"leadHandoff"') || !result.stdout.includes("review/expand/update/continue")) return fail("Completed ideation did not hand off to Lead review", result.stderr || result.stdout);
    const planningState = JSON.parse(fs.readFileSync(path.join(target, "lead", "PLANNING_STATE.json"), "utf8"));
    if (planningState.onboardingComplete !== false || !planningState.notes.includes("IDEA-001")) fail("Ideation did not reopen the Lead planning gate");
    result = run(process.execPath, [kit, "idea", "start", "--prompt", "overwrite the established project"]);
    if (result.status === 0 || !result.stderr.includes("substantive plan already exists")) fail("Established project accepted a second ideation run", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, ".cursor", "hooks", "after-file-edit.mjs")], {
      input: JSON.stringify({ file_path: path.join(target, "src", "forbidden.js"), agent_name: "project-ideator" }),
    });
    if (!result.stderr.includes("project-ideator may not edit")) fail("Ideation edit boundary did not warn on product code", result.stderr || result.stdout);
    result = run(process.execPath, [path.join(target, "scripts", "agent-policy-check.mjs"), "--root", target, "--skip-git"]);
    if (result.status !== 0) fail("Ideation lifecycle failed policy validation", result.stdout || result.stderr);
  } finally {
    fs.rmSync(target, { recursive: true, force: true });
  }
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
  checkFreshInstallLifecycle();
  checkIdeationLifecycle();
  checkLegacyTaskMigration();
  checkDemoInstall();

  if (process.exitCode) return;
  console.log("Agent-Setup kit validation passed.");
}

main();
