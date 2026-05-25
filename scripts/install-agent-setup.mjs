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
    defaultAgents: [
      { id: "dev-core", domain: "Core app, config, shared modules, persistence" },
      { id: "dev-ui", domain: "UI, pages, components, styling" },
      { id: "qa-review", domain: "Acceptance checks, regression notes" },
      { id: "design-research", domain: "Post-MVP research docs only - no product code" },
    ],
  },
  next: {
    stack: "Next.js + TypeScript",
    codePaths: ["app/", "components/", "lib/", "src/"],
    leadForbiddenPaths: ["app/", "components/", "lib/", "src/"],
    codePathsGlob: "app/**,components/**,lib/**,src/**",
    defaultAgents: [
      { id: "dev-core", domain: "App Router, server actions, API routes, data access" },
      { id: "dev-ui", domain: "React components, pages, styling, accessibility" },
      { id: "qa-review", domain: "Acceptance checks, regression notes" },
      { id: "design-research", domain: "Post-MVP research docs only - no product code" },
    ],
  },
  "node-api": {
    stack: "Node.js API",
    codePaths: ["src/", "routes/", "controllers/", "services/", "lib/"],
    leadForbiddenPaths: ["src/", "routes/", "controllers/", "services/", "lib/"],
    codePathsGlob: "src/**,routes/**,controllers/**,services/**,lib/**",
    defaultAgents: [
      { id: "dev-core", domain: "API routes, services, persistence, config" },
      { id: "dev-ui", domain: "Admin/client UI if present" },
      { id: "qa-review", domain: "Acceptance checks, regression notes" },
      { id: "design-research", domain: "Post-MVP research docs only - no product code" },
    ],
  },
  python: {
    stack: "Python application",
    codePaths: ["src/", "app/", "tests/"],
    leadForbiddenPaths: ["src/", "app/"],
    codePathsGlob: "src/**,app/**,tests/**",
    defaultAgents: [
      { id: "dev-core", domain: "Python modules, services, persistence, config" },
      { id: "dev-ui", domain: "UI/templates if present" },
      { id: "qa-review", domain: "Acceptance checks, pytest/regression notes" },
      { id: "design-research", domain: "Post-MVP research docs only - no product code" },
    ],
  },
  game: {
    stack: "Game project",
    codePaths: ["src/", "scripts/", "objects/", "rooms/"],
    leadForbiddenPaths: ["src/", "scripts/", "objects/", "rooms/"],
    codePathsGlob: "src/**,scripts/**,objects/**,rooms/**",
    defaultAgents: [
      { id: "dev-core", domain: "Game systems, data, tools, integration" },
      { id: "dev-ui", domain: "HUD, menus, presentation, UX" },
      { id: "qa-review", domain: "Acceptance checks, playtest/regression notes" },
      { id: "design-research", domain: "Post-MVP research docs only - no product code" },
    ],
  },
};

const PROTECTED_EXISTING_FILES = new Set([
  "agent-project.config.json",
  "AGENTS.md",
  "lead/ProjectState.md",
  "lead/HANDOFF.md",
  "lead/DecisionLog.md",
  "lead/AgentOwnership.md",
  "lead/PENDING_DECISIONS.md",
  "lead/LESSONS.md",
  "lead/SystemDependencies.md",
  "lead/ADR/ADR-001-agent-setup-workflow.md",
  "lead/research/POST_MVP_RESEARCH.md",
]);

