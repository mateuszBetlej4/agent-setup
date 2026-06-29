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
  parsePlanningReadiness,
  readDiagnosticsState,
  readOpenErrors,
  readIdeationState,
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
const planning = parsePlanningReadiness();
const diagnostics = readDiagnosticsState();
const openErrors = readOpenErrors();
const ideation = readIdeationState();

const additional_context = [
  `## ${cfg.projectName} — session hook (auto)`,
  "",
  `**Snapshot:** ${phase} | ${mvp}`,
  `**Next ready:** ${nextReady}`,
  `**File locks:** ${hasLocks ? "ACTIVE — read lead/AgentOwnership.md" : "none"}`,
  `**Active tasks:** ${active}`,
  `**Sprint:** current ${currentSprint} | next id ${nextSprint}`,
  `**Fleet:** ${fleet.status || "pending"}${fleet.lastBuilt ? ` (built ${fleet.lastBuilt})` : ""}`,
  `**Policy check:** ${policy.ok === true ? "PASS" : policy.skipped ? `UNAVAILABLE — ${policy.summary}` : `ATTENTION — ${policy.summary}`}`,
  `**Test queue:** ${testQueue.length ? testQueue.join(", ") : "empty"}`,
  `**Autopilot:** ${autopilot.status || "idle"}${autopilot.stopRequested ? " (STOP REQUESTED)" : ""}${autopilot.currentAction ? ` | ${autopilot.currentAction}` : ""}`,
  `**Planning:** ${planning.readiness} | initial gate ${planning.onboardingComplete ? "complete" : "OPEN"}${planning.lastChoice ? ` | last choice ${planning.lastChoice}` : ""}`,
  `**Diagnostics:** ${diagnostics.status || "idle"}${diagnostics.currentRun ? ` | ${diagnostics.currentRun}` : ""} | next DIAG-${String(diagnostics.nextRun || 1).padStart(3, "0")}`,
  `**Open errors:** ${openErrors.length ? openErrors.map((error) => `${error.id} ${error.severity} ${error.queueStatus}`).join("; ") : "none"}`,
  `**Ideation:** ${ideation.status || "idle"}${ideation.currentRun ? ` | ${ideation.currentRun}` : ""}`,
  warnings.length ? `**Recent hook warnings:** ${warnings.map((warning) => warning.message).join("; ")}` : "",
  `**Session:** ${mode} (${isBg})`,
  "",
  "### If you are LEAD this chat",
  !planning.onboardingComplete
    ? planning.readiness === "existing"
      ? "- FIRST ACTION — PLANNING GATE: ask whether the user wants to review, expand, update, or continue the existing plan. Record the answer via `/lead-plan`; do not begin execution first."
      : "- FIRST ACTION — PLANNING GATE: ask whether the user wants to enter Plan Mode to define the idea, modular project structure, architecture, and delivery plan. Record the answer via `/lead-plan`; do not begin execution first."
    : "",
  autopilot.status === "running" && !autopilot.stopRequested && planning.onboardingComplete
    ? "- AUTOPILOT IS RUNNING: read lead/AUTOPILOT.md and resume `/autopilot` control loop after consistency checks; do not wait for routine approval."
    : "",
  autopilot.status === "running" && !planning.onboardingComplete
    ? "- Autopilot cannot resume until the planning gate is resolved; block autonomous execution and run `/lead-plan`."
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
  "- Review ready diagnostics proposals when the user asks; never adopt them without explicit approval.",
  openErrors.length ? "- Open ERR reports exist: run `/error-status`; P0 items may be fixed immediately via `/error-delegate`." : "",
  !planning.onboardingComplete && planning.readiness === "missing" ? "- If the user has only a vague ambition and wants help choosing a project, offer the optional dedicated @idea-session instead of inventing an implementation plan." : "",
  policy.ok === false ? "- Resolve automatic policy-check findings before delegation." : "",
  "- Delegate: `Use the <project-specific-agent> subagent to complete TASK-XXX`.",
  designKickoff?.enabled && designKickoff?.askOnLeadStart
    ? "- If design docs are missing/thin: ask whether to run `/design-stitch` in prompt-only mode."
    : "",
  "- Commands: /autopilot, /autopilot-stop, /autopilot-status, /lead-resume, /lead-fleet, /sprint-groom, /task-new, /lead-delegate, /task-close, /sprint-close, /lead-handoff, /error-report, /error-fix, /error-delegate, /error-status",
  "",
  "### If this is the dedicated DIAGNOSTICS chat",
  "- Attach rule `diagnostics-session`; read `.cursor/agents/diagnostics.md` and run `/diagnostics-status`.",
  "- Resume an active run or create the next numbered run. Compare prior coverage and repository changes.",
  "- Write only under lead/diagnostics; never implement fixes or create canonical delivery work.",
  "",
  "### If this is the optional IDEA chat",
  "- Attach rule `idea-session`; run `/idea-status` before research.",
  "- Use only when no substantive plan or delivery records exist. Research, facilitate user selection, and write the four planning documents—nothing executable.",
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
