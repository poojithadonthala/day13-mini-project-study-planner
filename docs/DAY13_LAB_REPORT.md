# Day 13 Lab Report — Study Planner SLA Tracking

**Project:** Study Planner SLA Tracking (Feature 002)
**Workspace:** `D:\FullStack\Day13\Day13_Complete`
**Date of verification:** 2026-12-08
**Feature branch:** `002-sla-tracking`
**Report status:** Final

---

## 1. Abstract and Purpose

This report documents the design, implementation, and verification of the Study Planner SLA
Tracking feature. The application allows a single learner to create study tasks with a priority
and an optional description, and it calculates an SLA due date on the server using working-day
rules. The backend is the sole authority for the creation date, SLA due date, and derived status;
the React frontend displays those values without recalculating them. Tasks are persisted in
SQLite and survive application restarts, and a dashboard reports Total, Pending, Completed, and
Overdue counts.

The report records the methods used, the verification commands that were executed, the exact
results that were observed on a clean rerun, the defects that were found and corrected, and the
limitations that remain. It is intended to serve as the formal submission artifact for the Day 13
mini project and as an auditable record of the evidence supporting the completion claim.

## 2. Introduction and Background

The workspace began as a Spec Kit exercise. Activity 1 and Activity 2 produced the original Study
Planner specification and a vanilla HTML/CSS/JavaScript plan that stored tasks in browser
`localStorage`. Activity 3 produced a future-direction architecture document describing a
React + TypeScript frontend and a FastAPI + Python backend. Those artifacts are preserved as
historical evidence.

Feature 002 implements the future-direction architecture for a graded SLA-tracking exercise. It
deliberately departs from the original plan in one respect: the learner no longer chooses a due
date. Instead, the backend derives the SLA due date from the task's creation date and priority.
This decision is recorded in the Feature 002 plan and in the key decisions of the project README.

The work therefore consists of two parts: a preserved documentary history (Feature 001, the
Activity 3 architecture document, and the Cursor rules) and a new working application under
`backend/` and `frontend/`. This report concerns the new working application.

## 3. Problem Statement

Learners need deadlines that reflect task priority and real working days without manual date
arithmetic. A browser-only due-date field has three weaknesses: it does not enforce a consistent
priority policy, it does not survive a change of browser or device, and it cannot reliably decide
whether a task is overdue when the browser clock or timezone differs from the intended
deployment timezone.

The feature must therefore provide a server-authoritative SLA calculation, durable persistence,
a deterministic status classification, and dashboard totals. It must also validate all input at
the backend boundary and return safe errors, because the client cannot be trusted to enforce the
rules. Finally, because the application has no authentication, it must remain a local,
loopback-only demonstration and must not be exposed publicly.

## 4. Objectives and Scope

The objectives of the feature are:

1. Calculate an SLA due date on the backend from the task creation date and priority.
2. Apply High = 1, Medium = 3, and Low = 5 working days, counting Monday through Friday and
   excluding Saturdays and Sundays, while not excluding public holidays.
3. Persist tasks durably so that they survive backend restarts.
4. Return and display title, optional description, priority, creation timestamp, creation date,
   SLA due date, completion state, and derived status.
5. Classify incomplete tasks as Pending or Overdue and completed tasks as Completed, using exact
   labels.
6. Provide Total, Pending, Completed, and Overdue dashboard counts that are derived from persisted
   tasks and satisfy `Total = Pending + Completed + Overdue`.
7. Validate all input at the backend boundary and return consistent, safe error responses.
8. Keep the deployment local, with a loopback bind address and an explicit CORS allowlist.

The following are explicitly out of scope: authentication and accounts, public deployment,
notifications, holiday calendars, user-supplied due dates or SLA overrides, editing or deleting
tasks, recurring tasks, pagination, analytics beyond the four dashboard counts, and Vitest or
React Testing Library.

## 5. Methodology

The work followed a specification-first process:

1. The feature specification defined functional requirements, non-functional requirements,
   acceptance criteria, success criteria, edge cases, and known limitations.
2. The implementation plan recorded architecture decisions, including backend authority over
   dates and status, immutable creation facts, standard-library SQLite, Playwright-only frontend
   verification, and test-only clock isolation.
3. The task list decomposed the work into setup, foundational, user-story, and cross-cutting
   phases.
4. The backend and frontend were implemented against those artifacts without rewriting the
   preserved Feature 001 material.
5. Verification was performed with backend unit and integration tests, frontend lint and build,
   browser end-to-end tests, and a production smoke run against the built frontend and the real
   backend.

To support deterministic verification, a test-only harness (`backend/tests/e2e_test_server.py`)
builds the application with a frozen clock and an isolated database and exposes test-only clock
and reset endpoints. The production application factory contains no such switch or endpoint.

