#!/usr/bin/env node
/**
 * Install Agent-Setup templates into a target project.
 *
 * Usage:
 *   node install-agent-setup.mjs --target . --name "My App" --slug my-app
 *   node install-agent-setup.mjs --target . --profile next --dry-run
 *   node install-agent-setup.mjs --target C:\proj --force
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATES = path.join(KIT_ROOT, "templates");
const MANIFEST_NAME = ".agent-setup-manifest.json";

const PROFILES = {
  generic: {
    stack: "Describe your stack in agent-project.config.json",
    codePaths: ["src/", "lib/", "app/"],
    leadForbiddenPaths: ["src/", "lib/", "app/"],
    codePathsGlob: "src/**,lib/**,app/**",
    testCommands: [],
  },
  next: {
    stack: "Next.js + TypeScript",
    codePaths: ["app/", "components/", "lib/", "src/"],
    leadForbiddenPaths: ["app/", "components/", "lib/", "src/"],
    codePathsGlob: "app/**,components/**,lib/**,src/**",
    testCommands: ["npm test -- --runInBand", "npm run lint", "npm run build"],
  },
  "node-api": {
    stack: "Node.js API",
    codePaths: ["src/", "routes/", "controllers/", "services/", "lib/"],
    leadForbiddenPaths: ["src/", "routes/", "controllers/", "services/", "lib/"],
    codePathsGlob: "src/**,routes/**,controllers/**,services/**,lib/**",
    testCommands: ["npm test", "npm run lint"],
  },
  python: {
    stack: "Python application",
    codePaths: ["src/", "app/", "tests/"],
    leadForbiddenPaths: ["src/", "app/"],
    codePathsGlob: "src/**,app/**,tests/**",
    testCommands: ["python -m pytest", "python -m ruff check ."],
  },
  game: {
    stack: "Game project",
    codePaths: ["src/", "scripts/", "objects/", "rooms/"],
    leadForbiddenPaths: ["src/", "scripts/", "objects/", "rooms/"],
    codePathsGlob: "src/**,scripts/**,objects/**,rooms/**",
    testCommands: [],
  },
  monorepo: {
    stack: "Monorepo - discover package stacks during fleet bootstrap",
    codePaths: ["apps/", "packages/", "services/"],
    leadForbiddenPaths: ["apps/", "packages/", "services/"],
    codePathsGlob: "apps/**,packages/**,services/**",
    testCommands: ["npm test", "pnpm -r test", "turbo run test"],
  },
  fullstack: {
    stack: "Full-stack application - confirm frontend/backend boundaries during fleet bootstrap",
    codePaths: ["frontend/", "backend/", "shared/", "src/", "app/"],
    leadForbiddenPaths: ["frontend/", "backend/", "shared/", "src/", "app/"],
    codePathsGlob: "frontend/**,backend/**,shared/**,src/**,app/**",
    testCommands: ["npm test", "npm run lint", "npm run build"],
  },
};

const BOOTSTRAP_AGENTS = [
  { id: "implementer", domain: "Temporary scoped implementation fallback until fleet bootstrap" },
  { id: "test-engineer", domain: "Targeted tests, test creation tasks, durable reports" },
  { id: "researcher", domain: "Bounded evidence and decision support - no product code" },
];

const PROTECTED_EXISTING_FILES = new Set([
  "agent-project.config.json",
  "AGENTS.md",
  "lead/ProjectState.md",
  "lead/PROJECT_PLAN.md",
  "lead/SPRINTS.md",
  "lead/AUTOPILOT.json",
  "lead/PLANNING_STATE.json",
  "lead/diagnostics/DIAGNOSTICS_STATE.json",
  "lead/errors/ERROR_STATE.json",
  "lead/ideation/IDEATION_STATE.json",
  "docs/PROJECT_BRIEF.md",
  "docs/ARCHITECTURE.md",
  "docs/DEVELOPMENT_GUIDE.md",
  "lead/HANDOFF.md",
  "lead/DecisionLog.md",
  "lead/AgentOwnership.md",
  "lead/PENDING_DECISIONS.md",
  "lead/LESSONS.md",
  "lead/LESSONS_INBOX.md",
  "lead/TEST_QUEUE.md",
  "lead/SystemDependencies.md",
  "lead/ADR/ADR-001-agent-setup-workflow.md",
  "lead/research/POST_MVP_RESEARCH.md",
]);

function usage() {
  const profiles = Object.keys(PROFILES).join(", ");
  return [
    "Usage: node install-agent-setup.mjs [--target DIR] [--name NAME] [--slug slug]",
    "       [--profile generic|next|node-api|python|game|monorepo|fullstack] [--force] [--dry-run]",
    "",
    "Options:",
    "  --target DIR       Project root. Defaults to current directory.",
    "  --name NAME        Human display name for the project.",
    "  --slug slug        Short id used in generated config.",
    `  --profile NAME     Stack profile. Available: ${profiles}. Default: generic.`,
    "  --force            Refresh template-managed files, backing up overwritten files.",
    "  --dry-run          Print planned writes/skips without changing files.",
    "  --backup-dir DIR   Override backup directory for force overwrites.",
  ].join("\n");
}

function parseArgs(argv) {
  const out = {
    target: process.cwd(),
    name: "Your Project",
    slug: "your-project",
    profile: "generic",
    force: false,
    dryRun: false,
    backupDir: null,
  };

  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--target" && argv[i + 1]) out.target = path.resolve(argv[++i]);
    else if (a === "--name" && argv[i + 1]) out.name = argv[++i];
    else if (a === "--slug" && argv[i + 1]) out.slug = argv[++i];
    else if (a === "--profile" && argv[i + 1]) out.profile = argv[++i];
    else if (a === "--backup-dir" && argv[i + 1]) out.backupDir = path.resolve(argv[++i]);
    else if (a === "--force") out.force = true;
    else if (a === "--dry-run") out.dryRun = true;
    else if (a === "--help") {
      console.log(usage());
      process.exit(0);
    } else {
      console.error(`Unknown or incomplete argument: ${a}\n`);
      console.error(usage());
      process.exit(2);
    }
  }

  if (!PROFILES[out.profile]) {
    console.error(`Unknown profile "${out.profile}". Available: ${Object.keys(PROFILES).join(", ")}`);
    process.exit(2);
  }

  return out;
}

function walk(dir) {
  const entries = [];
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, name.name);
    if (name.isDirectory()) entries.push(...walk(full));
    else entries.push(full);
  }
  return entries.sort();
}

function substitute(text, vars) {
  let out = text;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  return out;
}

function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function toPosix(rel) {
  return rel.replace(/\\/g, "/");
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function loadJsonIfExists(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function backupExisting(dest, target, backupRoot, dryRun) {
  if (!fs.existsSync(dest)) return null;
  const rel = toPosix(path.relative(target, dest));
  const backupPath = path.join(backupRoot, rel);
  if (!dryRun) {
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(dest, backupPath);
  }
  return toPosix(path.relative(target, backupPath));
}

function activeTaskSummary(root) {
  const dir = path.join(root, "lead", "tasks");
  if (!fs.existsSync(dir)) return "none";
  const active = [];
  for (const file of fs.readdirSync(dir).filter((name) => /^TASK-\d{3}\.md$/i.test(name)).sort()) {
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    const status = text.match(/\|\s*\*\*Status\*\*\s*\|\s*`([^`]+)`/i)?.[1];
    if (["in_progress", "review"].includes(status)) active.push(`${file.slice(0, -3)} (${status})`);
  }
  return active.join(", ") || "none";
}

function buildVars(args, profile, config = null) {
  const projectName = config?.projectName || args.name;
  const projectSlug = config?.projectSlug || args.slug;
  const slugEnv = projectSlug.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const codePaths = config?.codePaths || profile.codePaths;
  return {
    PROJECT_NAME: projectName,
    PROJECT_SLUG: projectSlug,
    PROJECT_SLUG_ENV: slugEnv,
    STACK: config?.stack || profile.stack,
    AGENT_PREFIX: config?.agentPrefix || "dev",
    MVP_TASK_COUNT: String(config?.mvpTaskCount || 9),
    ARCH_DOC: config?.architectureDoc || "docs/ARCHITECTURE.md",
    DESIGN_DOC: config?.designDoc || "docs/DEVELOPMENT_GUIDE.md",
    FORBIDDEN_PATHS_LIST: (config?.leadForbiddenPaths || profile.leadForbiddenPaths).map((p) => `\`${p}\``).join(", "),
    CODE_PATHS_GLOB: codePaths.map((p) => `${p.replace(/\/$/, "")}/**`).join(","),
    ACTIVE_TASKS: activeTaskSummary(args.target),
  };
}

function createConfig(args, profile) {
  const slugEnv = args.slug.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const example = JSON.parse(fs.readFileSync(path.join(KIT_ROOT, "agent-project.config.example.json"), "utf8"));
  return {
    ...example,
    projectName: args.name,
    projectSlug: args.slug,
    stack: profile.stack,
    codePaths: profile.codePaths,
    leadForbiddenPaths: profile.leadForbiddenPaths,
    envPrefix: slugEnv.slice(0, 12) || "AP",
    defaultAgents: BOOTSTRAP_AGENTS,
    fleet: { ...example.fleet, status: "pending", lastBuilt: null },
    ownership: {},
    testing: { ...example.testing, preferredCommands: profile.testCommands || [] },
    integrations: example.integrations,
  };
}

function writeText(dest, content, dryRun) {
  if (dryRun) return;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content, "utf8");
}

function copyBinary(src, dest, dryRun) {
  if (dryRun) return;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function main() {
  const args = parseArgs(process.argv);
  const profile = PROFILES[args.profile];

  if (!fs.existsSync(TEMPLATES)) {
    console.error("Missing templates/ - run from Agent-Setup kit root.");
    process.exit(1);
  }

  const backupRoot =
    args.backupDir || path.join(args.target, ".agent-setup-backups", timestamp());
  const existingConfig = loadJsonIfExists(path.join(args.target, "agent-project.config.json"));
  const vars = buildVars(args, profile, existingConfig);
  const actions = [];
  const manifest = {
    kitVersion: "2.2.0",
    installedAt: new Date().toISOString(),
    profile: args.profile,
    projectName: args.name,
    projectSlug: args.slug,
    files: [],
  };
  const manifestPath = path.join(args.target, MANIFEST_NAME);
  const existingManifest = loadJsonIfExists(manifestPath);
  const previousFiles = new Map((existingManifest?.files ?? []).map((file) => [file.path, file]));

  if (!args.dryRun) fs.mkdirSync(args.target, { recursive: true });

  for (const src of walk(TEMPLATES)) {
    const rel = toPosix(path.relative(TEMPLATES, src));
    const dest = path.join(args.target, rel);
    const exists = fs.existsSync(dest);
    const protectedExisting = exists && PROTECTED_EXISTING_FILES.has(rel);

    if (exists && (!args.force || protectedExisting)) {
      if (previousFiles.has(rel)) manifest.files.push(previousFiles.get(rel));
      actions.push({ action: "skip", rel, reason: protectedExisting ? "protected existing file" : "exists" });
      continue;
    }

    const backup = exists ? backupExisting(dest, args.target, backupRoot, args.dryRun) : null;
    const isBinary = /\.(png|jpg|jpeg|gif|ico|webp)$/i.test(src);

    if (isBinary) {
      copyBinary(src, dest, args.dryRun);
      manifest.files.push({ path: rel, binary: true, sha256: sha256(fs.readFileSync(src)) });
    } else {
      const content = substitute(fs.readFileSync(src, "utf8"), vars);
      writeText(dest, content, args.dryRun);
      manifest.files.push({ path: rel, sha256: sha256(content) });
    }

    actions.push({ action: exists ? "overwrite" : "write", rel, backup });
  }

  if (args.force && existingManifest?.files) {
    const currentPaths = new Set(manifest.files.map((file) => file.path));
    for (const previous of existingManifest.files) {
      if (currentPaths.has(previous.path) || PROTECTED_EXISTING_FILES.has(previous.path)) continue;
      const obsolete = path.join(args.target, previous.path);
      if (!fs.existsSync(obsolete) || !fs.statSync(obsolete).isFile()) continue;
      const unchanged = previous.sha256 && sha256(fs.readFileSync(obsolete)) === previous.sha256;
      if (!unchanged) {
        actions.push({ action: "skip", rel: previous.path, reason: "obsolete but locally modified" });
        continue;
      }
      const backup = backupExisting(obsolete, args.target, backupRoot, args.dryRun);
      if (!args.dryRun) fs.unlinkSync(obsolete);
      actions.push({ action: "remove", rel: previous.path, backup });
    }
  }

  const configRel = "agent-project.config.json";
  const configPath = path.join(args.target, configRel);
  if (fs.existsSync(configPath)) {
    if (previousFiles.has(configRel)) manifest.files.push(previousFiles.get(configRel));
    actions.push({ action: "skip", rel: configRel, reason: "existing project config" });
  } else {
    const config = createConfig(args, profile);
    const content = JSON.stringify(config, null, 2) + "\n";
    writeText(configPath, content, args.dryRun);
    manifest.files.push({ path: configRel, sha256: sha256(content) });
    actions.push({ action: "write", rel: configRel });
  }

  const manifestContent = JSON.stringify(manifest, null, 2) + "\n";
  const manifestExists = fs.existsSync(manifestPath);
  if (existingManifest && args.force) {
    backupExisting(manifestPath, args.target, backupRoot, args.dryRun);
  }
  writeText(manifestPath, manifestContent, args.dryRun);
  actions.push({ action: manifestExists ? "overwrite" : "write", rel: MANIFEST_NAME });

  const written = actions.filter((a) => a.action === "write").length;
  const overwritten = actions.filter((a) => a.action === "overwrite").length;
  const skipped = actions.filter((a) => a.action === "skip").length;
  const removed = actions.filter((a) => a.action === "remove").length;

  const prefix = args.dryRun ? "Dry run: " : "";
  console.log(`\n${prefix}Installed Agent-Setup -> ${args.target}`);
  console.log(`  Profile: ${args.profile}`);
  console.log(`  Writes: ${written}, overwrites: ${overwritten}, removed: ${removed}, skipped: ${skipped}`);
  const hasBackups = actions.some((a) => a.backup);
  if (hasBackups) console.log(`  Backups: ${backupRoot}`);

  for (const item of actions) {
    if (item.action === "skip") console.log(`  skip      ${item.rel} (${item.reason})`);
    else if (item.action === "overwrite") console.log(`  overwrite ${item.rel}${item.backup ? ` (backup: ${item.backup})` : ""}`);
    else if (item.action === "remove") console.log(`  remove    ${item.rel}${item.backup ? ` (backup: ${item.backup})` : ""}`);
    else console.log(`  write     ${item.rel}`);
  }

  console.log("\nNext:");
  console.log("  1. No project idea yet? Attach @idea-session and run /idea-start (optional, pre-plan only)");
  console.log("  2. Reload Cursor - attach @lead-session and run /lead-resume");
  console.log("  3. Answer /lead-plan: plan first, or review/expand/update/continue existing plans");
  console.log("  4. Run /lead-fleet to discover boundaries and build project-specific agents");
  console.log("  5. Fill lead/PROJECT_PLAN.md, then run /sprint-groom");
  console.log("  6. Create/activate SPRINT-001 and its ordered tasks");
  console.log("  7. node scripts/agent-policy-check.mjs");
}

main();
