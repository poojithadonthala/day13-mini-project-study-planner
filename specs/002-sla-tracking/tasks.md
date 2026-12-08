# Tasks: Study Planner SLA Tracking

**Feature**: `002-sla-tracking` | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)
**Date**: 2026-12-08

## Phase 1: Setup

- [x] T001 Create backend package structure and requirements in `backend/`
- [x] T002 Create frontend Vite React + TypeScript scaffold in `frontend/`
- [x] T003 Add environment/config defaults and Windows `tzdata` dependency

## Phase 2: Foundational (blocking)

- [x] T004 Implement `backend/app/config.py` with IANA validation and loopback default
- [x] T005 Implement `backend/app/clock.py` with `SystemClock` and test `FrozenClock`
- [x] T006 Implement `backend/app/db.py` with SQLite schema and parameterized connection
- [x] T007 Implement `backend/app/sla.py` with High=1, Medium=3, Low=5 working-day logic
- [x] T008 Implement `backend/app/status.py` with Pending/Overdue/Completed classification
- [x] T009 Implement `backend/app/schemas.py` with Pydantic create/response/error models
- [x] T010 Implement `backend/app/errors.py` with the safe error envelope and handlers

## Phase 3: User Story 1 - Create a Task with an SLA Due Date (P1)

- [x] T011 [US1] Implement `backend/app/repository.py` insert/read/list with malformed-row handling
- [x] T012 [US1] Implement `backend/app/service.py` create-task flow using clock and configured timezone
- [x] T013 [US1] Implement `POST /api/tasks` in `backend/app/api/routes.py`
- [x] T014 [US1] Add `backend/tests/unit/test_sla.py`
- [x] T015 [US1] Add `backend/tests/unit/test_validation.py`
- [x] T016 [US1] Add `backend/tests/integration/test_tasks_api.py`

## Phase 4: User Story 2 - View Tasks with SLA Status (P1)

- [x] T017 [US2] Implement list service and `GET /api/tasks` newest-first with `id` tie-breaker
- [x] T018 [US2] Add `backend/tests/unit/test_status.py`
- [x] T019 [US2] Add `backend/tests/integration/test_dashboard_api.py` status/count checks
- [x] T020 [US2] Implement frontend task list, status labels, empty state in `frontend/src/components/`
- [x] T021 [US2] Implement typed API client and `useTasks` hook in `frontend/src/`
- [x] T022 [US2] Display priority, creation date, SLA due date, status, and UTC-labeled `created_at`

## Phase 5: User Story 3 - Complete a Task (P2)

- [x] T023 [US3] Implement idempotent completion in repository/service and `POST /api/tasks/{id}/complete`
- [x] T024 [US3] Add `backend/tests/integration/test_completion_api.py`
- [x] T025 [US3] Add frontend complete action and refresh tasks/dashboard
- [x] T026 [US3] Add Playwright completion scenario in `frontend/e2e/`

## Phase 6: User Story 4 - Dashboard Counts (P3)

- [x] T027 [US4] Implement dashboard service and `GET /api/dashboard`
- [x] T028 [US4] Add dashboard integration tests including `Total = Pending + Completed + Overdue`
- [x] T029 [US4] Implement `Dashboard` component and dashboard refresh after create/complete
- [x] T030 [US4] Add Playwright dashboard invariant scenario

## Phase 7: Cross-cutting

- [x] T031 Add persistence, malformed-row, security, CORS, and log tests in `backend/tests/integration/`
- [x] T032 Add frontend form validation, safe errors, keyboard/accessibility, and literal-text tests
- [x] T033 Add Playwright config and deterministic clock/fixture harness
- [x] T034 Run `python -m pytest` and fix failures
- [x] T035 Run frontend build and Playwright E2E, report actual results
- [x] T036 Add README run commands and local-only public-deployment warning

## Execution Result (2026-12-08)

- Backend: `python -m pytest -q` -> 41 passed, 1 third-party deprecation warning.
- Frontend: `npm run build` passed; `npm run lint` passed with no findings.
- Browser E2E: `npm run test:e2e` -> 16 passed against real Vite + FastAPI + SQLite.
- Production smoke test: 62/62 checks passed with zero console, page, or network
  errors; final dashboard counts `total=5, pending=4, completed=1, overdue=0`.
- T036 is complete: the root `README.md` documents the run commands, the
  local-only public-deployment warning, SLA rules, API, and verified results.


## Dependencies

- Phase 1 → Phase 2 → Phase 3/4 (backend) → Phase 5/6 → Phase 7.
- US1 and US2 are both P1; US1 supplies creation, US2 consumes stored tasks.
- Playwright depends on the API contract and UI.
- `tasks.md` is the only new spec artifact; separate research/data-model/contract/quickstart files are intentionally not created.

## MVP

User Story 1 + User Story 2: create tasks with backend-calculated SLA dates and view them with status.
