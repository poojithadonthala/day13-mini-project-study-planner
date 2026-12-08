# Implementation Plan: Study Planner SLA Tracking

**Branch**: `002-sla-tracking` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-sla-tracking/spec.md`

**Scope note**: This plan was requested as a single-artifact planning step. The Phase 0
research decisions, Phase 1 data model, API contract, and quickstart validation content are
consolidated into the sections below rather than emitted as separate `research.md`,
`data-model.md`, `contracts/`, and `quickstart.md` files, to respect the explicit instruction
to create or update **only** `specs/002-sla-tracking/plan.md`. `tasks.md` is intentionally not
created; it is the `/speckit.tasks` output and depends on this plan.

**Evidence note**: `specs/001-study-task-management/` (vanilla HTML/CSS/JavaScript +
`localStorage`), `.specify/memory/constitution.md`, `docs/architecture.md`, and
`.cursor/rules/*.mdc` are preserved Activity 1/2/3 evidence. This plan does not modify them.
Feature 002 is a new implementation, not a rewrite of Feature 001 or of the Activity 3
architecture document.

---

## Summary

Deliver a local, single-user SLA tracking feature for the Study Planner using a React +
TypeScript frontend and a FastAPI + Python backend with SQLite persistence. A learner creates
a study task with a title, optional description, and priority. The backend records the creation
timestamp in UTC, derives an immutable creation date and an immutable SLA due date from the
application timezone configured at creation, and exposes a derived status (`Pending`,
`Overdue`, `Completed`) plus dashboard counts.

The core delta from the Feature 001 vanilla plan and the Activity 3 architecture draft is that
the learner does **not** choose a due date and the browser does **not** compute status or dates.
The backend is the sole authority for `creation_date`, `sla_due_date`, and `status`.

The implementation stays deliberately small: one FastAPI application, one React SPA, one
SQLite file, standard-library `sqlite3` with parameterized SQL, pytest + FastAPI `TestClient`
for backend verification, and Playwright for browser verification. No authentication,
notifications, roles, queues, caches, or other infrastructure are added.

---

## Architecture Decisions

### ADR-001: SLA due dates are calculated on the backend, not supplied by the learner

- **Context**: Feature 001 let the learner pick `dueDate`. Feature 002 must derive a working-day
  SLA deadline from priority and creation date. The spec requires the backend to be the sole
  authority for `creation_date`, `sla_due_date`, and `status` (Problem Statement, FR-005,
  FR-006, FR-013) and requires a deliberate recorded delta from the Activity 3 architecture
  material (spec "Relationship to the Existing Specification", planning note).
- **Decision**: The create request accepts only `title`, `description`, and `priority`. The
  backend obtains `created_at` from its own clock, converts it to the creation-time application
  timezone, stores `creation_timezone`, `creation_date`, and the computed `sla_due_date`, and
  rejects client-supplied `created_at`, `creation_date`, `creation_timezone`, `sla_due_date`,
  `completed`, and `status` with HTTP 422.
- **Consequences**:
  - The frontend is display-only for dates and status; no browser clock or timezone arithmetic.
  - SLA behavior is unit-testable without a browser.
  - The API contract intentionally differs from the Activity 3 draft, which still mentions a
    user-supplied due date. That draft and the Cursor rules remain unchanged; this plan records
    the decision instead of rewriting them.
- **Alternatives rejected**:
  - Keeping a user-entered due date and layering SLA on top: contradicts the approved spec.
  - Calculating SLA in the browser: violates backend authority and is not deterministic across
    browsers/timezones.
  - Accepting a client `created_at` for "historical" tasks: violates FR-005/AC-025 and weakens
    immutability guarantees.

### ADR-002: Creation facts are immutable; status uses the current configured timezone

- **Context**: The spec separates creation-time rules from request-time status classification
  (lines 29–39, FR-006, FR-007, AC-024, SC-011).
- **Decision**: Persist `creation_timezone`, `creation_date`, and `sla_due_date` at creation and
  never recalculate them. Status is computed per request as:
  - `Completed` when `completed = true`;
  - otherwise `Pending` when `sla_due_date >= current date` in the currently configured
    application timezone;
  - otherwise `Overdue`.
  The application timezone is read from settings loaded at application startup; changing it
  requires restarting the local backend. "Currently configured" therefore means the value held
  by the running application instance.
- **Consequences**: Changing `APP_TIMEZONE` may reclassify near-boundary incomplete tasks, but
  never rewrites stored dates. Tests can prove immutability by starting two app instances with
  different settings against the same database.

### ADR-003: SQLite via standard-library `sqlite3` behind a small repository

- **Context**: Durable local persistence is required (FR-012, FR-035, NFR-005), and minimal
  dependencies are required (constitution VI).
- **Decision**: Use Python's stdlib `sqlite3` with parameterized SQL and row validation in a
  repository module. No ORM is added because a single table with three simple operations does
  not justify the dependency. The repository returns domain objects or raises typed,
  non-sensitive errors; HTTP handlers never embed SQL.
- **Consequences**: Simple, dependency-light, easy to review. Must explicitly handle malformed
  rows, transactions, and connection lifecycle (documented below).

### ADR-004: Deterministic frontend verification through Playwright only

- **Context**: The spec requires Playwright and explicitly excludes Vitest/React Testing
  Library unless planning finds an essential gap (Testing Expectations, Out of Scope).
- **Decision**: Verify frontend behavior through Playwright E2E against the real backend test
  harness. Do not add Vitest or React Testing Library.
- **Consequences**: One browser test stack; fewer dependencies. Unit-level frontend helper logic
  is intentionally minimal (code-point counting and formatting only) and is exercised through
  E2E. If a future gap requires component tests, that is a spec change, not a silent addition.

### ADR-005: Test clock and test controls live only in a test harness

- **Context**: Historical Friday/Saturday/Sunday creation dates and status-boundary checks
  require a controllable clock, but test controls must be impossible in normal configuration
  (FR-034, NFR-014, Security and Governance).
- **Decision**: `create_app(settings, clock=...)` accepts a clock dependency. Production
  `app/main.py` constructs the app with `SystemClock` and exposes no env flag to inject or
  manipulate a clock. A separate `backend/tests/e2e_test_server.py` builds the app with a
  `ControllableClock` and mounts a `/__test__/clock` route **only** in that harness. Playwright's
  `webServer` starts this harness with a per-run temporary SQLite database.
- **Consequences**: E2E can freeze/advance time deterministically without adding a production
  test endpoint or accepting client-supplied creation dates. The production app factory contains
  no route, env var, or branch that enables clock control.

### ADR-006: Deterministic ordering with an explicit secondary key

- **Context**: The list must be newest first by `created_at` (FR-033, AC-030); frozen-clock
  tests can create multiple tasks with identical timestamps.
- **Decision**: Persist a monotonic integer primary key and sort with
  `ORDER BY created_at DESC, id DESC`. Expose `id` as an opaque string. The secondary key
  guarantees a stable total order and reflects insertion order for equal timestamps.
- **Consequences**: List and Playwright ordering assertions are deterministic. Clients must not
  parse `id`.

---

## Technical Context

**Language/Version**: Python 3.11+ (backend), TypeScript 5.x + React 18/19 (frontend); Node.js 20+
required (workspace has Node.js 24); SQLite 3 via Python stdlib
**Primary Dependencies**:
- Backend: FastAPI, Uvicorn, Pydantic v2, `tzdata` (Windows IANA timezone database), pytest,
  httpx (FastAPI `TestClient` transport)
- Frontend: react, react-dom, typescript, vite, `@vitejs/plugin-react`, `@playwright/test`
**Storage**: SQLite file at a configurable path; one `tasks` table; parameterized SQL
**Testing**: pytest unit + FastAPI `TestClient` integration; Playwright browser E2E against a
test-harness server; no Vitest/RTL
**Target Platform**: Windows/PowerShell developer machine; local loopback-only services
**Project Type**: Web application (`frontend/` + `backend/`)
**Performance Goals**: Local single-user responsiveness only; list and dashboard render within
about one second for a few hundred tasks. No performance infrastructure (FR-035, NFR-015).
**Constraints**: Backend-authoritative SLA/status; UTC timestamps; `Asia/Kolkata` default;
loopback-only default bind; strict CORS allowlist; no secrets; no auth in this feature;
all input validated at the FastAPI/Pydantic boundary; user content rendered as text.
**Scale/Scope**: One learner, one local deployment, one task table, one main UI screen plus
dashboard summary; no pagination or multi-user concerns.

**Timezone note (Windows)**: `zoneinfo` on Windows requires the `tzdata` package for IANA
identifiers such as `Asia/Kolkata`. This is a justified dependency and must be installed with
the backend requirements.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status | Notes |
|---|---|---|---|
| I. Simplicity | Simplest design that meets the spec; no unnecessary abstraction | PASS | Two small apps, one table, stdlib SQLite, no ORM/cache/queue/auth. |
| II. Specification-First | Written spec with requirements and acceptance criteria before coding | PASS | `spec.md` defines FR-001..FR-035, NFR-001..NFR-015, AC-001..AC-030, SC-001..SC-011. |
| III. Security | Validate all input at boundaries; safe errors; no secrets/sensitive logs | PASS | Pydantic validation, 422 contract, parameterized SQL, safe errors, log exclusions, loopback + CORS. |
| IV. Usability | Accessible, consistent UI with clear errors | PASS | Visible labels, keyboard operation, focus, text status labels, error regions, Playwright accessibility checks. |
| V. Testing | Automated tests for important behavior, deterministic | PASS | pytest unit/integration + Playwright E2E with injected clock and isolated DB. |
| VI. Maintainability | No unnecessary dependencies; clear responsibilities | PASS | Minimal dependency set; `api`/`service`/`sla`/`repository` boundaries; frontend API client isolated. |
| VII. Compatibility | Preserve existing working behavior and evidence | PASS | Feature 001, Activity 3 docs, and Cursor rules are untouched; Feature 002 is additive. |
| VIII. Quality | Verified behavior, not code presence | PASS | Completion requires passing pytest + Playwright + manual verification per quickstart below. |

**Gate result (pre-Phase 0)**: PASS — no violations, no complexity exceptions required.

---

## Project Structure

### Documentation (this feature)

```text
specs/002-sla-tracking/
├── spec.md              # Approved specification (unchanged by this plan)
├── plan.md              # This file (only artifact created in this step)
├── research.md          # Deferred; decisions consolidated below
├── data-model.md        # Deferred; model consolidated below
├── contracts/           # Deferred; API contract consolidated below
├── quickstart.md        # Deferred; validation guide consolidated below
└── tasks.md             # Phase 2 output of /speckit.tasks - NOT created here
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # create_app factory + SystemClock wiring; uvicorn entry
│   ├── config.py            # env-based Settings, IANA validation, loopback default
│   ├── clock.py             # Clock protocol, SystemClock, test ControllableClock
│   ├── db.py                # connection factory, schema init, pragmas
│   ├── models.py            # internal immutable domain task record
│   ├── schemas.py           # Pydantic request/response/error models
│   ├── sla.py               # SLA allowance map + working-day algorithm
│   ├── repository.py        # parameterized CRUD, row validation, malformed-row skip
│   ├── service.py           # create/list/complete/get-dashboard orchestration
│   ├── status.py            # status classification from stored dates + current tz
│   ├── errors.py            # safe API error types + exception handlers
│   └── api/
│       ├── __init__.py
│       └── routes.py        # /api/tasks, /api/tasks/{id}/complete, /api/dashboard
├── tests/
│   ├── conftest.py          # isolated temp DB, app fixture, client fixture, frozen clock
│   ├── e2e_test_server.py   # test-only app instance + /__test__/clock (never shipped)
│   ├── unit/
│   │   ├── test_sla.py
│   │   ├── test_status.py
│   │   └── test_validation.py
│   └── integration/
│       ├── test_tasks_api.py
│       ├── test_completion_api.py
│       ├── test_dashboard_api.py
│       ├── test_persistence.py
│       ├── test_malformed_rows.py
│       └── test_security_config.py
├── requirements.txt         # FastAPI, Uvicorn, Pydantic, tzdata (pinned during implementation)
├── requirements-dev.txt     # pytest, httpx (pinned during implementation)
└── README.md                # Run steps + local-only public-deployment warning
frontend/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── playwright.config.ts
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── api/
│   │   ├── client.ts        # typed fetch wrapper, env-based API base URL
│   │   └── types.ts         # Task, Priority, Status, payloads, error shape
│   ├── components/
│   │   ├── TaskForm.tsx
│   │   ├── TaskList.tsx
│   │   ├── TaskItem.tsx
│   │   ├── Dashboard.tsx
│   │   ├── StatusLabel.tsx
│   │   └── ErrorMessage.tsx
│   ├── hooks/
│   │   └── useTasks.ts      # load/create/complete + loading/error state
│   ├── utils/
│   │   └── codePoints.ts    # Array.from(value).length helper
│   └── styles.css
└── e2e/
    ├── create-task.spec.ts
    ├── status-display.spec.ts
    ├── completion-dashboard.spec.ts
    ├── validation-safety.spec.ts
    ├── ordering-empty-state.spec.ts
    └── accessibility.spec.ts
```

**Structure Decision**: Use the web-application layout already implied by `docs/architecture.md`
and the Cursor globs (`backend/**/*.py`, `frontend/**/*.tsx`). Feature 001 remains at the
repository root untouched. Feature 002 code lives only under `backend/` and `frontend/`.

---

## Implementation Structure and Major Components

### Backend components

| Component | Responsibility | Primary requirements |
|---|---|---|
| `config.py` | Load `APP_TIMEZONE`, `DATABASE_PATH`, `CORS_ORIGINS`, `HOST`, `PORT`; validate IANA timezone at startup; default bind `127.0.0.1`; fail fast on invalid timezone. | FR-007, FR-025, FR-026, FR-034, NFR-009, NFR-010 |
| `clock.py` | `Clock.now_utc()` protocol; `SystemClock` for production; `ControllableClock` only for tests. | FR-005, NFR-014, ADR-005 |
| `db.py` | Open SQLite connection per request, `PRAGMA foreign_keys=ON`, busy timeout, create schema if absent, create parent directory. | FR-012, NFR-003, NFR-005 |
| `models.py` (domain) | Immutable task record carrying stored fields plus derived status; internal only. | Key Entities |
| `schemas.py` | `TaskCreate` (`extra="forbid"`), `TaskResponse`, `TaskListResponse`, `DashboardResponse`, safe `ErrorResponse`. | FR-005, FR-023, FR-028, FR-029 |
| `sla.py` | Allowance map High=1, Medium=3, Low=5; iterate calendar days, count Mon–Fri, exclude weekends, exclude no holidays, never count creation date. | FR-006, FR-009, FR-010, FR-011 |
| `status.py` | Derive `Pending`/`Overdue`/`Completed` from stored `completed`, `sla_due_date`, and current date in the current configured timezone. | FR-014..FR-017 |
| `repository.py` | Parameterized insert/select/update; row parsing and validation; skip/quarantine malformed rows; deterministic ordering. | FR-012, FR-030, FR-033, NFR-003 |
| `service.py` | Create task (clock → timezone → creation date → SLA → insert), list tasks, complete task, dashboard counts over valid rows only. | FR-001..FR-022 |
| `api/routes.py` | Thin endpoints, response models, HTTP status mapping. | FR-024, FR-028, FR-029 |
| `errors.py` | Map `RequestValidationError`, `NotFound`, and unexpected exceptions to the safe error envelope; no stack/SQL/path leakage. | FR-024, NFR-004, AC-019 |

### Frontend components

| Component | Responsibility | Primary requirements |
|---|---|---|
| `api/types.ts` | TypeScript unions/enums for `Priority` and `Status`, `Task`, `Dashboard`, request/response and error shapes, kept aligned with Pydantic. | FR-013, FR-014, NFR-011 |
| `api/client.ts` | Typed `fetch` calls to `/api/tasks`, `/api/tasks/{id}/complete`, `/api/dashboard`; base URL from `VITE_API_BASE_URL`; parse safe errors; no secrets. | FR-013, FR-026, NFR-002 |
| `TaskForm.tsx` | Visible labels; title/description/priority inputs; code-point counters; submit; inline validation; disable duplicate submits. | FR-001..FR-004, NFR-001 |
| `TaskList.tsx` / `TaskItem.tsx` | Render tasks newest-first as returned; show priority, creation date, SLA due date, text status, completion action; exact empty-state text. | FR-013, FR-018, FR-033, AC-030 |
| `StatusLabel.tsx` | Text status labels plus non-color cue. | FR-014, NFR-001 |
| `Dashboard.tsx` | Show Total, Pending, Completed, Overdue from backend. | FR-021, FR-022 |
| `useTasks.ts` | Load/create/complete/dashboard refresh; loading, success, empty, error states; keep UI consistent with backend responses. | FR-018, FR-021, US3, US4 |
| `utils/codePoints.ts` | `Array.from(value).length` for Unicode code-point counting. | FR-023, NFR-011 |
| `styles.css` | Readable layout, visible focus, sufficient contrast, status not color-only. | NFR-001 |

---

## Data Model

### SQLite schema

```sql
CREATE TABLE IF NOT EXISTS tasks (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    title              TEXT    NOT NULL,
    description        TEXT    NOT NULL DEFAULT '',
    priority           TEXT    NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
    created_at         TEXT    NOT NULL,   -- ISO 8601 UTC, e.g. 2026-12-11T04:15:00Z
    creation_timezone  TEXT    NOT NULL,   -- IANA, e.g. Asia/Kolkata
    creation_date      TEXT    NOT NULL,   -- YYYY-MM-DD
    sla_due_date       TEXT    NOT NULL,   -- YYYY-MM-DD
    completed          INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_tasks_order ON tasks (created_at DESC, id DESC);
```

### Field rules and immutability

| Field | Rule | Mutability |
|---|---|---|
| `id` | Monotonic integer; returned to clients as an opaque string; never parsed by clients. | Immutable |
| `title` | Trimmed; 1–120 Unicode code points after trimming; otherwise 422. | Set once |
| `description` | Optional; trimmed; omitted/empty stored as `''`; max 1,000 code points. | Set once |
| `priority` | Exactly `High`, `Medium`, or `Low`. | Set once |
| `created_at` | Backend clock, stored as ISO 8601 UTC. | Immutable |
| `creation_timezone` | IANA zone in effect at creation. | Immutable |
| `creation_date` | `created_at` converted to `creation_timezone`, date portion. | Immutable |
| `sla_due_date` | Computed from `creation_date` + priority allowance. | Immutable |
| `completed` | `false` at creation; `true` after completion; idempotent. | One-way transition |
| `status` | Derived per response: `Completed` > `Overdue` > `Pending`. Never stored. | Derived |

### Malformed and quarantined rows

- A stored row is rejected from results when any field cannot be parsed or violates a domain
  rule (bad ISO timestamp, bad `creation_date`/`sla_due_date`, unknown timezone, unknown
  priority, non-boolean `completed`).
- The repository skips/quarantines the row, logs only non-sensitive context (approximate row
  id and error category), and continues serving other rows. It must not crash the request or
  expose SQL/stack details.
- **Clarification applied (peer-review Minor-2)**: rows excluded from task results are also
  excluded from **all** dashboard counts, including `Total`. Dashboard invariants are evaluated
  over the same valid, readable task set returned by the list, so
  `Total = Pending + Completed + Overdue` always holds for a snapshot.
- Malformed-row tests simulate corruption by writing unparseable date/timezone text that the
  application-level parser rejects; they do not rely on disabling schema `CHECK` constraints.

### Status derivation

```text
if completed:            status = "Completed"
elif due_date >= today:  status = "Pending"
else:                    status = "Overdue"
```

`today` is the current date in the currently configured `APP_TIMEZONE`. `due_date` is the stored
date-only `sla_due_date`. This is a calendar-date comparison, never a timestamp comparison.

---

## SLA Calculation Design

### Algorithm

```text
create_task(title, description, priority):
    now_utc            = clock.now_utc()                      # timezone-aware UTC
    creation_timezone  = settings.app_timezone                # ZoneInfo at startup
    creation_date      = now_utc.astimezone(creation_timezone).date()
    sla_due_date       = add_working_days(creation_date, ALLOWANCE[priority])
    persist(title, description, priority, now_utc.isoformat(),
            creation_timezone.key, creation_date, sla_due_date, completed=False)

add_working_days(start_date, allowance):
    current = start_date
    counted = 0
    while counted < allowance:
        current += 1 day
        if current.weekday() in Monday..Friday:   # 0..4
            counted += 1
    return current
```

Properties enforced by this algorithm:

- The creation date itself is never counted.
- Saturday and Sunday never count.
- Public holidays are not excluded (no holiday calendar).
- Friday + High = Monday; Friday + Medium = Wednesday; Friday + Low = following Friday.
- Saturday or Sunday + High = Monday.
- Month, year, and leap-day boundaries are handled by calendar-date arithmetic.
- `Asia/Kolkata` has no DST, so local midnight is always `18:30:00Z` on the previous UTC day.

### Timezone policy (peer-review Minor-1 applied)

- **Creation-side**: `created_at` is converted to the application timezone configured at
  creation; that zone is stored as `creation_timezone`; `creation_date` and `sla_due_date` are
  derived from it and are immutable.
- **Status-side**: status classification and dashboard counts use the application timezone
  currently configured for the running application, not the task's stored timezone.
- **Explicit boundary**: For tasks created while an alternate configured timezone is active,
  both creation-date determination and SLA calculation use that alternate timezone. Later
  timezone changes never recalculate their stored dates, but may change their status near a
  date boundary.
- **Startup validation**: `ZoneInfo(APP_TIMEZONE)` is evaluated during settings loading; an
  invalid IANA identifier aborts startup with a safe error. No silent UTC fallback.

---

## API Design

All endpoints are JSON under `/api`. The backend is authoritative; the frontend never sends
server-managed fields.

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| `POST` | `/api/tasks` | Create a task; calculate creation date and SLA due date. | `201` with the bare created task object | `422` invalid/malformed input or server-managed fields; `500` unexpected |
| `GET` | `/api/tasks` | List valid tasks newest-first. | `200` `{"tasks": [...]}` | `500` unexpected |
| `POST` | `/api/tasks/{task_id}/complete` | Mark completed; idempotent. | `200` with updated task object | `422` malformed id; `404` unknown id; `500` unexpected |
| `GET` | `/api/dashboard` | Counts over valid tasks. | `200` `{"total":0,"pending":0,"completed":0,"overdue":0}` | `500` unexpected |

### Create request

```json
{"title": "Read chapter 3", "description": "Optional notes", "priority": "High"}
```

- Accepted keys: `title`, `description`, `priority` only. Pydantic `TaskCreate` uses
  `extra="forbid"`, so `id`, `created_at`, `creation_date`, `creation_timezone`,
  `sla_due_date`, `completed`, `status`, and any unknown field produce `422` (FR-029, AC-025).
- `description` may be omitted; `null`/omitted normalizes to `''`.

### Task response object

```json
{
  "id": "42",
  "title": "Read chapter 3",
  "description": "Optional notes",
  "priority": "High",
  "created_at": "2026-12-11T04:15:00Z",
  "creation_timezone": "Asia/Kolkata",
  "creation_date": "2026-12-11",
  "sla_due_date": "2026-12-14",
  "completed": false,
  "status": "Pending"
}
```

`POST /api/tasks` returns this object directly (no extra wrapper); the list endpoint wraps it in
`{"tasks": [...]}`. This resolves the prior ambiguity about the create envelope.

### List response

```json
{"tasks": []}
```

Ordering: `ORDER BY created_at DESC, id DESC` (peer-review Minor-3 applied). The secondary
`id` key makes ordering deterministic when timestamps are identical, including under a frozen
test clock. The frontend renders in received order and does not re-sort.

### Completion

- `task_id` is parsed as a base-10 positive integer string. Non-integer, zero, negative, or
  otherwise malformed values return `422`; a well-formed but absent id returns `404`.
- `UPDATE tasks SET completed = 1 WHERE id = ?` followed by a read; completing an already
  completed task returns `200` with the same task (idempotent, no duplicate).
- Unknown id changes nothing.

### Dashboard

```json
{"total": 0, "pending": 0, "completed": 0, "overdue": 0}
```

Computed from valid persisted rows at request time using the current date in the current
application timezone. `Total` counts the same valid readable set used by the list; malformed
excluded rows are not counted (peer-review Minor-2 applied).

### Error envelope

```json
{"error": {"code": "validation_error", "message": "Task could not be created.", "fields": {"title": "Title is required."}}}
```

- `fields` may be omitted.
- Stable, non-sensitive codes/messages only; no stack traces, SQL, file paths, secrets, or
  internal identifiers beyond the task id.
- A custom `RequestValidationError` handler maps FastAPI/Pydantic errors (including
  `extra_forbidden` for server-managed fields) into this envelope, because FastAPI's default
  `422` body does not match the spec's safe structure.

---

## Validation Rules

| Field | Rule | Failure | Requirements |
|---|---|---|---|
| `title` | Required; trim surrounding whitespace; accept 1–120 Unicode code points after trim. | `422`, field message | FR-002, AC-005/AC-006, NFR-011 |
| `description` | Optional; trim; `null`/omitted → `''`; max 1,000 Unicode code points. | `422` when over limit | FR-004, AC-006/AC-007 |
| `priority` | Exactly `High`, `Medium`, or `Low` (case-sensitive). | `422` | FR-003, AC-007 |
| Body | Valid JSON object; unknown/forbidden keys rejected. | `422` | FR-024, FR-029, AC-025 |
| `task_id` path | Positive integer string. | `422` malformed, `404` unknown | FR-020, AC-018 |
| Characters | Count Unicode code points, not UTF-16 code units. Backend uses Python `len` on `str` (code points); frontend uses `Array.from(value).length`. | Boundary mismatch is a defect | FR-023, NFR-011, AC-022 |

Trimming: `value.strip()` for both title and description; title must be non-empty after trim.
Pydantic validators implement normalization and length checks close to the schema boundary
(backend rule validation remains authoritative).

---

## Security, Privacy, and Governance

- **Backend authority**: Pydantic schemas + service rules are the source of truth. Frontend
  checks are usability-only.
- **Injection**: Standard-library `sqlite3` with `?` placeholders only; no string-built SQL.
- **Output encoding**: React renders `title` and `description` as text; no
  `dangerouslySetInnerHTML`; tests assert HTML-like text appears literally.
- **Safe errors**: 422/404/500 mapping through the safe envelope; unexpected exceptions are
  caught and logged without request bodies or user content.
- **Log safety**: Log operation + resource id only; never task descriptions, full request
  bodies, secrets, or SQL parameters containing user content.
- **CORS**: `CORSMiddleware` with an explicit allowlist from `CORS_ORIGINS`; no `*`.
- **Bind address**: Default `HOST=127.0.0.1`. Binding publicly requires an explicit config
  change and is documented as unsupported.
- **Deployment warning**: Backend README states the app is unauthenticated and must not be
  exposed publicly; authentication is a prerequisite for any future public/multi-user use.
- **Auth out of scope**: No accounts, login, roles, tokens, or per-user isolation.
- **Data minimization**: Only title, description, and priority are collected.
- **Test controls**: Only the test-harness app can inject a clock; production config has no such
  switch, and production APIs never accept `created_at`/`creation_date`.
- **Human review**: AI-assisted code, tests, config, and docs require human review; passing
  tests must actually be run and evidenced.

---

## Configuration

| Variable | Default | Purpose | Validation |
|---|---|---|---|
| `APP_TIMEZONE` | `Asia/Kolkata` | Creation-time SLA zone and current status zone | Must be a valid IANA zone; invalid aborts startup |
| `DATABASE_PATH` | `./data/study.db` | SQLite file path | Parent directory created; test runs override with a temp path |
| `CORS_ORIGINS` | `http://localhost:5173` | Explicit allowed frontend origins (comma-separated) | No wildcard |
| `HOST` | `127.0.0.1` | Backend bind address | Loopback by default |
| `PORT` | `8000` | Backend port | Integer 1–65535 |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` (frontend) | API base URL | Frontend build/runtime config; no secrets |

Settings are loaded once at startup into an immutable object on `app.state.settings`; there is
no `.env` file committed with secrets. Changing `APP_TIMEZONE` requires restarting the local
backend (documented assumption).

---

## Test Strategy

### Backend unit tests (pytest)

`tests/unit/test_sla.py`
- High/Medium/Low allowances directly.
- Friday + High → Monday; Friday + Medium → Wednesday; Friday + Low → following Friday.
- Saturday + High → Monday; Sunday + High → Monday.
- Month, year, and leap-day boundaries.
- `Asia/Kolkata` midnight conversion: `2026-12-09T18:29:59Z` → creation date `2026-12-09`;
  `2026-12-09T18:30:00Z` → `2026-12-10`.
- Alternate IANA timezone produces the expected creation/SLA dates.
- Immutability: two app instances with different `APP_TIMEZONE` sharing a DB leave stored
  `creation_timezone`, `creation_date`, `sla_due_date` unchanged.

`tests/unit/test_status.py`
- Due today → `Pending`; due yesterday → `Overdue`; completed past-due → `Completed`.
- Overdue boundary at 00:00:00 configured time (18:30:00Z in `Asia/Kolkata`).
- Timezone change reclassifies an incomplete near-boundary task but not a completed one.

`tests/unit/test_validation.py`
- Title: missing, empty, whitespace-only, 1 code point, 120 accepted, 121 rejected.
- Description: omitted, empty, 1,000 accepted, 1,001 rejected, trim and `''` normalization.
- Priority: invalid/missing.
- Unicode: astral emoji counts as one code point at the boundary.
- Forbidden server-managed fields produce 422 (via schema/API test).

### Backend integration tests (FastAPI `TestClient`)

`tests/integration/test_tasks_api.py`
- `POST /api/tasks` for each priority; `201` shape and computed dates.
- Validation failures return `422` with the safe envelope and create no row.
- `GET /api/tasks` returns `{"tasks": [...]}`, empty state, derived status, newest-first with
  `id` tie-breaker.

`tests/integration/test_completion_api.py`
- Completion success, idempotent second call, `404` unknown, `422` malformed id, no data change
  on failure.

`tests/integration/test_dashboard_api.py`
- Empty → all zeros.
- Mixed states produce correct counts; `Total = Pending + Completed + Overdue`.
- Completed past-due counts as Completed, not Overdue.
- Counts reflect create/complete without manual maintenance.

`tests/integration/test_persistence.py`
- Create with one app/client, dispose, create a new app against the same temp DB, list and
  verify the task survives (FR-012, AC-010).

`tests/integration/test_malformed_rows.py`
- Insert an unparseable `created_at`/date/timezone directly, then list and dashboard.
- No crash, no internal leak, bad row skipped, excluded from `Total` and category counts
  (peer-review Minor-2), other rows still served.

`tests/integration/test_security_config.py`
- Parameterized content with quote/SQL-like text stores and reads back literally.
- Safe `500` for an injected unexpected failure (no stack/SQL/path).
- Logs exclude descriptions/secrets/request bodies (capture logger).
- CORS allows configured origin and blocks others.
- Default `HOST` is loopback and invalid `APP_TIMEZONE` fails startup.

### Deterministic clock and isolation

- `conftest.py` provides `frozen_clock` and builds the app with `create_app(settings, clock=...)`.
- Each test module uses `tmp_path` for a unique SQLite file; no shared DB across tests.
- Production `app/main.py` offers no clock override.
- E2E harness `backend/tests/e2e_test_server.py` mounts `/__test__/clock` only in that process.

### Playwright E2E

`playwright.config.ts` starts:
1. the backend test harness (`python backend/tests/e2e_test_server.py`) with a temp SQLite path
   and `APP_TIMEZONE=Asia/Kolkata`;
2. the frontend dev/preview server pointed at the harness base URL.
Both must be healthy before tests run; the DB is reset per run.

Scenarios mapped to the spec:
- Create High/Medium/Low tasks at frozen Friday, Saturday, and Sunday instants; verify displayed
  SLA dates (AC-001..AC-004).
- Verify creation date equals the backend-stored value; displayed `created_at` is labeled UTC.
- Run one scenario with the browser timezone set differently from `Asia/Kolkata`; displayed
  status and creation date still match backend values (AC-023).
- Priority, creation date, SLA due date, and text status are visible (US2).
- Empty list shows exactly `No study tasks yet.`; empty dashboard shows zeros (AC-030).
- Ordering is newest first, including equal-`created_at` tasks (peer-review Minor-3).
- Complete a task; status and dashboard update consistently (US3, AC-015).
- Past-due incomplete shows `Overdue`; completed past-due shows `Completed` (AC-012/AC-014).
- Invalid title/description/priority show safe feedback and create nothing (AC-005/AC-007).
- Boundary emoji title accepted; over-limit rejected (AC-022).
- HTML-like title/description render as literal text (AC-028).
- Keyboard operation, visible focus, and status not conveyed by color alone (NFR-001).

### Verification gate

- Backend pytest must pass before frontend integration is considered complete.
- Playwright must pass against the running frontend + backend harness.
- A human must perform the manual checks below and record evidence.
- Tests may not be claimed unless they exist and were actually run.

---

## Implementation Phases and Dependencies

| Phase | Work | Depends on | Exit criteria |
|---|---|---|---|
| 0 | Research decisions (ADR-001..ADR-006, dependency/timezone choices) | Spec | No `NEEDS CLARIFICATION` remains |
| 1 | Contracts/data model (embedded above) | Phase 0 | Schemas, sorting, validation, errors agreed |
| 2 | Backend scaffold: `config.py`, `clock.py`, `db.py`, schema init | Phase 1 | App starts on loopback with a temp DB; invalid timezone fails fast |
| 3 | SLA + status domain: `sla.py`, `status.py` | Phase 2 | Unit tests for calendar/timezone/immutability pass |
| 4 | Validation/errors: `schemas.py`, `errors.py` | Phase 2 | 422/safe-envelope tests pass |
| 5 | Persistence + service: `repository.py`, `service.py` | Phase 3, Phase 4 | Create/list/complete/dashboard work; malformed rows isolated |
| 6 | API routes + CORS + completion/dashboard endpoints | Phase 5 | `TestClient` integration suite passes |
| 7 | Frontend scaffold: Vite/React/TS, `api/types.ts`, `api/client.ts` | Phase 6 contract | App builds; typed calls compile |
| 8 | Frontend UI: form, list, status, dashboard, hook, accessibility | Phase 7 | Manual local flow works end to end |
| 9 | E2E harness + Playwright config and specs | Phase 6, Phase 8 | Playwright suite passes deterministically |
| 10 | Manual verification, README deployment warning, AI-usage evidence | Phase 9 | Constitution completion gate satisfied |
| 11 | `/speckit.tasks` (out of scope here) | Phase 10 plan | Task list traces to this plan |

Critical path: Phase 2 → 3/4 → 5 → 6 → 7 → 8 → 9 → 10. Backend unit tests (Phase 3/4) may be
written alongside their modules; E2E cannot start before the API contract (Phase 6) and UI
(Phase 8) exist.

---

## Requirement Traceability

| Planned area | Requirements | Acceptance criteria | Verification |
|---|---|---|---|
| Create task + backend SLA | FR-001, FR-005, FR-006, FR-009..FR-011 | AC-001..AC-004, AC-008 | pytest SLA unit + TestClient create tests + Playwright create |
| Title/description/priority validation | FR-002..FR-004, FR-023 | AC-005..AC-007, AC-022 | pytest validation + Playwright validation |
| Server-managed fields rejected | FR-005, FR-029 | AC-025, AC-026 | TestClient 422 tests |
| UTC storage / `Asia/Kolkata` default | FR-007, FR-008 | AC-008, AC-009, AC-024 | pytest timezone/immutability tests |
| Status derivation | FR-013..FR-017 | AC-011..AC-014, AC-023 | pytest status + Playwright display |
| Completion idempotency / not found | FR-018..FR-020 | AC-015, AC-018 | TestClient completion tests + Playwright |
| Dashboard counts | FR-021, FR-022 | AC-016, AC-017 | TestClient dashboard + Playwright |
| Persistence across restart | FR-012 | AC-010 | pytest restart test |
| Empty state + ordering + tie-breaker | FR-033 | AC-030 | TestClient ordering + Playwright |
| Safe errors / no leakage | FR-024, NFR-004 | AC-019, AC-026 | TestClient injected failure + log capture |
| SQLite safety + malformed rows | FR-030, NFR-003 | AC-027 | pytest malformed-row + quote-content tests |
| Text rendering / no raw HTML | FR-031, NFR-002, NFR-012 | AC-028 | Playwright literal-text test |
| Log safety | FR-032, NFR-013 | AC-029 | pytest log-capture test |
| Config / CORS / loopback | FR-025, FR-026, FR-034, NFR-009, NFR-010 | AC-020, AC-021 | pytest config/CORS + manual check |
| Test isolation / no production controls | NFR-014 | AC-021 | Harness review + production app inspection |
| Accessibility / non-color status | NFR-001 | SC-006 | Playwright keyboard/status tests + manual review |
| Unauthenticated local-only scope | FR-027, NFR-007, NFR-010 | AC-021 | README warning + manual review |

---

## Runnable Setup and Verification Commands

These commands are the intended future workflow. **They were not executed during planning, and
no dependencies were installed.** Pin versions during implementation.

### Backend (PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install fastapi "uvicorn[standard]" "pydantic>=2" tzdata pytest httpx

$env:APP_TIMEZONE   = "Asia/Kolkata"
$env:DATABASE_PATH  = ".\data\study.db"
$env:CORS_ORIGINS   = "http://localhost:5173"
$env:HOST           = "127.0.0.1"
$env:PORT           = "8000"
uvicorn app.main:app --host $env:HOST --port $env:PORT

# Backend verification
python -m pytest
```

### Frontend (PowerShell)

```powershell
cd frontend
npm create vite@latest . -- --template react-ts   # one-time scaffold during implementation
npm install
$env:VITE_API_BASE_URL = "http://127.0.0.1:8000"
npm run dev

# Browser verification (backend harness started by Playwright config)
npx playwright install chromium
npx playwright test
```

### Manual verification

1. Start backend and frontend; confirm backend listens only on `127.0.0.1`.
2. Create High/Medium/Low tasks; confirm displayed SLA dates match the calendar table.
3. Confirm `Pending`, `Overdue`, and `Completed` appear as text and are not color-only.
4. Complete a task; confirm status, list, and dashboard stay consistent and the action is
   idempotent.
5. Restart the backend; confirm tasks persist.
6. Confirm empty state is exactly `No study tasks yet.` and dashboard counts are zero.
7. Confirm the README carries the public-deployment warning and the app is described as local
   single-user only.

---

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Windows `zoneinfo` lacks IANA data | `Asia/Kolkata` load fails | Add `tzdata` dependency; verify startup on Windows |
| FastAPI default 422 body differs from spec envelope | Contract mismatch | Custom `RequestValidationError` handler + contract tests |
| Clock injection leaks into production | Violates NFR-014 | Production factory never reads a clock flag; harness is a separate module; review check |
| Playwright server ordering/flakiness | Nondeterministic E2E | `webServer` health checks, temp DB per run, explicit `workers: 1` if needed, secondary sort key |
| Malformed row detection incomplete | Crashes or count drift | Central row-parser validation; tests over bad dates/timezones; counts derive from the same valid set |
| Timezone change semantics misunderstood | Status/immutability defects | ADR-002 + explicit creation/status tests; document restart requirement |
| Create envelope ambiguity | Frontend/backend mismatch | Plan fixes `201` as the bare task object and tests it |
| Scope creep (auth, notifications, queues) | Simplicity/security violations | Explicitly out of scope; constitution check gates |

## Assumptions

- Single learner, single local backend instance; no multi-user isolation.
- Application timezone is a deployment setting, default `Asia/Kolkata`, changed only by restart.
- Timestamps stored in UTC; calendar decisions use the applicable application timezone.
- The SQLite file is local and sufficient for demonstration scale.
- Public holidays are never excluded; no holiday calendar is added.
- Feature 002 replaces the learner-entered due date only for the new implementation; Feature
  001 remains preserved historical evidence.
- `created_at` is displayed as the backend UTC value with an explicit UTC label; the frontend
  does not convert it to browser time.
- No CORS wildcard; the Vite dev origin is the default allowlist entry.

## Open Questions

None block planning. The following are intentionally deferred and must be resolved in
`/speckit.tasks` or implementation without changing the approved behavior:

1. Exact pinned dependency versions (choose current stable versions at implementation time).
2. Whether to run Vite `dev` or `preview` in the Playwright `webServer` (both are acceptable if
   deterministic; `preview` is preferred for stability).
3. Whether malformed-row quarantining writes to a separate table or only skips and logs
   (skipping with a non-sensitive warning is sufficient for the approved spec).

---

## Complexity Tracking

No constitution violations. No complexity exceptions required.

- No ORM: one table, three operations, stdlib `sqlite3` is simpler and safer to review.
- No auth/roles/notifications/queues/caches: explicitly out of scope and unnecessary for a
  local single-user demonstration.
- No Vitest/RTL: Playwright covers the frontend behavior the spec requires.

---

## Preservation and Scope Confirmation

- This plan does **not** modify `specs/002-sla-tracking/spec.md`,
  `specs/001-study-task-management/`, `docs/architecture.md`,
  `.specify/memory/constitution.md`, or any `.cursor/rules/*.mdc`.
- The Activity 3 architecture draft still mentions user-entered due dates; that delta is
  recorded in ADR-001 here and must remain a plan-level decision, not an edit to Activity 3.
- `tasks.md` was not created. No application code was written. No dependencies were installed.
- No tests were run or claimed as passing. All commands above are future intent.
- The spec's human-review gate still applies before implementation is treated as final.
