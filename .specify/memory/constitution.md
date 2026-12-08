<!--
SYNC IMPACT REPORT
- Version change: unversioned template -> 1.0.0
- Modified principles:
  - [PRINCIPLE_1_NAME] -> I. Simplicity
  - [PRINCIPLE_2_NAME] -> II. Specification-First
  - [PRINCIPLE_3_NAME] -> III. Security
  - [PRINCIPLE_4_NAME] -> IV. Usability
  - [PRINCIPLE_5_NAME] -> V. Testing
- Added sections:
  - VI. Maintainability (principle)
  - VII. Compatibility (principle)
  - VIII. Quality (principle)
  - Product & Technical Constraints
  - Development Workflow
- Removed sections:
  - None (template placeholders replaced with concrete content)
- Templates requiring updates:
  - None. .specify/templates/plan-template.md (✅ reviewed: Constitution Check
    gate is generic and reads this file at runtime)
  - None. .specify/templates/spec-template.md (✅ reviewed: requirements and
    acceptance-criteria structure aligns with Specification-First)
  - None. .specify/templates/tasks-template.md (✅ reviewed: test and
    phase structure aligns with Testing and Quality principles)
  - None. .specify/templates/checklist-template.md (✅ reviewed: generic)
- Follow-up TODOs:
  - None. The constitution was ratified on 2026-12-08.
-->
# Study Planner Constitution

## Core Principles

### I. Simplicity
The Study Planner MUST remain beginner-friendly and maintainable.
- Features MUST use the simplest design that satisfies the stated requirement.
- Code, naming, and workflows MUST be understandable by a new contributor without
  hidden context.
- New abstractions MUST be introduced only when they remove clear, repeated complexity.

**Rationale**: A study planner is most valuable when it is easy to use, understand, and
extend without specialist knowledge.

### II. Specification-First
Every feature MUST have clear requirements and acceptance criteria before coding begins.
- Work MUST start from a written specification that defines scope, expected behavior,
  and acceptance criteria.
- Ambiguous requirements MUST be clarified before implementation starts.
- Implementation MUST NOT expand scope beyond the approved specification without an
  explicit spec update.

**Rationale**: Clear specifications prevent rework, align expectations, and make behavior
verifiable.

### III. Security
The project MUST validate user inputs and follow secure coding practices.
- All externally sourced input (forms, URL parameters, API payloads, imported data,
  and stored user content) MUST be validated before use.
- The system MUST fail safely with clear, non-sensitive error handling.
- Secrets, credentials, and sensitive data MUST NOT be hardcoded or exposed in logs,
  UI, or source control.
- Dependencies and code changes MUST NOT introduce known insecure patterns when a safe
  alternative is available.

**Rationale**: Even simple planning tools handle personal data and must protect users
from avoidable security risks.

### IV. Usability
The user interface MUST remain simple, accessible, and consistent.
- User flows MUST be clear, with predictable navigation and labels.
- UI changes MUST preserve consistency in layout, terminology, and interaction patterns.
- Interfaces MUST meet basic accessibility expectations: keyboard operability, visible
  focus, readable text, sufficient contrast, and meaningful labels for inputs and
  controls.
- Error messages MUST explain what went wrong and how the user can fix it.

**Rationale**: A planner supports regular use; clarity and accessibility are required
for it to be trustworthy and usable by all learners.

### V. Testing
Important application behavior MUST have automated tests.
- Features that affect core user workflows, data integrity, security checks, or
  regression-prone logic MUST include automated tests.
- Tests MUST cover acceptance criteria and relevant edge cases before work is considered
  complete.
- Bug fixes MUST include a test that would have caught the defect when practical.
- Tests MUST be deterministic and runnable in the project’s standard test workflow.

**Rationale**: Automated tests provide evidence that critical behavior works and stays
working as the project evolves.

### VI. Maintainability
The project MUST avoid unnecessary dependencies and overengineering.
- New dependencies MUST be justified by clear value and MUST NOT be added when built-in
  or existing capabilities are sufficient.