## 6. System Architecture and Design

The application uses a client-server web architecture.

```text
React + TypeScript (browser)
        │  same-origin JSON over /api, proxied by Vite
        ▼
FastAPI (127.0.0.1:8000)
  routes → service → { sla, status, repository } → SQLite
```

The backend is organised into narrow modules:

- `config.py` loads environment-based settings and validates the IANA timezone at startup.
- `clock.py` defines a `Clock` protocol with `SystemClock` for production and `FrozenClock` for
  tests.
- `db.py` manages connections, pragmas, schema creation, and transaction sessions.
- `schemas.py` defines Pydantic request, response, and error models.
- `sla.py` implements the working-day algorithm.
- `status.py` derives Pending, Overdue, or Completed.
- `repository.py` performs parameterized SQL and validates stored rows.
- `service.py` orchestrates creation, listing, completion, and dashboard counts.
- `errors.py` maps failures to a safe error envelope.
- `api/routes.py` exposes the HTTP endpoints.

The frontend is organised into a typed API client (`api.ts`), a state hook (`useTasks.ts`), a
task form, a task list, a task item, and a dashboard component. Vite proxies `/api` to the backend
in both development and preview, so the browser makes same-origin calls during normal local use.

## 7. Data Model and Persistence

The SQLite database contains a single `tasks` table:

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PRIMARY KEY AUTOINCREMENT | Monotonic; exposed as an opaque string. |
| `title` | TEXT NOT NULL | Trimmed, 1–120 Unicode code points. |
| `description` | TEXT NOT NULL DEFAULT '' | Trimmed, maximum 1,000 code points. |
| `priority` | TEXT NOT NULL | Check constraint: High, Medium, Low. |
| `created_at` | TEXT NOT NULL | UTC ISO 8601 timestamp. |
| `creation_timezone` | TEXT NOT NULL | IANA zone in effect at creation. |
| `creation_date` | TEXT NOT NULL | `YYYY-MM-DD` in the creation-time zone. |
| `sla_due_date` | TEXT NOT NULL | `YYYY-MM-DD`, immutable. |
| `completed` | INTEGER NOT NULL DEFAULT 0 | Check constraint: 0 or 1. |

An index on `(created_at DESC, id DESC)` supports deterministic newest-first ordering. All access
uses `?` placeholders. Connections are short-lived and commit on success or roll back on error.
Rows are validated when read; a malformed row is logged and skipped so that one corrupt record
does not crash list or dashboard requests.

The creation-time timezone, creation date, and SLA due date are immutable. Changing the
application timezone after creation does not recalculate them; it can only change how an
incomplete task near a date boundary is classified.

## 8. SLA Calculation Method

The SLA module maps priority to a working-day allowance:

| Priority | Allowance |
|---|---:|
| High | 1 |
| Medium | 3 |
| Low | 5 |

The algorithm starts at the creation date, advances one calendar day at a time, counts each
Monday through Friday as one working day, and stops when the allowance is reached. The creation
date itself is not counted. Saturdays and Sundays are skipped; public holidays are not excluded.
Because the creation date is derived by converting the UTC creation timestamp into the configured
application timezone, the calculation is independent of the browser clock.

With the default `Asia/Kolkata` timezone, the verified calendar behaviour is:

| Creation date | Priority | SLA due date |
|---|---|---|
| Friday 2026-12-11 | High | Monday 2026-12-14 |
| Saturday 2026-12-12 | High | Monday 2026-12-14 |
| Sunday 2026-12-13 | High | Monday 2026-12-14 |
| Friday 2026-12-11 | Medium | Wednesday 2026-12-16 |
| Friday 2026-12-11 | Low | Friday 2026-12-18 |

During the live production smoke run, tasks created on 2026-12-08 produced due dates of
2026-12-09 (High), 2026-12-11 (Medium), and 2026-12-15 (Low), matching the policy.

## 9. Status and Dashboard Logic

Status is derived on every request:

- `Completed` when the stored completion flag is true.
- `Pending` when the task is incomplete and `sla_due_date >=` the current date in the configured
  timezone.
- `Overdue` when the task is incomplete and `sla_due_date <` the current date.

A task is Pending through the whole due date and becomes Overdue at 00:00:00 on the following day
in the configured timezone. For `Asia/Kolkata`, that boundary is 18:30:00 UTC on the due date.
Completed tasks are never counted as Overdue.

Dashboard counts are computed from the persisted rows in the same request. Total is the number of
valid rows; Pending, Completed, and Overdue are the counts of each derived status. The invariant
`Total = Pending + Completed + Overdue` therefore holds by construction. An empty database returns
zeros, and counts are never stored separately or hardcoded.

