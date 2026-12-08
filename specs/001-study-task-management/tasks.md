# Tasks: Study Task Management

**Input**: Design documents from `/specs/001-study-task-management/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Automated tests are INCLUDED because the constitution and plan require automated tests for important application behavior (validation, status derivation, completion, and persistence rules).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the minimal project structure defined by the implementation plan.

- [ ] T001 Create project directories and base files per implementation plan in `index.html`, `styles.css`, `src/app.js`, `src/task-manager.js`, `src/validation.js`, `src/status.js`, `src/storage.js`, `src/dates.js`, `tests/unit/`, and `tests/integration/`
- [ ] T002 [P] Create minimal Node test configuration with ES modules in `package.json`
- [ ] T003 [P] Create deterministic date test helper for local-day scenarios in `tests/helpers/test-dates.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core modules and UI shell that MUST be complete before any user story work.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Implement local calendar-day comparison helpers in `src/dates.js` (implements `data-model.md` Study Task.dueDate local calendar-day evaluation rule)
- [ ] T005 [P] Implement safe localStorage load/save helpers in `src/storage.js` (preserves valid stored Study Task records and handles malformed data safely per `data-model.md` storage shape)
- [ ] T006 [P] Implement Study Task record creation defaults in `src/task-manager.js` (implements `data-model.md` Study Task.id system-generated unique value, Study Task.completed default `false` on creation, and Study Task.createdAt system-set on creation)
- [ ] T007 Build accessible page shell with form and task-list landmarks in `index.html` (labeled inputs, save action, message area, empty-state container, task list region)
- [ ] T008 [P] Add base accessible styles and layout in `styles.css` (visible focus, readable spacing, consistent form/list presentation, non-color-only message styling)

**Checkpoint**: Foundation ready - user story implementation can now begin.

---

## Phase 3: User Story 1 - Create and View Study Tasks (Priority: P1) 🎯 MVP

**Goal**: Let a learner create a valid study task and view all saved tasks with required details.

**Independent Test**: Create several valid tasks and confirm they appear in the list with title, description, due date, priority, and status; confirm empty title and invalid priority are rejected with clear messages and not saved.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T009 [P] [US1] Write validation unit tests in `tests/unit/validation.test.js` (covers `data-model.md` Study Task.title trim/required rule, Study Task.description optional rule, Study Task.dueDate required valid calendar-date rule, and Study Task.priority allowed-values rule)
- [ ] T010 [US1] Write create/list integration tests in `tests/integration/task-flow.test.js` (create valid task, list saved tasks, empty-title rejection, invalid-priority rejection, invalid/missing due-date rejection, empty state)

### Implementation for User Story 1

- [ ] T011 [P] [US1] Implement task input validation in `src/validation.js` (enforces `data-model.md` Study Task.title, Study Task.description, Study Task.dueDate, and Study Task.priority rules with clear field errors)
- [ ] T012 [US1] Implement create-task and list-tasks operations in `src/task-manager.js` (validate input; persist `data-model.md` Study Task.title, Study Task.description, Study Task.dueDate, and Study Task.priority; preserve existing tasks; return newest-first list)
- [ ] T013 [US1] Implement form submit, validation message rendering, and task-list rendering in `src/app.js` (create/list flow, clear corrective errors, empty-state `No study tasks yet.`, show task details)
- [ ] T014 [US1] Wire task form controls and list item markup in `index.html` (title/description/due date/priority inputs, priority options Low/Medium/High, save button, list output)
- [ ] T015 [US1] Style the create-task form, error messages, and task list in `styles.css` (clear labels, readable errors, consistent task details layout)

**Checkpoint**: User Story 1 is fully functional and independently testable (MVP).

---

## Phase 4: User Story 2 - Track Task Completion (Priority: P2)

**Goal**: Let a learner mark a pending task as completed and clearly distinguish completed tasks.

**Independent Test**: Mark an existing pending task as completed and confirm its status becomes Completed, remains visible, and is not shown as pending or overdue; repeating completion causes no confusing duplicate state.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T016 [P] [US2] Write completion unit tests in `tests/unit/task-manager.test.js` (covers `data-model.md` Study Task.completed `false -> true` transition, idempotent re-complete, unknown ID handling)
- [ ] T017 [US2] Extend integration tests for completion flow in `tests/integration/task-flow.test.js` (mark pending task completed, completed remains visible and distinct)

### Implementation for User Story 2

- [ ] T018 [US2] Implement mark-completed operation in `src/task-manager.js` (updates `data-model.md` Study Task.completed safely, preserves other tasks, idempotent for completed tasks)
- [ ] T019 [US2] Add mark-completed controls and completed-state UI behavior in `src/app.js` (action for pending tasks, completed tasks remain visible, no misleading completed action)
- [ ] T020 [P] [US2] Add completed-state visual/text distinction styles in `styles.css` (completed clearly distinguishable from pending tasks without color-only cues)

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Identify Pending and Overdue Work (Priority: P3)

**Goal**: Let a learner identify pending and overdue tasks based on due date and completion state.

**Independent Test**: With tasks due before today, today, and in the future, confirm incomplete past-due tasks are Overdue, incomplete today/future tasks are Pending, and completed past-due tasks remain Completed.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T021 [P] [US3] Write status-derivation unit tests in `tests/unit/status.test.js` (covers `data-model.md` Study Task.completed and Study Task.dueDate rules for Pending, Overdue, and Completed precedence)
- [ ] T022 [US3] Extend integration tests for pending/overdue scenarios in `tests/integration/task-flow.test.js` (today pending, past overdue, completed past-due not overdue)