- Code MUST favor straightforward control flow, small units, and clear ownership of
  responsibilities.
- Configuration, data structures, and interfaces MUST be documented where needed for
  future maintenance.
- Dead code, unused dependencies, and speculative features MUST NOT be kept.

**Rationale**: Low-maintenance code reduces long-term cost and keeps the project easy
for beginners to contribute to.

### VII. Compatibility
Changes MUST preserve existing working functionality when adding features.
- Existing user-visible behavior MUST remain backward compatible unless a breaking change
  is explicitly approved in the specification.
- Changes MUST include regression checks for affected existing workflows.
- Data format or storage changes MUST include a safe migration or compatibility path.
- Refactors MUST NOT change behavior except where the specification explicitly requires it.

**Rationale**: Users rely on established planning workflows; improvements must not break
what already works.

### VIII. Quality
Functionality and tests MUST be verified before implementation is considered complete.
- A change is complete only when its acceptance criteria are met and required tests pass.
- Manual verification MUST confirm the affected user flow works as specified.
- Known failures, skipped verification, or untested assumptions MUST be documented and
  resolved before completion.
- Work MUST NOT be marked done based on code presence alone.

**Rationale**: Quality is demonstrated by verified behavior, not by untested code.

## Product & Technical Constraints

- The application MUST prioritize core study-planning tasks over feature volume.
- User input MUST be treated as untrusted and validated at the boundary where it enters
  the system.
- User-facing changes MUST preserve a simple, accessible, and consistent experience
  across screens and states.
- Dependencies MUST be minimal; each added dependency MUST have a documented reason.
- Changes MUST include consideration of existing data, saved schedules, and current user
  workflows to avoid regressions.
- Documentation or in-product guidance MUST be updated when behavior or user workflows
  change.

## Development Workflow

- **Specification**: Every feature spec MUST include clear requirements, acceptance
  criteria, input-validation/security considerations, usability/accessibility
  expectations, and compatibility impact on existing behavior.
- **Planning**: Every plan MUST include a Constitution Check that confirms simplicity,
  security controls, test strategy for important behavior, dependency justification, and
  compatibility/regression impact.
- **Task generation**: Tasks MUST include work for tests (when behavior is important),
  validation, accessibility/usability checks where UI is affected, and final
  verification. No implementation task may be generated without traced requirements or
  acceptance criteria.
- **Implementation**: Code changes MUST follow the approved spec and plan, keep the UI
  consistent and accessible, validate inputs, avoid unnecessary dependencies, and
  preserve existing behavior.
- **Completion gate**: Before marking work complete, contributors MUST run relevant
  automated tests, perform manual verification of affected flows, and confirm no known
  regressions were introduced.

## Governance

This constitution supersedes local conventions and ad-hoc practices for Study Planner
development. All specifications, plans, tasks, reviews, and implementations MUST comply
with these principles.

**Amendment procedure**:
- Amendments MUST be proposed in writing with the reason for change, affected principles
  or sections, and expected impact on existing workflows.
- An amendment is adopted only after project-owner review and approval.
- Adopted amendments MUST update this file, the Sync Impact Report, and any affected
  guidance or templates.

**Versioning policy**:
- The constitution version uses semantic versioning: MAJOR.MINOR.PATCH.
- MAJOR: backward-incompatible governance changes, principle removals, or redefinitions.
- MINOR: new principle/section added or materially expanded guidance.
- PATCH: clarifications, wording improvements, typo fixes, or non-semantic refinements.

**Compliance review expectations**:
- Specification review MUST confirm Principle II and capture impacts for Principles III,
  IV, V, and VII.
- Plan review MUST confirm Principles I, III, V, VI, and VII through an explicit
  Constitution Check.
- Task review MUST confirm that tasks cover testing, validation, and verification
  required by Principles III, V, VII, and VIII.
- Implementation review MUST confirm all applicable principles, passing tests, and
  verified behavior before completion.
- Exceptions MUST be documented with justification, scope, and a follow-up task; unjustified
  violations MUST block approval.

**Version**: 1.0.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-08