## 10. API and Validation Contract

The API exposes the following endpoints:

| Method | Path | Success |
|---|---|---|
| GET | `/health` and `/api/health` | `200 {"status":"ok"}` |
| POST | `/api/tasks` | `201` with the created task |
| GET | `/api/tasks` | `200 {"tasks":[...]}` |
| POST | `/api/tasks/{id}/complete` | `200` with the updated task |
| GET | `/api/dashboard` | `200` with the four counts |

The create request accepts only `title`, `description`, and `priority`. Pydantic uses
`extra="forbid"`, so a client that supplies `created_at`, `creation_date`, `creation_timezone`,
`sla_due_date`, `completed`, or `status` receives HTTP 422 rather than having the value silently
ignored. Title is trimmed and limited to 120 Unicode code points; description is trimmed,
optional, and limited to 1,000 code points; priority is restricted to High, Medium, and Low.

Errors use a single safe envelope:

```json
{"error":{"code":"validation_error","message":"Task data is invalid.","fields":{}}}
```

Validation failures return 422, an unknown task returns 404, and unexpected failures return 500
with a generic message. No response contains stack traces, SQL, file paths, secrets, or request
bodies. An invalid task identifier returns 422, and completion is idempotent for an already
completed task.

## 11. Frontend Implementation

The frontend is a React + TypeScript single-page application built with Vite. The task form
provides visible labels, live Unicode code-point counters, inline validation messages, and
duplicate-submit protection. The task list renders the exact empty-state text
`No study tasks yet.` when no tasks exist and otherwise renders the cards newest first. Each card
shows priority, creation date, SLA due date, a UTC-labelled creation timestamp, a text status
badge, and a completion action.

The state hook loads tasks and dashboard together, refreshes both after a create or completion,
and surfaces field-level and general errors separately. User-supplied content is rendered as
text, never as raw HTML. Keyboard navigation is supported, focus is visible, and status is
communicated by text rather than colour alone. The frontend never derives Pending or Overdue from
the browser's clock; it displays the backend-provided status and dates unchanged.

## 12. Security and Configuration Review

The security review confirmed the following:

- **Input validation:** all input is validated at the FastAPI/Pydantic boundary; frontend checks
  are usability-only.
- **Database safety:** every query uses `?` placeholders; no SQL is built from user input.
- **Output encoding:** title and description are rendered as text; no raw HTML.
- **Error safety:** the error envelope exposes only a stable code, a safe message, and field
  messages.
- **Log safety:** logs record operational context and row identifiers, not task descriptions or
  full request bodies.
- **CORS:** an explicit allowlist is used (localhost and 127.0.0.1 on ports 5173 and 4173 by
  default); wildcard origins are not used.
- **Bind address:** the default is loopback-only (`127.0.0.1`).
- **Configuration:** timezone, database path, CORS origins, host, and port come from environment
  variables; no secrets are committed.
- **Test controls:** the frozen clock and reset endpoints exist only in the test harness, not in
  the production application.
- **Deployment restriction:** the application is unauthenticated and local-only, and the
  documentation carries an explicit public-deployment warning.

## 13. Testing Strategy and Cases

Verification used four complementary layers.

**Backend unit and integration tests (pytest).** These cover SLA arithmetic for each priority and
for Friday, Saturday, and Sunday creation; month, year, and leap-day boundaries; the
`Asia/Kolkata` midnight boundary; configurable-timezone and immutability behaviour; status
classification and its boundary; title, description, and priority validation including Unicode
code points and forbidden server-managed fields; create, list, complete, and dashboard endpoints;
completion idempotency and unknown-task handling; persistence across an application restart;
malformed-row handling; CORS; safe errors; and log safety.

**Frontend lint and build.** Oxlint checks the source, and the TypeScript project build plus Vite
production build confirm type correctness and bundle generation.

**Browser end-to-end tests (Playwright).** These run against the real frontend and the test-only
backend harness with a frozen clock and isolated database. They cover the empty state, creation
for all priorities with correct SLA dates, validation, dashboard invariants, completion,
newest-first ordering, the exact Pending/Overdue boundary, reload persistence, safe literal-text
rendering, a differing browser timezone, keyboard operation, a narrow mobile viewport, and the
health and CORS endpoints.

**Production smoke test.** The smoke runner exercises the built frontend and the real production
backend, including health, validation, literal text, keyboard navigation, mobile layout, CORS, and
console, page, and network error checks.

The commands used were:

| Layer | Command | Working directory |
|---|---|---|
| Backend tests | `.\.venv\Scripts\python.exe -m pytest -q` | `backend` |
| Frontend lint | `npm run lint` | `frontend` |
| Frontend build | `npm run build` | `frontend` |
| Browser E2E | `npm run test:e2e` | `frontend` |
| Production smoke | `node scripts/smoke.mjs` | `frontend` |

