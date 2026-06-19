# Autopilot operating contract — {{PROJECT_NAME}}

`lead/AUTOPILOT.json` is the machine-readable control state. `/autopilot` grants the lead authority to continue routine in-repository work without asking between each task until `/autopilot-stop` is requested or a hard stop occurs.

## Authorized while running

- Reconcile ProjectState, plan, sprint registry, tasks, locks, test queue, lessons, and handoff state
- Groom the next sprint from unfinished plan outcomes
- After plan exhaustion, research and choose the next evidence-backed improvement within the established project purpose
- Create, order, activate, delegate, test, review, close, and hand off sprints/tasks
- Create bounded specialist/research/test tasks and project-specific agents when existing ownership is insufficient
- Run repository-native builds, tests, linting, formatting, and read-only diagnostics
- Create local commits only when `agent-project.config.json` explicitly enables `autopilot.allowLocalCommits`

## Never authorized by autopilot alone

- Push, force-push, publish, deploy, release, merge, open/close PRs, or mutate remote infrastructure
- Spend money, provision paid resources, change billing, or accept legal terms
- Read, reveal, rotate, or create credentials unless a separately authorized task explicitly requires safe secret handling
- Delete production/user data, perform destructive migrations, weaken security, or bypass tests/policy
- Change the project’s fundamental purpose, target user, business model, compliance posture, or irreversible architecture without stopping for the user

## Hard stops

Set state to `blocked` and yield when:

- the user requests stop;
- policy validation fails and cannot be repaired safely within existing scope;
- tests repeatedly fail without a new evidence-backed hypothesis;
- a material product/architecture decision exceeds the established plan and project purpose;
- required information, credentials, external authorization, or destructive action is missing;
- no evidence-backed sprint can be justified.

## Checkpoint rule

Before and after every delegation, test run, task closure, sprint transition, grooming decision, commit, or handoff:

1. Re-read `lead/AUTOPILOT.json`.
2. Stop immediately if `stopRequested` is true or status is not `running`.
3. Run/confirm policy state appropriate to the action.
4. Record a checkpoint using `agent-kit.mjs autopilot checkpoint`.

Autopilot may finish the current atomic tool call before a stop request is observed; it must not start another action afterward.
