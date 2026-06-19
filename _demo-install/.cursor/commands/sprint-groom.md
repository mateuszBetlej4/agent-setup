---
description: Research, compare, and groom the next ordered sprint from the plan or new evidence
---

Lead-only. Produce the highest-value justified next sprint; do not brainstorm an arbitrary feature list.

1. Run `node scripts/agent-kit.mjs briefing`, `node scripts/agent-kit.mjs sprint sync`, and the policy checker.
2. Read `lead/PROJECT_PLAN.md`, ProjectState, SPRINTS, every active/planned sprint, recent completed sprint retrospectives, pending decisions, verified lessons, test reports, architecture/product docs, and dependency map.
3. Compare reality against the ordered project plan:
   - If an applicable `planned` or `in_progress` plan item remains, groom from the earliest unfinished item. Research only implementation uncertainty; do not bypass planned scope.
   - If the plan is exhausted, limited, obsolete, or has no applicable next outcome, copy `lead/research/sprint-grooming/_TEMPLATE.md` to a dated brief and research the next direction before creating a sprint.
4. For post-plan grooming, evaluate at least: product expansion, user-value improvement, defects/reliability, test/quality debt, performance/security, refactoring/maintainability, operations, and necessary discovery. Rank candidates by evidence, expected value, urgency, dependencies, cost, risk, and reversibility.
5. Use project evidence first. When recommendations depend on current libraries, standards, security, compatibility, or market expectations, research current primary sources and cite them in the brief.
   - The lead may delegate bounded evidence collection to `researcher` and quality/debt assessment to `test-engineer`; those agents return evidence only. The lead owns comparison, ranking, and the sprint decision.
6. Recommend one measurable sprint goal, explicit non-goals, success measures, source (`plan` or `research`), and ordered task boundaries. Ask for human confirmation when this materially expands product direction or cost.
7. Create the sprint with `/sprint-new`, then create its tasks sequentially with `/task-new`. Dependencies must point backward in sprint order unless explicitly justified.
8. Run policy validation and report the ordered sprint backlog.

Never create a research-sourced sprint while applicable unfinished plan work remains. Never create tasks outside a sprint.