function usage() {
  const profiles = Object.keys(PROFILES).join(", ");
  return [
    "Usage: node install-agent-setup.mjs [--target DIR] [--name NAME] [--slug slug]",
    "       [--profile generic|next|node-api|python|game] [--force] [--dry-run]",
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

function buildVars(args, profile) {
  const slugEnv = args.slug.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  return {
    PROJECT_NAME: args.name,
    PROJECT_SLUG: args.slug,
    PROJECT_SLUG_ENV: slugEnv,
    STACK: profile.stack,
    AGENT_PREFIX: "dev",
    MVP_TASK_COUNT: "9",
    ARCH_DOC: "docs/ARCHITECTURE.md",
    DESIGN_DOC: "docs/DEVELOPMENT_GUIDE.md",
    FORBIDDEN_PATHS_LIST: profile.leadForbiddenPaths.map((p) => `\`${p}\``).join(", "),
    CODE_PATHS_GLOB: profile.codePathsGlob,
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
    defaultAgents: profile.defaultAgents,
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
  const vars = buildVars(args, profile);
  const actions = [];
  const manifest = {
    kitVersion: "1.1.0",
    installedAt: new Date().toISOString(),
    profile: args.profile,
    projectName: args.name,
    projectSlug: args.slug,
    files: [],
  };

  if (!args.dryRun) fs.mkdirSync(args.target, { recursive: true });

  for (const src of walk(TEMPLATES)) {
    const rel = toPosix(path.relative(TEMPLATES, src));
    const dest = path.join(args.target, rel);
    const exists = fs.existsSync(dest);
    const protectedExisting = exists && PROTECTED_EXISTING_FILES.has(rel);

    if (exists && (!args.force || protectedExisting)) {
      actions.push({ action: "skip", rel, reason: protectedExisting ? "protected existing file" : "exists" });
      continue;
    }

    const backup = exists ? backupExisting(dest, args.target, backupRoot, args.dryRun) : null;
    const isBinary = /\.(png|jpg|jpeg|gif|ico|webp)$/i.test(src);

    if (isBinary) {
      copyBinary(src, dest, args.dryRun);
      manifest.files.push({ path: rel, binary: true });
    } else {
      const content = substitute(fs.readFileSync(src, "utf8"), vars);
      writeText(dest, content, args.dryRun);
      manifest.files.push({ path: rel, sha256: sha256(content) });
    }

    actions.push({ action: exists ? "overwrite" : "write", rel, backup });
  }

  const configRel = "agent-project.config.json";
  const configPath = path.join(args.target, configRel);
  if (fs.existsSync(configPath)) {
    actions.push({ action: "skip", rel: configRel, reason: "existing project config" });
  } else {
    const config = createConfig(args, profile);
    const content = JSON.stringify(config, null, 2) + "\n";
    writeText(configPath, content, args.dryRun);
    manifest.files.push({ path: configRel, sha256: sha256(content) });
    actions.push({ action: "write", rel: configRel });
  }

  const manifestPath = path.join(args.target, MANIFEST_NAME);
  const manifestContent = JSON.stringify(manifest, null, 2) + "\n";
  const existingManifest = loadJsonIfExists(manifestPath);
  const manifestExists = fs.existsSync(manifestPath);
  if (existingManifest && args.force) {
    backupExisting(manifestPath, args.target, backupRoot, args.dryRun);
  }
  writeText(manifestPath, manifestContent, args.dryRun);
  actions.push({ action: manifestExists ? "overwrite" : "write", rel: MANIFEST_NAME });

  const written = actions.filter((a) => a.action === "write").length;
  const overwritten = actions.filter((a) => a.action === "overwrite").length;
  const skipped = actions.filter((a) => a.action === "skip").length;

  const prefix = args.dryRun ? "Dry run: " : "";
  console.log(`\n${prefix}Installed Agent-Setup -> ${args.target}`);
  console.log(`  Profile: ${args.profile}`);
  console.log(`  Writes: ${written}, overwrites: ${overwritten}, skipped: ${skipped}`);
  const hasBackups = actions.some((a) => a.backup);
  if (hasBackups) console.log(`  Backups: ${backupRoot}`);

  for (const item of actions) {
    if (item.action === "skip") console.log(`  skip      ${item.rel} (${item.reason})`);
    else if (item.action === "overwrite") console.log(`  overwrite ${item.rel}${item.backup ? ` (backup: ${item.backup})` : ""}`);
    else console.log(`  write     ${item.rel}`);
  }

  console.log("\nNext:");
  console.log("  1. Edit agent-project.config.json + lead/ProjectState.md");
  console.log("  2. Create docs/DEVELOPMENT_GUIDE.md and docs/ARCHITECTURE.md");
  console.log("  3. Reload Cursor - attach @lead-session, paste lead/LEAD_USER_START.md");
  console.log("  4. node scripts/agent-policy-check.mjs");
}

main();
