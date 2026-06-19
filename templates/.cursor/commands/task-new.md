---
description: Create the next numbered task deterministically
---

Lead-only. A task must belong to an existing `planned` or `active` sprint. Gather sprint, title, goal, owner, priority, dependencies, files, acceptance criteria, and verification plan. Then run:

`node scripts/agent-kit.mjs task new --sprint SPRINT-XXX --title "..." --owner "..." --goal "..." --priority P1 --test-level unit`

The tool assigns the next global task ID and next immutable sprint order. Fill the generated task completely. Use `ready` only when dependencies, owner, file scope, and verification are concrete. Use `/task-order` for deterministic reordering; never edit order numbers manually. Run the policy check afterward.
