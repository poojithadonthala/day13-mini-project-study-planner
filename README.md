# Study Planner — SLA Tracking

A local, single-user study planner that calculates an SLA due date for every task from its
priority and creation date, tracks each task as Pending, Overdue, or Completed, and shows live
dashboard totals. The backend is the sole authority for dates and status; the React frontend
only displays the values the API returns.

> **Deployment warning:** This application is an unauthenticated, local/single-user
> demonstration. It must **not** be deployed to a public network or exposed as a public service.
> Authentication and authorization are prerequisites for any future multi-user deployment and are
> intentionally out of scope for this feature.

- **Lab report:** [docs/DAY13_LAB_REPORT.md](docs/DAY13_LAB_REPORT.md)
- **Feature 002 specification:** [specs/002-sla-tracking/spec.md](specs/002-sla-tracking/spec.md)
- **Feature 002 plan:** [specs/002-sla-tracking/plan.md](specs/002-sla-tracking/plan.md)
- **Feature 002 tasks:** [specs/002-sla-tracking/tasks.md](specs/002-sla-tracking/tasks.md)
- **Architecture direction (Activity 3):** [docs/architecture.md](docs/architecture.md)

---

## 1. Overview

The Study Planner is a two-part web application:

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | Create tasks, display task cards, show dashboard counts |
| Backend | Python + FastAPI + Pydantic v2 | Validate input, set `created_at`, compute `creation_date` and `sla_due_date`, derive `status`, compute dashboard counts |
| Storage | SQLite (Python standard-library `sqlite3`) | Durable, parameterized persistence across restarts |

A learner enters a **title**, an **optional description**, and a **priority** (High, Medium, or
Low). The backend stamps the creation time in UTC, converts it to the configured application
timezone (`Asia/Kolkata` by default) to obtain the creation date, and adds the priority's
working-day allowance while skipping Saturdays and Sundays. Public holidays are not excluded.

## 2. Problem Statement

Learners need deadlines that reflect task priority and real working days without calculating
dates by hand. The original Study Planner (Feature 001) asked the learner to choose a due date
and stored tasks in browser `localStorage`. That behaviour does not give a consistent,
server-authoritative deadline, does not survive a browser change, and cannot enforce a shared
priority policy.

Feature 002 replaces the user-entered due date with a backend-calculated SLA due date and durable
server-side storage. The backend is the single source of truth for `creation_date`,
`sla_due_date`, and `status`, so the result is deterministic regardless of the browser's clock or
timezone.

## 3. Objectives

- Calculate an SLA due date on the server from priority and creation date.
- Count Monday–Friday only; exclude Saturdays and Sundays; do not exclude public holidays.
- Persist tasks durably so they survive backend restarts.
- Display title, description, priority, creation date, SLA due date, UTC creation timestamp, and
  a text status.
- Derive exact status labels `Pending`, `Overdue`, and `Completed` on the backend.
- Provide dashboard counts for Total, Pending, Completed, and Overdue that always satisfy
  `Total = Pending + Completed + Overdue`.
- Validate all input at the backend boundary and return safe, consistent errors.
- Keep the deployment local and loopback-only with an explicit CORS allowlist.

## 4. Features

- Create a task with a required title, optional description, and required priority.
- Backend-calculated SLA due date (High = 1, Medium = 3, Low = 5 working days).
- Immutable creation facts stored on each task: creation-time timezone, creation date, SLA due
  date.
- Derived status per request in the currently configured application timezone.
- Idempotent "Mark as completed" action.
- Live dashboard: Total, Pending, Completed, Overdue.
- Newest-first task list with a deterministic `created_at DESC, id DESC` order.
- Exact empty state: `No study tasks yet.`
- Unicode code-point validation on both backend and frontend (title ≤ 120, description ≤ 1000).
- Safe error envelope for validation, not-found, and unexpected failures.
- Accessible UI: visible labels, keyboard operation, focus styles, and text status labels that do
  not rely on colour alone.
- HTML-like content is rendered as literal text, never as markup.

## 5. Technology Stack

**Backend**

- Python 3.11+ (verified with the bundled `.venv`)
- FastAPI, Uvicorn, Pydantic v2
- `tzdata` for IANA timezones on Windows
- `sqlite3` from the Python standard library
- pytest + FastAPI `TestClient` (httpx) for tests

**Frontend**

- React 19, React DOM 19
- TypeScript 7 (build-time type checking)
- Vite 8 with `@vitejs/plugin-react`
- Oxlint for linting
- Playwright for end-to-end tests

