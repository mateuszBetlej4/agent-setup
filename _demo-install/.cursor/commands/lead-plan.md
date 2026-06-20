---
description: Enter Cursor Plan Mode to create, review, expand, or update the product and technical plan before execution
---

Lead-only planning gate. Use Cursor’s Plan Mode for exploration and questions. Do not implement product code, create execution tasks, activate sprints, or delegate implementation while planning is unresolved.

## Detect and ask first

1. Run `node scripts/agent-kit.mjs plan status`.
2. If readiness is `missing` or `partial`, ask the user first:

   “The project plan is missing or partial. Would you like to enter Plan Mode now to define the idea, project structure, architecture, and delivery plan before implementation?”

3. If readiness is `existing`, ask instead:

   “An existing plan was detected. Should we review it, expand it, update specific parts, or continue unchanged?”

4. Record the answer with `node scripts/agent-kit.mjs plan choice --choice plan|review|expand|update|continue|skip`.
5. `continue` or `skip` completes the initial gate without changing plans. For other choices, stay in Plan Mode until the user accepts the resulting plan.

## Planning workflow

Read existing project files, repository structure, manifests, product/architecture docs, ProjectState, PROJECT_PLAN, decisions, lessons, and relevant research. Ask only questions whose answers materially affect the result; group closely related questions and explain important trade-offs.

Cover all of the following:

### 1. Idea and product intent

- Problem, target users, primary workflow, value proposition
- Goals, non-goals, MVP/initial boundary, future possibilities
- Functional and non-functional requirements
- Constraints, assumptions, risks, success measures, unresolved decisions

### 2. Architecture and project structure

- Stack/runtime choices and why they fit
- Major components, domain/feature boundaries, ownership, public interfaces
- Concrete directory tree and where each responsibility belongs
- Small cohesive files with one principal reason to change
- Split by responsibility, ownership, test boundary, or change cadence—not arbitrary line counts
- Narrow explicit module APIs; implementation details remain private
- Reuse only for stable repeated behavior or clear platform boundaries
- Avoid giant files, circular dependencies, deep coupling, duplicated rules, and generic `utils` dumping grounds
- Configuration, domain logic, I/O, UI, persistence, and external integrations remain separable where practical
- Data model, state ownership, contracts, validation, error handling, migrations, compatibility
- Security, privacy, observability, accessibility, performance, resilience, deployment, rollback

### 3. Quality and development model

- Unit/integration/end-to-end test boundaries and efficient commands
- Definition of ready/done, coding conventions, documentation expectations
- Agent ownership boundaries and likely project-specific fleet
- Which decisions need ADRs or proof-of-concept research

### 4. Ordered delivery plan

- Ordered measurable `PLAN-NNN` outcomes
- Dependencies, milestones, risks, validation points, and release boundaries
- What belongs in the first sprint versus later work
- What evidence will be required before post-plan expansion

## Required Plan Mode output

Produce a decision-ready plan containing:

1. Idea summary and success criteria
2. Requirements, assumptions, questions, and non-goals
3. Architecture/component diagram in prose or Mermaid when useful
4. Proposed directory/file structure with responsibility explanations
5. Data, interface, and cross-cutting design
6. Testing and quality strategy
7. Ordered delivery outcomes and dependencies
8. Alternatives/trade-offs and explicit decisions needed
9. Documentation files that will be created or updated after approval

Ask the user to approve or revise the plan. After approval, update `docs/PROJECT_BRIEF.md`, configured architecture/development docs, `lead/PROJECT_PLAN.md`, DecisionLog/ADRs as needed, then run:

`node scripts/agent-kit.mjs plan complete --notes "plan accepted and canonical docs updated"`

Run policy validation. Only then proceed to `/lead-fleet`, `/sprint-groom`, task creation, or `/autopilot`.
