# Architecture and Project Structure — {{PROJECT_NAME}}

**Planning status:** `draft`

## Architectural goals

- Keep modules cohesive, replaceable, testable, and understandable in isolation.
- Prefer small files with one clear responsibility over large mixed-concern files.
- Reuse stable abstractions; do not create generic helpers before repeated need is demonstrated.

## System context

Describe users, external systems, trust boundaries, data stores, and major runtime components.

## Component boundaries

| Component / module | Responsibility | Public interface | Owns data | Must not depend on |
|--------------------|----------------|------------------|-----------|--------------------|
| | | | | |

## Proposed directory structure

```text
project/
  src/
    <feature-or-domain>/
      index           # narrow public surface when useful
      model           # domain types/state
      service         # use-case logic
      repository      # persistence boundary
      tests/          # focused tests near ownership boundary
  shared/
    <proven-reusable-module>/
```

Adapt this tree to the actual stack. Organize primarily by stable domain/feature boundaries, then by technical layer where it improves clarity.

## File and module rules

- One principal responsibility per file.
- Split files when concerns, change reasons, ownership, or test boundaries diverge—not by an arbitrary line count alone.
- Keep public APIs narrow and explicit; hide implementation details.
- Avoid circular dependencies and broad “utils” dumping grounds.
- Place reusable code in shared modules only after at least two real consumers or a clear platform boundary exists.
- Keep configuration, side effects, and domain logic separable.
- Name files and symbols by domain intent rather than implementation accident.

## Data and state

- Core entities and invariants:
- Persistence ownership and migrations:
- Caching/state synchronization:
- Data retention and privacy:

## Interfaces and contracts

- API/event/function contracts:
- Validation and error model:
- Versioning/compatibility strategy:

## Cross-cutting concerns

- Authentication/authorization:
- Security and secrets:
- Observability:
- Performance and scaling:
- Accessibility/localization:
- Failure recovery:

## Test architecture

- Unit-test boundaries:
- Integration-test boundaries:
- End-to-end tests reserved for:
- Fixtures/mocks/test data:
- Fast targeted command:
- Broader regression command:

## Build and delivery

- Environments and configuration:
- CI checks:
- Deployment/release strategy:
- Rollback/migration safety:

## Rejected alternatives and trade-offs

| Alternative | Benefit | Cost / risk | Why rejected or deferred |
|-------------|---------|-------------|--------------------------|
| | | | |
