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
  runPolicyCheck,
  readPendingTestQueue,
  readRecentHookWarnings,
  readAutopilotState,
} from "./hook-utils.mjs";

const input = readStdinJson();
const cfg = loadProjectConfig();
const { phase, mvp, nextReady, hasLocks, activeTasks, currentSprint, nextSprint } = parseProjectSnapshot();

const mode = input.composer_mode ?? "agent";
const isBg = input.is_background_agent ? "background" : "interactive";
const forbidden = (cfg.leadForbiddenPaths || cfg.codePaths || [])
  .map((p) => `\`${p}\``)
  .join(", ");
const designKickoff = cfg.integrations?.designKickoff;
const fleet = cfg.fleet || { status: "pending" };
const active = activeTasks.length
  ? activeTasks.map((task) => `${task.id} ${task.status} @${task.owner}`).join("; ")
  : "none";
const policy = runPolicyCheck({ skipGit: true });
const testQueue = readPendingTestQueue();
const warnings = readRecentHookWarnings();
const autopilot = readAutopilotState();

const additional_context = [
  `## ${cfg.projectName} — session hook (auto)`,
  "",
  `**Snapshot:** ${phase} | ${mvp}`,
  `**Next ready:** ${nextReady}`,
  `**File locks:** ${hasLocks ? "ACTIVE — read lead/AgentOwnership.md" : "none"}`,
  `**Active tasks:** ${active}`,
  `**Sprint:** current ${currentSprint} | next id ${nextSprint}`,
  `**Fleet:** ${fleet.status || "pending"}${fleet.lastBuilt ? ` (built ${fleet.lastBuilt})` : ""}`,
  `**Policy check:** ${policy.ok ? "PASS" : `ATTENTION — ${policy.summary}`}`,
  `**Test queue:** ${testQueue.length ? testQueue.join(", ") : "empty"}`,
  `**Autopilot:** ${autopilot.status || "idle"}${autopilot.stopRequested ? " (STOP REQUESTED)" : ""}${autopilot.currentAction ? ` | ${autopilot.currentAction}` : ""}`,
  warnings.length ? `**Recent hook warnings:** ${warnings.map((warning) => warning.message).join("; ")}` : "",
  `**Session:** ${mode} (${isBg})`,
  "",
  "### If you are LEAD this chat",
  autopilot.status === "running" && !autopilot.stopRequested
    ? "- AUTOPILOT IS RUNNING: read lead/AUTOPILOT.md and resume `/autopilot` control loop after consistency checks; do not wait for routine approval."
    : "",
  autopilot.stopRequested || autopilot.status === "stopped"
    ? "- Autopilot is stopped: do not resume autonomous work unless the user invokes `/autopilot` again."
    : "",
  "- Attach rule `lead-session` if not already (@ Rules).",
  "- Read: lead/LEAD_PLAYBOOK.md §2, lead/ProjectState.md, lead/HANDOFF.md §1+§3.",
  `- Orchestrate only — no edits under ${forbidden || "product code paths"}.`,
  "- Work via lead/tasks/TASK-XXX.md; you set `done` after review.",
  fleet.status !== "ready" ? "- Fleet is not ready: run `/lead-fleet` before implementation delegation." : "",
  "- Triage lead/LESSONS_INBOX.md; only verified prevention is promoted to LESSONS.md.",
  policy.ok ? "" : "- Resolve automatic policy-check findings before delegation.",
  "- Delegate: `Use the <project-specific-agent> subagent to complete TASK-XXX`.",
  designKickoff?.enabled && designKickoff?.askOnLeadStart
    ? "- If design docs are missing/thin: ask whether to run `/design-stitch` in prompt-only mode."
    : "",
  "- Commands: /autopilot, /autopilot-stop, /autopilot-status, /lead-resume, /lead-fleet, /sprint-groom, /task-new, /lead-delegate, /task-close, /sprint-close, /lead-handoff",
  "",
  "### If you are a dev subagent (Task tool)",
  "- Read your assigned task, linked docs, and relevant verified lessons.",
  "- Set status `review` when done, NOT `done`. Do not update ProjectState or locks.",
  "",
  "### Docs",
  `- lead/LEAD_CHEATSHEET.md · AGENTS.md · ${cfg.architectureDoc || "docs/ARCHITECTURE.md"}`,
].join("\n").replace(/\n{3,}/g, "\n\n");

const envPrefix = cfg.envPrefix || "AP";

writeStdoutJson({
  env: {
    [`${envPrefix}_PROJECT_ROOT`]: PROJECT_ROOT,
    [`${envPrefix}_SESSION_ID`]: input.session_id ?? "",
    [`${envPrefix}_COMPOSER_MODE`]: mode,
  },
  additional_context,
});