**Tooling**

- Windows / PowerShell
- Node.js 20+ (verified with Node.js 24)
- Git

## 6. Architecture

```text
Browser (React + TypeScript)
        │  same-origin JSON over /api (Vite proxy)
        ▼
FastAPI application (127.0.0.1:8000)
  ├─ routes  → validate IDs, map HTTP status codes
  ├─ service → clock, timezone, SLA, status, dashboard
  ├─ schemas → Pydantic validation (source of truth)
  ├─ sla     → working-day arithmetic
  ├─ status  → Pending / Overdue / Completed
  └─ repository → parameterized SQLite access
        ▼
SQLite database (backend/data/study.db by default)
```

Key flow on task creation:

1. The browser sends only `title`, `description`, and `priority`.
2. Pydantic rejects any server-managed field (`created_at`, `creation_date`,
   `creation_timezone`, `sla_due_date`, `completed`, `status`) with HTTP 422.
3. The service reads `now_utc` from the clock, converts it to `APP_TIMEZONE`, and takes the date
   portion as `creation_date`.
4. The SLA module advances day by day, counting Monday–Friday, until the priority allowance is
   reached. The creation date itself is not counted.
5. The task is stored with its immutable creation facts and returned with a derived `status`.

The frontend never recomputes dates or status. The Vite dev and preview servers proxy `/api` to
the backend so browser calls are same-origin during local development.

## 7. Folder Structure

```text
Day13_Complete/
├── README.md                     # This document
├── docs/
│   ├── architecture.md           # Activity 3 future-direction architecture (preserved)
│   └── DAY13_LAB_REPORT.md       # Formal Day 13 lab report
├── specs/
│   ├── 001-study-task-management/  # Preserved Feature 001 specification artifacts
│   └── 002-sla-tracking/           # spec.md, plan.md, tasks.md for this feature
├── .specify/                     # Spec Kit configuration and constitution
├── .cursor/                      # Preserved Activity 2/3 Cursor rules
├── backend/
│   ├── app/
│   │   ├── main.py               # create_app factory, CORS, routers
│   │   ├── config.py             # env settings, IANA validation, loopback default
│   │   ├── clock.py              # Clock protocol, SystemClock, FrozenClock (tests)
│   │   ├── db.py                 # connection factory, schema, transaction session
│   │   ├── models.py             # internal immutable TaskRecord
│   │   ├── schemas.py            # Pydantic request/response/error models
│   │   ├── sla.py                # High=1 / Medium=3 / Low=5 working days
│   │   ├── status.py             # Pending / Overdue / Completed classification
│   │   ├── repository.py         # parameterized SQL, malformed-row handling
│   │   ├── service.py            # create/list/complete/dashboard orchestration
│   │   ├── errors.py             # safe error envelope and handlers
│   │   └── api/routes.py         # /api endpoints
│   ├── tests/
│   │   ├── conftest.py           # isolated temp DB, app/client/clock fixtures
│   │   ├── e2e_test_server.py    # test-only clock/reset harness (never shipped)
│   │   ├── unit/                 # test_sla.py, test_status.py, test_validation.py
│   │   └── integration/          # task, completion, dashboard, persistence, security tests
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── src/
│   │   ├── main.tsx, App.tsx
│   │   ├── api.ts, types.ts, useTasks.ts
│   │   ├── components/           # TaskForm, TaskList, TaskItem, Dashboard
│   │   ├── utils/codePoints.ts
│   │   └── index.css
│   ├── e2e/                      # Playwright specs
│   ├── scripts/smoke.mjs         # 62-check production smoke runner
│   ├── playwright.config.ts
│   ├── vite.config.ts
│   ├── index.html
│   └── package.json
├── index.html, styles.css, src/*.js   # Preserved, empty Feature 001 scaffolding
└── package.json                  # Preserved Feature 001 metadata
```

Feature 001 artifacts are kept as historical evidence and are not part of the running
application. The working implementation lives only under `backend/` and `frontend/`.

## 8. Backend

The backend is a FastAPI application created by `create_app()` in `backend/app/main.py`.

- **Configuration** (`config.py`): reads `APP_TIMEZONE` (default `Asia/Kolkata`), `DATABASE_PATH`
  (default `./data/study.db`), `CORS_ORIGINS`, `HOST` (default `127.0.0.1`), and `PORT` (default
  `8000`). An invalid IANA timezone or port aborts startup.
- **Clock** (`clock.py`): `SystemClock` is used in production; `FrozenClock` is used only by tests
  and the separate E2E harness. The production factory has no clock override switch.
