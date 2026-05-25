#!/usr/bin/env node
/**
 * sessionStart — inject project bootstrap context into new Agent chats.
 */
import {
  readStdinJson,
  writeStdoutJson,
  PROJECT_ROOT,
  parseProjectSnapshot,
  loadProjectConfig,
} from "./hook-utils.mjs";

const input = readStdinJson();
const cfg = loadProjectConfig();
const { phase, mvp, nextReady, hasLocks } = parseProjectSnapshot();

const mode = input.composer_mode ?? "agent";
const isBg = input.is_background_agent ? "background" : "interactive";
const prefix = cfg.agentPrefix || "dev";
const forbidden = (cfg.leadForbiddenPaths || cfg.codePaths || [])
  .map((p) => `\`${p}\``)
  .join(", ");
const designKickoff = cfg.integrations?.designKickoff;

const additional_context = [
  `## ${cfg.projectName} — session hook (auto)`,
  "",
  `**Snapshot:** ${phase} | ${mvp}`,
  `**Next ready:** ${nextReady}`,
  `**File locks:** ${hasLocks ? "ACTIVE — read lead/AgentOwnership.md" : "none"}`,
  `**Session:** ${mode} (${isBg})`,
  "",
  "### If you are LEAD this chat",
  "- Attach rule `lead-session` if not already (@ Rules).",
  "- Read: lead/LEAD_PLAYBOOK.md §2, lead/ProjectState.md, lead/HANDOFF.md §1+§3.",
  `- Orchestrate only — no edits under ${forbidden || "product code paths"}.`,
  "- Work via lead/tasks/TASK-XXX.md; you set `done` after review.",
  `- Delegate: \`Use the <${prefix}-*> subagent to complete TASK-XXX\`.`,
  designKickoff?.enabled && designKickoff?.askOnLeadStart
    ? "- If design docs are missing/thin: ask whether to run `/design-stitch` in prompt-only mode."
    : "",
  "- Commands: /lead-status, /lead-delegate, /lead-handoff, /design-stitch",
  "",
  "### If you are a dev subagent (Task tool)",
  "- Read ONLY your assigned lead/tasks/TASK-XXX.md.",
  "- Set status `review` when done, NOT `done`. Update ProjectState row + release lock.",
  "",
  "### Docs",
  `- lead/LEAD_CHEATSHEET.md · AGENTS.md · ${cfg.architectureDoc || "docs/ARCHITECTURE.md"}`,
].join("\n");

const envPrefix = cfg.envPrefix || "AP";

writeStdoutJson({
  env: {
    [`${envPrefix}_PROJECT_ROOT`]: PROJECT_ROOT,
    [`${envPrefix}_SESSION_ID`]: input.session_id ?? "",
    [`${envPrefix}_COMPOSER_MODE`]: mode,
  },
  additional_context,
});
