# Phase 0 Research: Study Task Management

**Date**: 2026-12-08  
**Feature**: [spec.md](./spec.md)  
**Plan**: [plan.md](./plan.md)

All Technical Context items were resolvable from the spec, constitution, and the empty
repository state (no existing app/runtime to preserve). No NEEDS CLARIFICATION items
remain.

## Decisions

### 1. Application form

- **Decision**: Build a static single-page web application using plain HTML, CSS, and
  JavaScript (ES modules). No framework, bundler, or backend.
- **Rationale**: Matches the constitution's Simplicity and Maintainability principles and
  the feature's small scope (one form + task list). A static page is easy for beginners to
  run and understand.
- **Alternatives considered**:
  - **React/Vue/Svelte**: rejected as unnecessary dependency/complexity for a single-screen
    CRUD-style feature.
  - **CLI app**: rejected because the spec requires a clear, accessible user interface and
    visible task status.
  - **Backend + database**: rejected because the spec covers a single learner's local task
    management and no sharing/sync is required.

### 2. Automated testing approach

- **Decision**: Use Node.js built-in test runner (`node --test`) for automated unit and
  integration tests of task logic modules. Use manual browser checks for UI rendering and
  accessibility behavior.
- **Rationale**: Provides automated coverage for important behavior (validation, status
  derivation, completion, storage rules) with zero external test dependencies, satisfying
  Testing and Maintainability.
- **Alternatives considered**:
  - **Jest/Vitest/Playwright as dependencies**: rejected for this scope because they add
    dependencies and setup complexity not required to verify core logic.
  - **Manual testing only**: rejected because the constitution requires automated tests for
    important application behavior.

### 3. Persistence

- **Decision**: Store tasks as a JSON array in browser `localStorage` under a single
  app-owned key. Load safely on startup; ignore malformed stored records while preserving
  valid ones and showing a non-sensitive error state if storage is unreadable.
- **Rationale**: Meets the local single-learner assumption with no backend. A simple,
  explicit storage boundary supports compatibility (existing saved tasks remain) and safe
  failure behavior.
- **Alternatives considered**:
  - **IndexedDB**: rejected as more complex than needed for ~500 small records.
  - **In-memory only**: rejected because users expect created tasks to remain visible
    across page reloads.
  - **File/database server**: rejected as unnecessary infrastructure.

### 4. Due date and overdue rules

- **Decision**: Store due date as an ISO local-date value (`YYYY-MM-DD`). Determine
  overdue/pending by comparing the task due date to the learner's local calendar day.
  A task due today is pending; a pending task due before today is overdue; completed tasks
  are never overdue.
- **Rationale**: Directly satisfies FR-013/FR-014/FR-015 and the spec assumption that due
  dates are evaluated by calendar day in the learner's local context.
- **Alternatives considered**:
  - **Date-time deadline**: rejected because the spec defines calendar-day due dates and
    would add unnecessary complexity.
  - **UTC day comparison**: rejected because it can misclassify "today" around timezone
    boundaries.

### 5. Validation and error handling

- **Decision**: Validate at the create-task boundary before saving: title required after
  trimming, due date required and valid calendar date, priority must be one of
  `Low|Medium|High`. Return/show clear corrective messages; do not save invalid tasks.
- **Rationale**: Satisfies FR-002/FR-003/FR-006/FR-008 and Security/Usability principles.
- **Alternatives considered**:
  - **Silent correction/coercion**: rejected because invalid priority/dates must be rejected
    clearly, not guessed.
  - **Save-then-validate**: rejected because invalid data must not be persisted.

### 6. Accessibility and status display

- **Decision**: Use semantic form controls with labels, visible focus, button-based
  actions, text status labels (`Pending`, `Overdue`, `Completed`), and non-color-only
  distinction. Errors are announced in a visible message area near the form.
- **Rationale**: Meets Usability/Quality principles and makes status distinguishable for
  beginners and keyboard/screen-magnifier users.
- **Alternatives considered**:
  - **Color-only status chips**: rejected because status must be clearly distinguishable.
  - **Icon-only controls**: rejected because labels are clearer for beginners.

### 7. Compatibility / existing behavior

- **Decision**: Treat this as a new feature with no existing runtime behavior to migrate.
  The storage contract will version-tolerantly read valid task records and preserve them on
  add/complete operations; unknown/invalid records will not crash the app.
- **Rationale**: Satisfies Compatibility for the current greenfield repo while setting a
  safe baseline for future changes.
- **Alternatives considered**:
  - **Strictly fail on any unknown stored shape**: rejected because it risks losing access
    to valid data.

## Resolved Technical Context

| Item | Resolved value |
|------|----------------|
| Language/Version | HTML5/CSS3/ES2022 JavaScript; Node.js 20+ for tests |
| Primary Dependencies | None |
| Storage | Browser localStorage (JSON) |
| Testing | `node --test` + manual browser verification |
| Target Platform | Modern desktop/mobile browsers |
| Project Type | Static single-page web application |
| Performance Goals | <1 s render/update for 200 tasks; immediate local actions |
| Constraints | Offline-capable, accessible, no secrets, no unnecessary deps |
| Scale/Scope | Single learner, ~500 tasks, one main screen |