- **Database** (`db.py`): creates the parent directory, enables `PRAGMA foreign_keys` and a busy
  timeout, and creates the schema if absent.
- **Schemas** (`schemas.py`): Pydantic models with `extra="forbid"` on the create payload, so
  server-managed fields are rejected instead of silently ignored.
- **Service** (`service.py`): stamps `created_at`, derives `creation_date` in the configured
  timezone, calculates `sla_due_date`, derives `status`, and computes dashboard counts from
  persisted rows at request time.
- **Repository** (`repository.py`): uses `?` placeholders only; validates rows when reading and
  skips malformed rows with a warning instead of crashing.
- **Errors** (`errors.py`): maps `ApiError`, Pydantic `RequestValidationError`, and unexpected
  exceptions to the safe error envelope without leaking stack traces, SQL, file paths, or
  secrets.

## 9. Frontend

The frontend is a React + TypeScript single-page application built with Vite.

- `src/api.ts` is a typed `fetch` wrapper. It calls `/api/tasks`, `/api/tasks/{id}/complete`, and
  `/api/dashboard`. Same-origin is the default; `VITE_API_BASE_URL` is only needed for a
  cross-origin deployment.
- `src/useTasks.ts` owns loading, saving, error, field-error, and announcement state, and refreshes
  tasks and dashboard together after each create or completion.
- `src/components/TaskForm.tsx` provides labelled title, description, and priority inputs, live
  Unicode code-point counters, inline validation, and duplicate-submit protection.
- `src/components/TaskList.tsx` renders the exact empty state and delegates each card to
  `TaskItem.tsx`.
- `src/components/TaskItem.tsx` shows priority, creation date, SLA due date, a UTC-labelled
  creation timestamp, a text status badge, and a "Mark as completed" action.
- `src/components/Dashboard.tsx` renders Total, Pending, Completed, and Overdue counts.
- `src/utils/codePoints.ts` counts Unicode code points so limits match the backend.

The frontend displays backend-provided `status` and `creation_date` verbatim and never derives
Pending/Overdue from the browser clock.

## 10. SQLite Persistence

- One table, `tasks`, with an integer primary key and columns for title, description, priority,
  `created_at`, `creation_timezone`, `creation_date`, `sla_due_date`, and `completed`.
- A check constraint restricts priority to `High`, `Medium`, `Low`, and completion to `0`/`1`.
- An index on `(created_at DESC, id DESC)` supports deterministic newest-first ordering.
- Access uses parameterized SQL through a short-lived connection per operation, with commit on
  success and rollback on error.
- The database file path is configurable through `DATABASE_PATH`. Tests use isolated temporary
  databases. Runtime databases under `backend/data/` are excluded from version control.

## 11. SLA Rules

The backend calculates `sla_due_date` from the creation date in the configured application
timezone. Counting starts on the calendar day after creation; the creation date itself is not
counted.

| Priority | Working-day allowance |
|---|---:|
| High | 1 |
| Medium | 3 |
| Low | 5 |

- Working days are Monday through Friday.
- Saturdays and Sundays are excluded.
- Public holidays are **not** excluded (no holiday calendar is used).
- Weekend-created tasks begin counting from the next working day.
- The default application timezone is **`Asia/Kolkata`** (IST, UTC+05:30, no daylight saving).
- Each task stores the timezone in effect at creation. Changing `APP_TIMEZONE` later does not
  recalculate stored dates; it can only reclassify status near a date boundary.

Example calculations in `Asia/Kolkata`:

| Creation date | Priority | SLA due date |
|---|---|---|
| Friday 2026-12-11 | High | Monday 2026-12-14 |
| Saturday 2026-12-12 | High | Monday 2026-12-14 |
| Sunday 2026-12-13 | High | Monday 2026-12-14 |
| Friday 2026-12-11 | Medium | Wednesday 2026-12-16 |
| Friday 2026-12-11 | Low | Friday 2026-12-18 |

Verified live example (creation date 2026-12-08): High → 2026-12-09, Medium → 2026-12-11,
Low → 2026-12-15.

## 12. Task Statuses

The backend derives exactly one status per task on each request:

| Status | Rule |
|---|---|
| `Pending` | Not completed and `sla_due_date >=` the current date in the configured timezone. |
| `Overdue` | Not completed and `sla_due_date <` the current date in the configured timezone. |
| `Completed` | `completed = true`, regardless of the due date. |