### Implementation for User Story 3

- [ ] T023 [P] [US3] Implement task status derivation in `src/status.js` (uses `data-model.md` Study Task.completed and Study Task.dueDate to return `Pending`, `Overdue`, or `Completed`)
- [ ] T024 [US3] Integrate derived status into task creation/list/completion results in `src/task-manager.js` (return status with each task; keep completed precedence over overdue)
- [ ] T025 [US3] Render status labels and overdue/pending visibility in `src/app.js` (show exact `Pending`/`Overdue`/`Completed` text for every task)
- [ ] T026 [P] [US3] Add pending/overdue status styles in `styles.css` (clear text labels and non-color-only distinction for pending and overdue)

**Checkpoint**: All user stories are independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final verification and cross-story quality improvements.

- [ ] T027 [P] Add project run/test instructions in `README.md` aligned with `specs/001-study-task-management/quickstart.md`
- [ ] T028 Run automated test suite and fix failures in `package.json`, `src/`, and `tests/` (`node --test`)
- [ ] T029 Perform manual browser verification using `specs/001-study-task-management/quickstart.md` and update notes in `specs/001-study-task-management/checklists/requirements.md` if issues are found
- [ ] T030 Review accessibility and safe-input handling across `index.html`, `styles.css`, and `src/app.js` (keyboard use, visible focus, clear errors, no sensitive data exposure)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories.
- **User Story 1 (Phase 3)**: Depends on Foundational completion - MVP.
- **User Story 2 (Phase 4)**: Depends on Foundational completion and integrates with US1 task flows; should remain independently testable.
- **User Story 3 (Phase 5)**: Depends on Foundational completion and integrates with US1/US2 task display; should remain independently testable.
- **Polish (Phase 6)**: Depends on all desired user stories being complete.

### User Story Dependencies

- **US1 (P1)**: No dependency on other stories after Foundational.
- **US2 (P2)**: Builds on US1 task records/actions but is independently testable (can mark a created task complete and verify status).
- **US3 (P3)**: Builds on US1 task records and US2 completion state but is independently testable (status derivation visible for pending/overdue/completed scenarios).

### Within Each User Story

- Tests MUST be written and FAIL before implementation.
- Validation/model/status logic before UI wiring.
- UI wiring before styling refinements.
- Story checkpoint must pass before moving to next priority.

### Parallel Opportunities

- **Setup**: T002 and T003 can run in parallel after T001.
- **Foundational**: T005, T006, and T008 can run in parallel; T004 can run in parallel with T005/T006/T008; T007 depends on project structure only.
- **US1**: T009 and T011 can run in parallel (different files); T014 and T015 can run in parallel after T013 defines needed hooks.
- **US2**: T016 and T020 can run in parallel; T017 follows T010 in the same integration test file.
- **US3**: T021 and T023 can run in parallel (different files); T026 can run in parallel with T024/T025; T022 follows prior integration test updates.
- **Cross-story**: After Phase 2, US2 and US3 planning/review can proceed, but file conflicts in `src/app.js`, `src/task-manager.js`, and `tests/integration/task-flow.test.js` make safest delivery sequential by priority.

---

## Parallel Example: User Story 1

```text
# Run US1 test authoring in parallel:
T009: tests/unit/validation.test.js
T010: tests/integration/task-flow.test.js (same shared flow file, coordinate if split)

# Run US1 implementation in parallel where files differ:
T011: src/validation.js
T014: index.html (after structure known)
T015: styles.css (after markup hooks known)
```

## Parallel Example: User Story 2

```text
# Run US2 work in parallel:
T016: tests/unit/task-manager.test.js
T020: styles.css

# Then sequentially:
T018: src/task-manager.js
T019: src/app.js
T017: tests/integration/task-flow.test.js
```

## Parallel Example: User Story 3

```text
# Run US3 work in parallel:
T021: tests/unit/status.test.js
T023: src/status.js
T026: styles.css

# Then sequentially:
T024: src/task-manager.js
T025: src/app.js
T022: tests/integration/task-flow.test.js
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational.
3. Complete Phase 3: User Story 1.
4. **STOP and VALIDATE**: Run US1 tests and manual create/view checks.
5. Demo/review MVP.

### Incremental Delivery

1. Setup + Foundational → foundation ready.
2. Add US1 → test independently → demo (MVP).
3. Add US2 → test independently → demo.
4. Add US3 → test independently → demo.
5. Finish with Polish checks and quickstart verification.

### Parallel Team Strategy

With multiple developers:

1. Complete Setup + Foundational together.
2. After Foundational:
   - Developer A: US1 validation/manager logic (`src/validation.js`, `src/task-manager.js`)
   - Developer B: US1 UI (`index.html`, `src/app.js`, `styles.css`)
   - Developer C: US1/US2/US3 automated tests (`tests/`)
3. Reconcile shared files (`src/app.js`, `src/task-manager.js`, `tests/integration/task-flow.test.js`) by story priority.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete work.
- [US#] labels map tasks to spec user stories for traceability.
- Every user story is independently testable at its checkpoint.
- Constrained Study Task fields from `data-model.md` are explicitly cited in implementing/test tasks (including `Study Task.id`, `Study Task.title`, `Study Task.description`, `Study Task.dueDate`, `Study Task.priority`, `Study Task.completed`, `Study Task.createdAt`).
- Keep implementation simple: no frameworks, no backend, no unnecessary dependencies.
- Do not mark tasks complete without passing automated tests and manual quickstart verification.