## 14. Verification Results

All results below were produced by an independent clean rerun on 2026-12-08. Backend, lint, and
build were run in parallel; the E2E suite was run after those completed; the smoke run used a
fresh database and the built frontend.

| Check | Result |
|---|---|
| Backend tests | **41 passed**, 1 third-party warning, 1.23 s |
| Frontend lint | **Passed**, no findings (exit 0) |
| Frontend build | **Passed**, 23 modules transformed, ~192 ms |
| Browser E2E | **16 passed**, 16.1 s |
| Production smoke | **62 passed, 0 failed** |

The single backend warning is a `StarletteDeprecationWarning` raised by the third-party
`fastapi/testclient.py` import, which recommends installing `httpx2`. It is not raised by
application code and does not affect the result.

The production smoke report recorded final dashboard counts of `total=5, pending=4, completed=1,
overdue=0`, with empty arrays for console errors, page errors, and failed requests. The initial
empty database was verified to return an all-zero dashboard. SLA checks confirmed creation date
2026-12-08 with due dates 2026-12-09 (High), 2026-12-11 (Medium), and 2026-12-15 (Low).

The Playwright run exercised sixteen scenarios: empty state and zeroed dashboard; High-priority
creation with a backend-calculated due date; title validation without persistence; the dashboard
invariant; idempotent completion; newest-first ordering; a clean load with no console or network
errors; creation for all three priorities; rejection of invalid input; completion and count
updates; the exact Pending/Overdue clock boundary; persistence and safe text rendering; a differing
browser timezone; keyboard operation and colour-independent status; a narrow mobile viewport; and
health plus CORS behaviour.

## 15. Defects, Resolutions, and Decisions

Several defects were found and corrected during implementation:

1. **Non-conforming 422 body.** FastAPI's default validation response did not match the required
   safe envelope. A custom `RequestValidationError` handler was added to emit the
   `{"error":{code,message,fields}}` structure.
2. **Prefixed validation messages.** Pydantic messages arrived with a `Value error, ` prefix. The
   handler now strips the prefix so field messages read cleanly.
3. **Port drift and CORS mismatch.** Vite could silently choose a different port, placing the app
   on an origin outside the allowlist. The server was pinned to `127.0.0.1:5173` with
   `strictPort`, and an `/api` proxy was added for development and preview.
4. **Browser-derived date and status drift.** Deriving dates or status in the browser could
   disagree with the server near midnight. The backend was made authoritative, and the UI now
   displays backend values verbatim.
5. **Malformed-row fragility.** A corrupt SQLite row could break list or dashboard requests. Row
   parsing now detects malformed rows and skips them with a warning.
6. **Completion repetition.** Repeated completion risked inconsistent state. Completion was made
   idempotent.
7. **Server-managed field injection.** Clients could attempt to set server-managed fields. The
   create schema uses `extra="forbid"`, so such requests return 422.

The principal design decisions were backend authority over dates and status, immutable creation
facts, UTC timestamp storage with local calendar decisions, standard-library SQLite behind a small
repository, same-origin frontend proxying, Playwright-only browser verification, and test-only
clock isolation. These decisions are recorded in the Feature 002 plan and in the project README.

## 16. Limitations, Future Work, and Conclusion

The feature has the following limitations. It is single-user and unauthenticated, so it must
remain a local demonstration. SLA dates use the configured application timezone rather than each
learner's local timezone. Public holidays are not excluded. Tasks cannot be edited, deleted, or
reopened. Title and description limits are fixed. Dashboard counts are point-in-time only, and
SQLite is appropriate for one local backend instance rather than distributed or high-concurrency
use. Malformed rows are skipped rather than repaired.

Future work could add authentication and authorization before any public deployment, edit and
delete actions with an audit trail, optional holiday calendars and configurable working-day
policies, per-user timezone preferences, pagination and reporting exports, a CI pipeline covering
all verification layers, structured privacy-preserving logging, and a containerised deployment
with HTTPS.

The feature meets its stated objectives and was verified end to end. The backend passes 41 tests,
the frontend passes lint and build, the browser suite passes 16 end-to-end scenarios, and the
production smoke suite passes 62 of 62 checks with no console, page, or network errors. Tasks
persist across reloads and backend restarts, the SLA policy behaves correctly for all priorities
and weekend boundaries, and dashboard counts remain internally consistent. The application is
correctly scoped as a local, loopback-only, unauthenticated demonstration, and the preserved
Feature 001 artifacts remain untouched.

The final measured outcomes and the supporting screenshots and JSON report are recorded in
`README.md` and `frontend/test-results/`.