A task is Pending through the entire due date and becomes Overdue at 00:00:00 on the next
calendar day in the configured timezone (18:30:00 UTC on the due date for `Asia/Kolkata`).
Completed tasks are never counted as Overdue. Status is always shown as text, not colour alone.

## 13. Dashboard

Counts are computed from persisted tasks at request time using the current date in the
configured application timezone.

| Count | Definition |
|---|---|
| Total | All persisted tasks. |
| Pending | Not completed, due today or later. |
| Overdue | Not completed, due date in the past. |
| Completed | Completed, regardless of due date. |

Invariant: `Total = Pending + Completed + Overdue` for the same snapshot. The empty database
returns all zeros. Counts are never stored separately or hardcoded.

## 14. API Endpoints

Base URL: `http://127.0.0.1:8000`

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/health` | Liveness probe (alias) | `200 {"status":"ok"}` |
| GET | `/api/health` | Liveness probe | `200 {"status":"ok"}` |
| POST | `/api/tasks` | Create a task and calculate its SLA | `201` task object |
| GET | `/api/tasks` | List tasks newest first | `200 {"tasks":[...]}` |
| POST | `/api/tasks/{id}/complete` | Mark a task completed (idempotent) | `200` task object |
| GET | `/api/dashboard` | Dashboard counts | `200 {"total","pending","completed","overdue"}` |

A task object contains `id`, `title`, `description`, `priority`, `created_at`,
`creation_timezone`, `creation_date`, `sla_due_date`, `completed`, and `status`.

Example — create a task:

```powershell
$body = @{ title = "Revise SQL joins"; description = "Chapter 4"; priority = "High" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/tasks" `
  -ContentType "application/json" -Body $body
```

The backend assigns `created_at`, `creation_date`, `sla_due_date`, `completed`, and `status`;
these fields are rejected with `422` if a client supplies them.

## 15. Validation and Error Handling

Validation is enforced on the backend with Pydantic and service rules; frontend checks are
usability-only.

| Rule | Behaviour |
|---|---|
| Title | Required; trimmed; 1–120 Unicode code points; empty/whitespace rejected. |
| Description | Optional; trimmed; empty stored as `""`; maximum 1,000 Unicode code points. |
| Priority | Exactly `High`, `Medium`, or `Low`. |
| Server-managed fields | `created_at`, `creation_date`, `creation_timezone`, `sla_due_date`, `completed`, `status` rejected with `422`. |
| Task id | Must be a positive integer; otherwise `422`. |
| Unknown task | `404` with `task_not_found`. |
| Unexpected failure | `500` with a generic safe message. |

Error envelope:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Task data is invalid.",
    "fields": { "title": "Title is required." }
  }
}
```

Errors never include stack traces, SQL, file paths, secrets, or request bodies. Logs record
operational context only, never task descriptions or full payloads.

## 16. Security and CORS

- All client input is treated as untrusted and validated at the FastAPI boundary.
- SQL is always parameterized; no string-built queries.
- User-supplied title and description are rendered as text; no raw HTML rendering.
- CORS uses an explicit allowlist (default: `localhost`/`127.0.0.1` on ports 5173 and 4173).
  Wildcard `*` is not used.
- The default bind address is loopback-only (`127.0.0.1`).
- Configuration is environment-based; no secrets are committed.
- Test-only clock and reset controls exist only in `backend/tests/e2e_test_server.py` and are
  unreachable in the production app.
- The application is unauthenticated and intended only for local, single-user demonstration.

## 17. Prerequisites

- Windows with PowerShell
- Python 3.11 or newer
- Node.js 20 or newer (verified with Node.js 24) and npm
- Git (for version control)

## 18. PowerShell Setup

From `D:\FullStack\Day13\Day13_Complete`:

```powershell
# Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt -r requirements-dev.txt

# Frontend
cd ..\frontend
npm install
npx playwright install chromium
```

## 19. Run the Application

**Terminal 1 — backend**

```powershell
cd D:\FullStack\Day13\Day13_Complete\backend
$env:APP_TIMEZONE  = "Asia/Kolkata"
$env:DATABASE_PATH = ".\data\study.db"
$env:CORS_ORIGINS  = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
$env:HOST          = "127.0.0.1"
$env:PORT          = "8000"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host $env:HOST --port $env:PORT
```

**Terminal 2 — frontend (development)**

```powershell
cd D:\FullStack\Day13\Day13_Complete\frontend
npm run dev
```

Open <http://127.0.0.1:5173>. Vite proxies `/api` to the backend, so no API base URL is required.

**Optional — production preview**

```powershell
cd D:\FullStack\Day13\Day13_Complete\frontend
npm run build
npm run preview
```

Open <http://127.0.0.1:4173>.

The Vite server binds `127.0.0.1` with `strictPort`, so it will not silently move to an origin that
is outside the CORS allowlist.

## 20. Usage

1. Enter a title and (optionally) a description.
2. Choose a priority: Low, Medium, or High.
3. Select **Add task**. The backend stores the task and returns the calculated SLA due date and
   status.
4. Review the task card: priority, creation date, SLA due date, UTC creation timestamp, and
   status.
5. Select **Mark as completed** on a finished task. The status becomes Completed, the action is
   idempotent, and dashboard counts update.
6. The dashboard shows Total, Pending, Completed, and Overdue counts at a glance.

## 21. Testing

All commands are run from the stated directory.

**Backend unit and integration tests (pytest)**

```powershell
cd D:\FullStack\Day13\Day13_Complete\backend
.\.venv\Scripts\python.exe -m pytest -q
```

Covers SLA arithmetic (including Friday/weekend/midnight boundaries), validation, status
classification, completion idempotency, dashboard invariants, persistence across app restart,
malformed-row handling, CORS, and log safety.

**Frontend lint**

```powershell
cd D:\FullStack\Day13\Day13_Complete\frontend
npm run lint
```

**Frontend type-check and production build**

```powershell
npm run build
```

**Browser end-to-end tests (Playwright)**

```powershell
npm run test:e2e
```

Playwright starts its own test-only backend harness on `127.0.0.1:8000` (with a frozen clock and
an isolated database) and the Vite dev server on `127.0.0.1:5173`. Ports 8000 and 5173 must be
free before the run.

## 22. Production Smoke Test

`frontend/scripts/smoke.mjs` performs 62 checks against the built frontend and the real
production backend. It verifies health, empty state, SLA dates for all priorities, UI fields,
dashboard transitions, newest-first ordering, reload persistence, validation, literal-text
rendering, keyboard navigation, mobile layout, CORS, and the absence of console, page, and
network errors.

```powershell
# Terminal 1: backend with a fresh database
cd D:\FullStack\Day13\Day13_Complete\backend
if (Test-Path ".\data\smoke.db") { Remove-Item ".\data\smoke.db" -Force }
$env:DATABASE_PATH = ".\data\smoke.db"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2: built frontend preview
cd D:\FullStack\Day13\Day13_Complete\frontend
npm run build
npm run preview

# Terminal 3: run the smoke checks
cd D:\FullStack\Day13\Day13_Complete\frontend
node scripts/smoke.mjs
```

The runner writes a JSON report to `frontend/test-results/production-smoke.json` and saves
desktop and mobile screenshots there.

## 23. Actual Verified Results

The following results were produced by an independent clean rerun on 2026-12-08 from
`D:\FullStack\Day13\Day13_Complete`:

| Check | Command | Result |
|---|---|---|
| Backend tests | `.\.venv\Scripts\python.exe -m pytest -q` | **41 passed**, 1 third-party Starlette/httpx deprecation warning, 1.23 s |
| Frontend lint | `npm run lint` | **Passed**, no findings (exit 0) |
| Frontend build | `npm run build` | **Passed**, 23 modules transformed, ~192 ms |
| Browser E2E | `npm run test:e2e` | **16 passed** (16.1 s) |
| Production smoke | `node scripts/smoke.mjs` | **62 passed / 0 failed** |

Smoke-run final counts: `total=5, pending=4, completed=1, overdue=0`. Console errors: 0. Page
errors: 0. Failed network requests: 0. Initial empty dashboard was verified as all zeros.

The single pytest warning originates in the third-party `fastapi/testclient.py` import
(Starlette recommends `httpx2`) and is not caused by application code.

## 24. Bugs Found and Fixes

| Issue | Resolution |
|---|---|
| Default FastAPI `422` body did not match the required safe envelope. | Added a custom `RequestValidationError` handler that emits `{"error":{code,message,fields}}`. |
| Validation message text from Pydantic included a `Value error, ` prefix. | Stripped the prefix in the error handler so messages read cleanly. |
| Vite could silently change ports, producing an origin outside the CORS allowlist. | Pinned `host: 127.0.0.1`, `port: 5173`, and `strictPort: true`; added a `/api` same-origin proxy for dev and preview. |
| Browser-derived dates/status could disagree with the backend around midnight. | Made the backend authoritative for `creation_date`, `sla_due_date`, and `status`; the UI displays backend values verbatim. |
| Malformed SQLite rows could break list or dashboard requests. | Added row parsing with `MalformedRow` detection; bad rows are logged and skipped. |
| Repeated completion could risk duplicate or contradictory state. | Made completion idempotent; a completed task returns unchanged. |
| Client could try to set server-managed fields. | Set `extra="forbid"` on the create schema so such requests return `422`. |
| `Asia/Kolkata` IANA data missing on Windows. | Added the `tzdata` dependency and validate the timezone at startup. |

## 25. Key Decisions

- **Backend authority:** `creation_date`, `sla_due_date`, and `status` are computed only on the
  backend; the frontend never recomputes them from the browser clock.
- **Immutable creation facts:** each task stores its creation-time timezone, creation date, and
  SLA due date. A later timezone change never rewrites them.
- **UTC storage, local calendar:** timestamps are stored in UTC, but calendar-day decisions use
  the configured application timezone (`Asia/Kolkata` by default).
- **`sqlite3` over an ORM:** a single table with a few operations does not justify an ORM; this
  keeps the dependency set small and the SQL reviewable.
- **Same-origin frontend:** Vite proxies `/api` in development and preview, avoiding CORS
  complexity for normal local use while the backend still enforces an allowlist for cross-origin
  requests.
- **Playwright only:** frontend behaviour is verified through browser E2E; Vitest and React
  Testing Library are intentionally not added, per the specification.
- **Test-only controls isolated:** the frozen clock and reset endpoints exist only in the E2E
  harness, never in the production application.
- **Deterministic ordering:** `ORDER BY created_at DESC, id DESC` gives a stable newest-first
  order even when timestamps collide.
- **Preserved history:** Feature 001 artifacts, the Activity 3 architecture document, and the
  Cursor rules are retained as evidence and are not rewritten.

## 26. Known Limitations

- Single-user, unauthenticated, local only; not suitable for public or multi-user deployment.
- SLA uses the configured application timezone, not each learner's local timezone.
- Public holidays and organisation-specific non-working days are not excluded.
- Tasks cannot be edited, deleted, archived, or reopened.
- Title and description limits (120 / 1,000 code points) are fixed, not configurable.
- Dashboard counts are point-in-time values; no historical snapshots are retained.
- SQLite is appropriate for one local backend instance, not distributed or high-concurrency use.
- Malformed persisted rows are skipped rather than repaired.
- Vitest/React Testing Library are not used; component behaviour is covered through E2E only.

## 27. Future Work

- Add authentication and authorization before any public or multi-user deployment.
- Add edit, delete, and reopen actions with an audit trail.
- Add optional holiday calendars and configurable working-day policies.
- Support a per-user timezone preference if the product becomes multi-user.
- Add pagination and reporting exports for larger task histories.
- Add a CI pipeline that runs pytest, lint, build, E2E, and the production smoke suite.
- Add structured, privacy-preserving operational logging and metrics.
- Add a containerised or service-based deployment story with HTTPS and auth.

## 28. Evidence

Captured by the automated smoke run under `frontend/test-results/`:

- [production-smoke-desktop.png](frontend/test-results/production-smoke-desktop.png) — desktop
  dashboard and task list after the smoke scenario.
- [production-smoke-mobile.png](frontend/test-results/production-smoke-mobile.png) — narrow
  mobile viewport with no horizontal overflow.
- [production-smoke.json](frontend/test-results/production-smoke.json) — full 62-check report,
  final counts, and console/page/network error arrays.
- [mobile-viewport.png](frontend/test-results/mobile-viewport.png) — E2E mobile capture.

No separately captured user screenshot was present in the project at the time of this report, so
none is referenced or fabricated. All numbers in this README come from the reruns recorded in
`docs/DAY13_LAB_REPORT.md`.

## 29. Completion Summary

Feature 002 is implemented and independently verified:

- Backend SLA, validation, persistence, completion, dashboard, and security behaviour are covered
  by **41 passing pytest tests**.
- The frontend passes **lint**, **type-check/build**, and **16 Playwright E2E tests**.
- The production build passes **62/62 smoke checks** with **zero** console, page, or network
  errors and correct dashboard totals.
- Tasks persist across browser reload and real backend restarts.
- The application remains a local, loopback-only, unauthenticated demonstration, as required.

For the full narrative, methodology, and verification detail, see
[docs/DAY13_LAB_REPORT.md](docs/DAY13_LAB_REPORT.md).
