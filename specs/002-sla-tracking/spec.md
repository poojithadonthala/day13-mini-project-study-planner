# Feature Specification: Study Planner SLA Tracking

**Feature Branch**: `002-sla-tracking`  
**Created**: 2026-12-08  
**Status**: Draft  
**Input**: User description: "Create a graded SLA-tracking feature for the existing Study Planner. Tasks have title, optional description, and priority. The backend calculates an SLA due date from the creation date using working-day rules: High = 1 working day, Medium = 3 working days, Low = 5 working days, excluding Saturdays and Sundays but not public holidays. Tasks persist across restarts, show priority, creation date, SLA due date, and Pending/Overdue/Completed status, and expose dashboard counts. Use React + TypeScript, FastAPI + Python, REST/JSON, Pydantic, SQLite, pytest, and Playwright. Specification only; do not create plans, tasks, or code."

## Problem Statement

Learners need deadlines that reflect task priority and working days without manually calculating dates. The original Study Planner required the learner to choose a due date and stored tasks in the browser. This feature replaces that due-date behavior for the new graded implementation with a backend-calculated SLA due date, durable server-side persistence, clear status reporting, and dashboard totals.

The backend is the sole authority for `status`, `creation_date`, and `sla_due_date`. The frontend displays those backend-provided values and never recalculates them from the browser's local clock or timezone.

The original `001-study-task-management` specification and its vanilla HTML/CSS/JavaScript plan remain preserved as historical activity evidence. This feature is a new specification for the React + TypeScript / FastAPI + Python direction described in `docs/architecture.md`. No React, FastAPI, SQLite, or Playwright functionality currently exists in the repository.

## Relationship to the Existing Specification

- This feature reuses the Study Planner concepts of title, optional description, priority, completion, and task status.
- For this feature, the learner does **not** provide a due date. The backend derives the SLA due date from the task creation date and priority, using the application timezone configured at creation time (`Asia/Kolkata` by default).
- The original browser-`localStorage` implementation plan is not the implementation target for this feature.
- Authentication, accounts, sharing, notifications, roles, editing, and deleting tasks remain out of scope for this feature. Authentication is required before any future public multi-user deployment and is not designed here.
- **Planning note:** The Feature 002 `plan.md` must record an architecture decision stating that SLA due dates are backend-calculated rather than user-entered. That decision explains the deliberate delta from the Activity 3 architecture material. The Activity 3 documents and Cursor rules must not be rewritten to match this feature.

## SLA Date and Time Policy

### Canonical time assumptions

- **Timestamp storage:** All timestamps are stored in **UTC**.
- **Application timezone:** SLA creation dates and due-date calculation use the application timezone configured at creation time; status classification uses the currently configured application timezone. The default and required initial setting is **`Asia/Kolkata`** (IST, UTC+05:30, no daylight saving). The timezone MUST be configurable through application settings using a valid IANA timezone identifier.
- **Creation timestamp:** The backend records `created_at` as a timezone-aware UTC timestamp.
- **Creation date:** The backend computes `creation_date` by converting `created_at` from UTC to the application timezone configured at creation time, then taking the date portion (`YYYY-MM-DD`). The backend stores `creation_date` and that creation-time timezone with the task. Both are immutable for the life of the task. `creation_date` is not the UTC date when the converted local date differs.
- **SLA due date:** `sla_due_date` is a **date-only** value (`YYYY-MM-DD`) stored as an immutable value at creation. Status compares it to the current date in the currently configured application timezone. It is never a client-supplied value and is never compared as a timestamp.
- **Working day:** Monday through Friday in the configured application timezone. Saturdays and Sundays are excluded. Public holidays are **not** excluded.
- **SLA counting:** Starting from the creation date, advance one calendar day at a time and count each Monday–Friday as one working day until the priority allowance is reached. The creation date itself is not counted.
- **Weekend creation:** If a task is created on Saturday or Sunday, the first working day after the creation date counts as working day 1.
- **Overdue cutoff:** An incomplete task is Pending through the end of its SLA due date in the configured application timezone. It becomes Overdue at **00:00:00 on the next calendar day in that timezone**. With the default `Asia/Kolkata` setting, this is **18:30:00 UTC on the due date**. A completed task is always Completed and never Overdue.
- **Midnight and date boundaries:** The UTC instant MUST be converted to the applicable application timezone before extracting a creation date (the creation-time timezone) or evaluating the current date for status (the currently configured timezone). A timestamp at 23:59:59 local time belongs to the current local date; a timestamp at 00:00:00 local time belongs to the next local date. For the default `Asia/Kolkata` setting, `2026-12-09T18:29:59Z` is Wednesday 2026-12-09 23:59:59 IST, while `2026-12-09T18:30:00Z` is Thursday 2026-12-10 00:00:00 IST.
- **Timezone stability and immutability:** The application timezone is a deployment setting. Each task stores its creation-time timezone, `creation_date`, and `sla_due_date` as immutable values. Changing the application timezone MUST NOT recalculate existing tasks' `creation_date` or `sla_due_date`. Status classification uses the currently configured application timezone, so changing that setting may immediately reclassify incomplete tasks whose due date is near the current date boundary. Completed tasks remain Completed.
- **Backend authority:** The backend is the sole authority for `status`, `creation_date`, and `sla_due_date`. The frontend displays the backend-provided values and MUST NOT derive `Pending`/`Overdue` from the browser's local date or timezone.

### SLA allowances

| Priority | Working days |
|---|---:|
| High | 1 |
| Medium | 3 |
| Low | 5 |

### Calendar examples

Creation dates below are dates in the configured application timezone. With the initial `Asia/Kolkata` setting, they match the local dates shown.

| Creation date | Priority | Working days | SLA due date |
|---|---|---:|---|
| Friday 2026-12-11 | High | 1 | Monday 2026-12-14 |
| Saturday 2026-12-12 | High | 1 | Monday 2026-12-14 |
| Friday 2026-12-11 | Medium | 3 | Wednesday 2026-12-16 |
| Friday 2026-12-11 | Low | 5 | Friday 2026-12-18 |
| Sunday 2026-12-13 | High | 1 | Monday 2026-12-14 |

These examples are illustrative; the rules above define the required behavior.

### Midnight boundary examples (`Asia/Kolkata`)

| UTC instant | `Asia/Kolkata` local time | Creation date | High-priority SLA due date |
|---|---|---|---|
| `2026-12-09T18:29:59Z` | Wednesday 2026-12-09 23:59:59 | 2026-12-09 | 2026-12-10 |
| `2026-12-09T18:30:00Z` | Thursday 2026-12-10 00:00:00 | 2026-12-10 | 2026-12-11 |

For an SLA due date of `2026-12-14` in `Asia/Kolkata`, an incomplete task is Pending at `2026-12-14T18:29:59Z` (23:59:59 IST) and becomes Overdue at `2026-12-14T18:30:00Z` (00:00:00 IST on 2026-12-15).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a Task with an SLA Due Date (Priority: P1)

As a learner, I want to create a study task with a priority and have the system calculate its SLA due date so that I do not have to count working days manually.

**Why this priority**: Task creation with a correct backend-calculated due date is the foundation of SLA tracking.

**Independent Test**: Create tasks with each priority on known weekdays and weekends, then verify that the persisted tasks contain the expected date-only SLA due date.

**Acceptance Scenarios**:

1. **Given** a valid title, optional description, and High priority, **When** the learner creates a task on a Friday in the configured application timezone, **Then** the task is saved with an SLA due date of the following Monday.
2. **Given** a Medium priority, **When** the learner creates a task on a Friday in the configured application timezone, **Then** the task is saved with an SLA due date three working days later (the following Wednesday).
3. **Given** a Low priority, **When** the learner creates a task on a Friday in the configured application timezone, **Then** the task is saved with an SLA due date five working days later (the following Friday).
4. **Given** a title that is 1–120 Unicode code points after trimming surrounding whitespace, **When** the learner submits the task, **Then** the task is accepted; a title longer than 120 code points is rejected.
5. **Given** a description of at most 1,000 Unicode code points, or an omitted description, **When** the learner submits the task, **Then** the task is accepted; a description longer than 1,000 code points is rejected. The description is trimmed and an empty value is stored as an empty string.
6. **Given** an empty or whitespace-only title, **When** the learner submits the task, **Then** the task is not saved and a clear validation message is returned.
7. **Given** a priority other than High, Medium, or Low, **When** the learner submits the task, **Then** the task is not saved and a clear validation message is returned.

---

### User Story 2 - View Tasks with SLA Status (Priority: P1)

As a learner, I want to see each task's priority, creation date, SLA due date, and current status so that I can understand what needs attention.

**Why this priority**: SLA tracking is only useful if the calculated deadline and status are visible.

**Independent Test**: Seed or create tasks with due dates before today, equal to today, and after today, plus completed tasks, then verify the displayed fields and exact status labels.

**Acceptance Scenarios**:

1. **Given** persisted tasks exist, **When** the learner views the task list, **Then** each task shows its title, priority, creation date, SLA due date, and status.
2. **Given** an incomplete task whose SLA due date is today or later in the configured application timezone, **When** the task is displayed, **Then** its status is exactly `Pending`.
3. **Given** an incomplete task whose SLA due date has passed in the configured application timezone, **When** the task is displayed, **Then** its status is exactly `Overdue`.
4. **Given** a completed task whose SLA due date has passed, **When** the task is displayed, **Then** its status is exactly `Completed` and it is not shown as Overdue.
5. **Given** the browser's local timezone differs from the configured application timezone, **When** the task list is displayed, **Then** each displayed status and creation date still matches the backend-provided value.

---

### User Story 3 - Complete a Task (Priority: P2)

As a learner, I want to mark a task completed so that finished work stops counting as pending or overdue.

**Why this priority**: Completion must update both task status and dashboard totals accurately.

**Independent Test**: Complete a persisted task and verify that its status becomes Completed, its overdue status is cleared, and dashboard counts update after the change is persisted.

**Acceptance Scenarios**:

1. **Given** an incomplete task exists, **When** the learner marks it completed, **Then** the task is persisted as completed and its status becomes `Completed`.
2. **Given** a task is already completed, **When** completion is requested again, **Then** the operation succeeds without creating a duplicate task or contradictory status.
3. **Given** an unknown task identifier, **When** completion is requested, **Then** a safe not-found error is returned and no data is changed.
4. **Given** a task is completed after its SLA due date has passed, **When** dashboard counts are viewed, **Then** the task is counted as Completed and not Overdue.

---

### User Story 4 - View Dashboard Counts (Priority: P3)

As a learner, I want dashboard totals for Total, Pending, Completed, and Overdue tasks so that I can assess my workload at a glance.

**Why this priority**: Aggregated counts provide the summary view needed for SLA monitoring.

**Independent Test**: Create and complete a controlled set of tasks, then compare dashboard counts to the persisted task states and the configured-timezone date boundary.

**Acceptance Scenarios**:

1. **Given** an empty task store, **When** the dashboard is requested, **Then** Total, Pending, Completed, and Overdue are all `0`.
2. **Given** persisted tasks with mixed completion and due-date states, **When** the dashboard is requested, **Then** each count matches the definitions in this specification.
3. **Given** a task is created or completed, **When** the dashboard is requested afterward, **Then** counts reflect the persisted change without manual count maintenance.

---

### Edge Cases

- **Friday creation:** A High-priority task created on Friday is due Monday, not Saturday or Sunday.
- **Saturday creation:** A High-priority task created on Saturday is due Monday.
- **Weekend creation:** A task created on Saturday or Sunday uses the next working day as working day 1.
- **Due today:** An incomplete task is Pending through the entire SLA due date in the configured application timezone.
- **Due-date boundary:** An incomplete task becomes Overdue at 00:00:00 on the day after its SLA due date in the configured application timezone. With `Asia/Kolkata`, that is 18:30:00 UTC on the due date.
- **Timezone boundary:** A UTC timestamp is converted to `Asia/Kolkata` (or the configured timezone) before extracting the creation date or current date. A timestamp at 23:59:59 IST belongs to that date; 00:00:00 IST belongs to the next date.
- **Completed past due:** A completed task remains Completed and is never counted as Overdue.
- **Complete twice:** Repeated completion is idempotent and does not duplicate or corrupt the task.
- **Unknown task:** Completing an unknown task identifier returns a safe not-found response and changes nothing.
- **Empty title:** Empty and whitespace-only titles are rejected; valid title text is preserved after trimming.
- **Title boundary:** A title of 120 Unicode code points after trimming is accepted; 121 code points is rejected.
- **Unicode title:** An emoji or other astral Unicode character counts as one code point for title and description limits.
- **Missing description:** Description is optional and may be empty or omitted; up to 1,000 Unicode code points is accepted. The description is trimmed and an empty value is stored as an empty string.
- **Description boundary:** A description of 1,000 code points is accepted; 1,001 code points is rejected.
- **Invalid priority:** Values outside High, Medium, and Low are rejected.
- **No tasks:** The task list shows exactly `No study tasks yet.` and dashboard counts are zero.
- **Ordering:** The task list is returned and displayed newest first by `created_at`.
- **Restart:** Persisted tasks remain available after the backend restarts.
- **Timezone configuration:** The default `Asia/Kolkata` setting is used for SLA calculation and status. Changing the configured IANA timezone changes status classification for subsequent requests, while each task's stored creation-time timezone, `creation_date`, and `sla_due_date` remain immutable and are not recalculated.
- **Browser timezone:** A browser whose local timezone differs from the configured application timezone shows the backend-provided status and creation date, not a browser-derived status.
- **Malformed persisted record:** A corrupted or invalid SQLite row is skipped or quarantined safely and does not crash the application or expose internal details.
- **Duplicate content:** Tasks with identical title, description, and priority remain separate tasks with separate identifiers and creation timestamps.
- **Unauthenticated local deployment:** The feature is intended for local/single-user demonstration only and must not be exposed as a public unauthenticated service.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow a learner to create a study task with a required title, optional description, and required priority.
- **FR-002**: System MUST trim surrounding whitespace from the title and reject a title that is empty after trimming or longer than 120 Unicode code points after trimming. A title of 1–120 code points after trimming MUST be accepted.
- **FR-003**: System MUST accept priority values only from `High`, `Medium`, and `Low`; any other value MUST be rejected.
- **FR-004**: System MUST accept an optional description of at most 1,000 Unicode code points. The description is trimmed, an empty value is stored as an empty string, and a description longer than 1,000 code points MUST be rejected.
- **FR-005**: System MUST set `created_at` on the backend at task creation and MUST reject client-supplied `created_at`, `creation_date`, `creation_timezone`, `sla_due_date`, `completed`, and `status` fields with HTTP 422.
- **FR-006**: System MUST calculate `sla_due_date` on the backend from the creation date and priority, where the creation date is `created_at` converted to the application timezone configured at creation time. System MUST store the creation-time timezone, `creation_date`, and `sla_due_date` on the task as immutable values. Changing the application timezone later MUST NOT recalculate them.
- **FR-007**: System MUST use a configurable application timezone with a default of **`Asia/Kolkata`**. Creation-date determination and due-date calculation use the application timezone configured at creation time; status classification uses the currently configured application timezone. The timezone MUST be configurable through application settings using a valid IANA timezone identifier.
- **FR-008**: System MUST store all timestamps in UTC.
- **FR-009**: System MUST apply the allowances High = 1 working day, Medium = 3 working days, and Low = 5 working days.
- **FR-010**: System MUST count Monday through Friday as working days and MUST exclude Saturdays and Sundays.
- **FR-011**: System MUST NOT exclude public holidays; no holiday calendar is required.
- **FR-012**: System MUST persist tasks in durable storage so they survive application restarts.
- **FR-013**: System MUST return each task's title, description, priority, creation timestamp, creation date, SLA due date, completion state, and derived status. The frontend MUST display the backend-provided `status` and `creation_date`, MUST NOT derive `Pending`/`Overdue` from the browser's local date or timezone, and MUST label any displayed `created_at` value as UTC.
- **FR-014**: System MUST use the exact status labels `Pending`, `Overdue`, and `Completed`.
- **FR-015**: System MUST classify an incomplete task whose SLA due date is today or later in the configured application timezone as `Pending`.
- **FR-016**: System MUST classify an incomplete task whose SLA due date is before the current date in the configured application timezone as `Overdue`. An incomplete task becomes Overdue at 00:00:00 on the day after its SLA due date in that timezone.
- **FR-017**: System MUST classify any completed task as `Completed` and MUST NOT classify it as Pending or Overdue.
- **FR-018**: System MUST allow a learner to mark a persisted task completed.
- **FR-019**: Completion MUST be idempotent for an already completed task.
- **FR-020**: Completion of an unknown task identifier MUST return a safe not-found error and MUST NOT change stored data.
- **FR-021**: System MUST provide dashboard counts for Total, Pending, Completed, and Overdue tasks.
- **FR-022**: Dashboard counts MUST be derived from persisted tasks at request time and MUST NOT be manually stored or hardcoded.
- **FR-023**: System MUST validate all input on the backend using Pydantic schemas and backend rule validation as the source of truth. Frontend validation MAY be added for usability only and MUST NOT replace backend validation. Frontend character counting MUST use Unicode code points (for example, JavaScript `Array.from(value).length`) so it matches backend limits.
- **FR-024**: System MUST use HTTP 422 for all request validation failures, including invalid field values, forbidden server-managed fields, and malformed request bodies. System MUST return a consistent safe error structure without stack traces, database internals, file paths, secrets, or sensitive data.
- **FR-025**: System MUST use environment-based configuration and MUST NOT hardcode secrets. The application timezone, database path, and CORS allowlist MUST be configuration values.
- **FR-026**: System MUST restrict CORS to explicitly configured frontend origin(s).
- **FR-027**: System MUST avoid collecting personal information beyond the task content the learner explicitly enters.
- **FR-028**: System MUST return `GET /api/tasks` as `{"tasks": [...]}` and `GET /api/dashboard` as `{"total": 0, "pending": 0, "completed": 0, "overdue": 0}`. Each task object MUST contain the fields defined in the task data fields table.
- **FR-029**: System MUST reject client-supplied server-managed fields with HTTP 422 and MUST NOT silently ignore them.
- **FR-030**: System MUST handle malformed or corrupted persisted SQLite records safely: skip or quarantine the affected record without crashing the whole application or exposing internal details.
- **FR-031**: The frontend MUST render learner-supplied title and description as text, never as raw HTML.
- **FR-032**: Application logs MUST NOT contain task descriptions, other sensitive user content, secrets, or full request bodies.
- **FR-033**: System MUST return and display the task list newest first by `created_at`, and the empty state text MUST be exactly `No study tasks yet.`
- **FR-034**: The default backend bind address MUST be loopback-only, documentation MUST warn against public unauthenticated deployment, and any test-only clock or fixture controls MUST be impossible to enable in normal application configuration.
- **FR-035**: System MUST be optimized for a small local demonstration; no caching, queueing, or other performance infrastructure is required.

### Non-Functional Requirements

- **NFR-001 (Accessibility):** The React interface MUST use visible labels, keyboard-operable controls, visible focus, and text-based status communication that does not rely on color alone.
- **NFR-002 (Security):** All client input MUST be treated as untrusted and validated at the backend boundary. The frontend MUST render user-supplied title and description as text, never as raw HTML.
- **NFR-003 (Database safety):** SQLite access MUST use parameterized queries or an appropriate ORM; string-concatenated SQL is prohibited. Malformed persisted records MUST be handled without crashing the application or exposing internals.
- **NFR-004 (Safe failures):** Validation errors and expected failures MUST return clear, user-safe messages with appropriate HTTP status codes; unexpected failures MUST not expose internal details. Logs MUST NOT contain task descriptions, sensitive user content, secrets, or full request bodies.
- **NFR-005 (Durability):** Task and completion changes MUST survive backend restarts under the configured SQLite database path.
- **NFR-006 (Maintainability):** Backend validation, SLA calculation, persistence, and HTTP handling MUST have clear boundaries and must follow the existing project constitution's simplicity and testing principles.
- **NFR-007 (Privacy):** The feature MUST NOT require accounts, names, email addresses, phone numbers, or other personal information.
- **NFR-008 (Testability):** SLA boundaries, timezone date boundaries, validation, persistence, status transitions, and dashboard counts MUST be covered by deterministic automated tests.
- **NFR-009 (Configuration correctness):** The configured application timezone MUST be validated at startup; an invalid IANA timezone identifier MUST fail fast rather than silently falling back to UTC.
- **NFR-010 (Deployment safety):** The default backend bind address MUST be loopback-only. The feature MUST be restricted to local/single-user demonstration, documented as such, and MUST NOT be exposed as a public unauthenticated service.
- **NFR-011 (Unicode length):** Title and description limits MUST be measured in Unicode code points on both backend and frontend.
- **NFR-012 (Output encoding):** User-supplied content MUST be rendered as text; no raw HTML rendering of task content is permitted.
- **NFR-013 (Log safety):** Application logs MUST record only non-sensitive operational context, never task descriptions, secrets, or full request bodies.
- **NFR-014 (Test isolation):** Test-only clocks, fixtures, and test controls MUST be unavailable in normal application configuration and MUST use an isolated test database.
- **NFR-015 (Simplicity):** The application MUST remain optimized for a small local demonstration; no performance infrastructure is required.

### Key Entities

- **Study Task**: One learner-created study activity with a system identifier, title, optional description, priority, backend creation timestamp, immutable creation-time timezone, immutable creation date, immutable backend-calculated SLA due date, completion state, and derived status.
- **SLA Policy**: The rule set mapping priority to working-day allowance and defining working-day counting in the configured application timezone, excluding weekends and not excluding public holidays.
- **Dashboard Summary**: Derived totals for all persisted tasks by status category.

## Dashboard Count Definitions

Counts are calculated from persisted task records at request time using the current date in the configured application timezone. A completed task is classified only as Completed, never Pending or Overdue.

| Count | Definition |
|---|---|
| **Total** | All persisted tasks. |
| **Pending** | Tasks where `completed = false` and `sla_due_date >= current date in the configured application timezone`. |
| **Overdue** | Tasks where `completed = false` and `sla_due_date < current date in the configured application timezone`. |
| **Completed** | Tasks where `completed = true`, regardless of SLA due date. |

Invariants:

- `Total = Pending + Completed + Overdue` for the same request-time snapshot.
- The four counts are mutually exclusive and collectively exhaustive over all persisted tasks; every task contributes to exactly one of Pending, Overdue, or Completed.
- A task due today counts as Pending, not Overdue.
- A completed past-due task counts as Completed, not Overdue.
- An empty task store returns all counts as `0`.
- Counts are derived from the persisted database, not from frontend state or a separately maintained counter.
- The date boundary for all counts is the configured application timezone, not UTC midnight.

## Data and API Expectations

### Task data fields

| Field | Type | Required | Source | Notes |
|---|---|---|---|---|
| `id` | string | Yes | Backend | System-generated, opaque, unique. |
| `title` | string | Yes | Learner input | Trimmed; 1–120 Unicode code points after trimming. |
| `description` | string | No | Learner input | Optional; trimmed; empty or omitted values stored as `""`; maximum 1,000 Unicode code points. |
| `priority` | enum | Yes | Learner input | `High`, `Medium`, or `Low` only. |
| `created_at` | string (ISO 8601 UTC timestamp) | Yes | Backend | Set at creation; not client-supplied; stored in UTC. If displayed, label it as UTC. |
| `creation_timezone` | string (IANA timezone) | Yes | Backend | The application timezone in effect at creation; immutable. |
| `creation_date` | string (date-only `YYYY-MM-DD`) | Yes | Backend | `created_at` converted to `creation_timezone`, date portion; immutable. |
| `sla_due_date` | string (date-only `YYYY-MM-DD`) | Yes | Backend | Calculated at creation from `creation_date` and priority; immutable. |
| `completed` | boolean | Yes | Backend state | Defaults to `false`; transitions to `true`; client-supplied values rejected on create. |
| `status` | enum | Yes (derived) | Backend response | `Pending`, `Overdue`, or `Completed`; computed by the backend using the currently configured application timezone. The frontend displays this value and does not recompute it. |

### Planned REST API expectations

| Method and path | Purpose | Success | Expected errors |
|---|---|---|---|
| `POST /api/tasks` | Create a task and calculate its SLA due date. | `201` with the created task object. | `422` for invalid title, description, priority, malformed body, or any client-supplied server-managed field. `500` only for unexpected failures. |
| `GET /api/tasks` | List persisted tasks with derived status, newest first by `created_at`. | `200` with `{"tasks": [...]}`. | `500` only for unexpected failures, with a safe message. |
| `POST /api/tasks/{task_id}/complete` | Mark a task completed. | `200` with the updated task object; idempotent for completed tasks. | `404` for an unknown task; `422` for a malformed task identifier; `500` only for unexpected failures. |
| `GET /api/dashboard` | Return Total, Pending, Completed, and Overdue counts. | `200` with `{"total": 0, "pending": 0, "completed": 0, "overdue": 0}`. | `500` only for unexpected failures, with a safe message. |

API expectations:

- Requests and responses use JSON.
- The create request accepts only `title`, `description`, and `priority`. Clients MUST NOT supply `created_at`, `creation_date`, `creation_timezone`, `sla_due_date`, `completed`, or `status`; those fields are server-managed and MUST be rejected with HTTP 422 rather than silently ignored.
- A task response object contains `id`, `title`, `description`, `priority`, `created_at`, `creation_timezone`, `creation_date`, `sla_due_date`, `completed`, and `status`.
- Validation errors identify the invalid field or rule without exposing internals.
- Timestamps use ISO 8601 UTC; date-only values use `YYYY-MM-DD`. `creation_date` is derived using the task's `creation_timezone`, and status compares `sla_due_date` to the current date in the currently configured application timezone to avoid timestamp-versus-date ambiguity.
- HTTP status codes must distinguish validation failures (`422`), missing resources (`404`), and unexpected server failures (`500`).
- Error responses use a consistent safe structure: `{"error": {"code": "<stable_code>", "message": "<safe user-facing message>", "fields": {"<field>": "<safe rule message>"}}}`. `fields` MAY be omitted when not applicable. Error responses MUST NOT contain stack traces, SQL, file paths, secrets, or internal implementation details.

### Response shapes

`GET /api/tasks` returns exactly:

```json
{"tasks": []}
```

Each entry in `tasks` uses the task response object fields above. The list is ordered newest first by `created_at`.

`GET /api/dashboard` returns exactly:

```json
{"total": 0, "pending": 0, "completed": 0, "overdue": 0}
```

## Security and Governance Requirements

- **Backend authority:** Pydantic schemas and backend service rules are the source of truth for validation; frontend validation is optional usability feedback only.
- **Authentication is out of scope:** This feature has no authentication, login, accounts, roles, or authorization. It MUST NOT be treated as a secure multi-user system.
- **Deployment restriction:** The initial application is restricted to **local/single-user demonstration**. It MUST NOT be exposed as a public, unauthenticated service.
- **Loopback binding:** The default backend bind address MUST be loopback-only (for example, `127.0.0.1`). Binding to a public interface requires an explicit, documented configuration change.
- **Deployment warning:** Project documentation MUST warn that the application is unauthenticated and must not be deployed publicly.
- **Future public use:** Authentication and authorization MUST be implemented and reviewed before any future public or multi-user deployment. This specification does not design that authentication; it records it as a prerequisite.
- **Test-only controls:** Any test-only clock, time-freezing, fixture, or seed control MUST be unavailable in normal application configuration and MUST use an isolated test database. Production APIs MUST NOT accept client-supplied creation dates.
- **Safe database access:** Use parameterized queries or an ORM. Do not construct SQL from user input. Malformed persisted records MUST be handled without crashing the application or exposing internals.
- **Output encoding:** The frontend MUST render user-supplied title and description as text, never as raw HTML.
- **Log safety:** Logs MUST NOT contain task descriptions, sensitive user content, secrets, or full request bodies.
- **Configuration:** Database path, CORS allowlist, application timezone, bind address, and any deployment settings come from environment-based configuration. No secrets are committed to the repository.
- **CORS:** Allow only the explicitly configured frontend origin(s); do not use unrestricted wildcard origins.
- **Error safety:** Use HTTP 422 for validation failures. Return user-safe messages and appropriate status codes. Do not expose stack traces, SQL, file paths, credentials, or internal identifiers beyond the task identifier.
- **Data minimization:** Collect only the title, optional description, and priority needed for the feature. Do not add accounts, profiles, tracking, or personal data collection.
- **Human review:** AI-generated changes must be reviewed and verified by a human before acceptance.
- **AI usage documentation:** Document where AI assistance was used and what verification was performed.
- **Known limitations:** Keep the limitations in this specification visible in project documentation and release notes.

### Configuration verification checklist (manual review)

- [ ] Default backend bind address is loopback-only.
- [ ] Documentation contains the public-deployment warning.
- [ ] Authentication is listed as a prerequisite for public multi-user deployment.
- [ ] Test-only controls are disabled in normal application configuration.
- [ ] Validation failures return HTTP 422 with the safe error structure.
- [ ] Logs contain no task descriptions, secrets, or full request bodies.

## Testing Expectations

### Backend tests (pytest)

SLA calculation unit tests:

- SLA calculation for High, Medium, and Low.
- Friday + High = Monday; Friday + Medium = Wednesday; Friday + Low = following Friday.
- Saturday + High = Monday; Sunday + High = Monday.
- Month and year boundaries.
- Leap-day behavior where applicable.
- Timezone conversion tests: UTC timestamps around midnight in `Asia/Kolkata` (e.g., `18:29:59Z` vs `18:30:00Z`) map to the correct creation date.
- Configurable timezone: an alternate IANA timezone produces the expected creation date and SLA due date; an invalid timezone is rejected at startup.
- Immutability: changing the configured timezone does not alter an existing task's `creation_timezone`, `creation_date`, or `sla_due_date`.
- Status reclassification: changing the configured timezone can reclassify an incomplete task near a date boundary, while a completed task remains Completed.

Validation tests:

- Title validation: missing, empty, whitespace-only, 1 code point accepted, 120 code points accepted, and 121 code points rejected.
- Unicode boundary: an emoji or other astral character counts as one code point for title and description limits.
- Description validation: omitted, empty, 1,000 code points accepted, and 1,001 code points rejected; trimming and empty-to-`""` normalization.
- Priority validation: invalid and missing values.
- Rejection with HTTP 422 of client-supplied `created_at`, `creation_date`, `creation_timezone`, `sla_due_date`, `completed`, and `status`.

API integration tests (FastAPI `TestClient`):

- `POST /api/tasks` success paths for each priority and validation failures returning 422 with the safe error structure.
- `GET /api/tasks` success shape `{"tasks": [...]}`, newest-first ordering, empty state, and derived status values.
- `POST /api/tasks/{task_id}/complete` success, idempotent second call, and 404 for an unknown task.
- `GET /api/dashboard` success shape and counts for empty, mixed, and completed-past-due data, including `Total = Pending + Completed + Overdue`.
- Safe `500` behavior for an injected unexpected server failure without leaking internals.

Data and behavior tests:

- Status boundaries in the configured timezone: due today Pending; due yesterday Overdue; completed past-due Completed.
- Overdue boundary at 00:00:00 configured-timezone on the day after the due date.
- SQLite persistence across a restart using an isolated test database.
- Malformed persisted record handling: the application skips or quarantines the bad row without crashing or exposing internals.
- Safe error responses do not expose stack traces, SQL, file paths, secrets, or internal details.
- Logs do not contain task descriptions, secrets, or full request bodies.
- CORS behavior for allowed and disallowed origins.
- Parameterized-query/ORM behavior for stored task content.

### Browser end-to-end tests (Playwright)

Deterministic setup:

- Use an isolated test database and a test-only clock/time-freezing or fixture mechanism to establish Friday, Saturday, and Sunday creation dates.
- Test-only controls MUST be unavailable in normal application configuration, and production APIs MUST NOT accept client-supplied creation dates.

Scenarios:

- Create a task for each priority and verify the displayed computed SLA due date, including Friday, Saturday, and Sunday creation dates.
- Verify the creation date is displayed exactly as the backend-stored value derived from the task's `creation_timezone`, and any displayed `created_at` is labeled UTC.
- Run a scenario with the browser timezone set to a value different from `Asia/Kolkata` and verify the displayed status and creation date still match the backend-provided values.
- Verify priority, creation date, SLA due date, and status are visible.
- Verify an empty task list shows exactly `No study tasks yet.` and an empty dashboard shows zero counts.
- Verify tasks are displayed newest first.
- Create and complete a task, then verify status and dashboard counts update consistently.
- Verify a past-due incomplete task displays Overdue and a completed past-due task displays Completed.
- Verify invalid title (empty, over 120 code points) and invalid priority or description (over 1,000 code points) produce safe user-facing feedback and do not create tasks.
- Verify a title containing an emoji or other astral character at the boundary is accepted when it is within the code-point limit.
- Verify dashboard counts always satisfy Total = Pending + Completed + Overdue.
- Verify title and description containing HTML-like text render as literal text, not as markup.
- Verify core interactions are keyboard-operable and status is not conveyed by color alone.

### Verification expectations

- Backend tests must pass before frontend integration is considered complete.
- Playwright tests must pass against the running frontend and backend.
- Frontend interaction and display behavior for this feature is verified through Playwright. Vitest and React Testing Library are not required unless planning identifies an essential gap.
- A human must review the final behavior, test evidence, and AI-assisted changes.
- Passing tests must not be claimed unless they actually exist and run.

## Acceptance Criteria (Testable)

- **AC-001:** Given a task created on Friday 2026-12-11 in the configured application timezone with High priority, the persisted `sla_due_date` is 2026-12-14 (Monday).
- **AC-002:** Given a task created on Friday 2026-12-11 with Medium priority, the persisted `sla_due_date` is 2026-12-16 (Wednesday).
- **AC-003:** Given a task created on Friday 2026-12-11 with Low priority, the persisted `sla_due_date` is 2026-12-18 (the following Friday).
- **AC-004:** Given a task created on Saturday 2026-12-12 or Sunday 2026-12-13 with High priority, the persisted `sla_due_date` is Monday 2026-12-14.
- **AC-005:** Given a title that is empty, whitespace-only, or longer than 120 Unicode code points after trimming, the API returns 422 and creates no task.
- **AC-006:** Given a title of 1–120 Unicode code points after trimming, or an omitted/empty description, or a description of at most 1,000 Unicode code points, the API accepts the task.
- **AC-007:** Given a description longer than 1,000 Unicode code points or a priority outside High, Medium, or Low, the API returns 422 and creates no task.
- **AC-008:** Given UTC timestamps `2026-12-09T18:29:59Z` and `2026-12-09T18:30:00Z`, with `Asia/Kolkata` configured, the creation dates are 2026-12-09 and 2026-12-10 respectively.
- **AC-009:** Given a valid configured IANA timezone other than `Asia/Kolkata`, SLA calculation and status use that timezone; given an invalid timezone setting, application startup fails safely.
- **AC-010:** Given a successful task creation, the task survives a backend restart and is returned by the list endpoint.
- **AC-011:** Given an incomplete task whose SLA due date is today in the configured timezone, its status is Pending.
- **AC-012:** Given an incomplete task whose SLA due date is yesterday in the configured timezone, its status is Overdue.
- **AC-013:** Given an SLA due date of 2026-12-14 in `Asia/Kolkata`, an incomplete task is Pending at `2026-12-14T18:29:59Z` and Overdue at `2026-12-14T18:30:00Z`.
- **AC-014:** Given a completed task whose SLA due date is in the past, its status is Completed and it is not counted as Overdue.
- **AC-015:** Given a task is completed twice, the second request succeeds idempotently and no duplicate task or contradictory status is produced.
- **AC-016:** Given persisted tasks, the dashboard counts satisfy Total = Pending + Completed + Overdue for the same request-time snapshot.
- **AC-017:** Given an empty database, all dashboard counts are zero.
- **AC-018:** Given an unknown task identifier, completion returns a safe not-found response and does not modify data.
- **AC-019:** Given invalid input or an unexpected failure, responses do not expose stack traces, SQL, file paths, secrets, or internal implementation details.
- **AC-020:** Given a disallowed frontend origin, CORS does not authorize it; allowed origins are explicitly configured.
- **AC-021:** Given the default configuration, the backend binds to a loopback address, project documentation warns against public unauthenticated deployment, and test-only controls are disabled.
- **AC-022:** Given a boundary-length title or description containing an emoji or other astral character, the API counts it as one code point and accepts or rejects it at the correct limit.
- **AC-023:** Given a browser whose local timezone differs from the configured application timezone, the displayed status and creation date match the backend-provided values.
- **AC-024:** Given an existing task, changing the configured application timezone does not change its stored `creation_timezone`, `creation_date`, or `sla_due_date`; only status classification may change near a date boundary.
- **AC-025:** Given a create request that supplies `created_at`, `creation_date`, `creation_timezone`, `sla_due_date`, `completed`, or `status`, the API returns 422 and creates no task.
- **AC-026:** Given `GET /api/tasks` and `GET /api/dashboard`, responses match the documented shapes; validation failures use HTTP 422 and the safe error structure.
- **AC-027:** Given a malformed persisted SQLite record, the application does not crash and does not expose internal details.
- **AC-028:** Given a title or description containing HTML-like text, the frontend renders it as literal text, not as markup.
- **AC-029:** Given normal operation, logs do not contain task descriptions, secrets, or full request bodies.
- **AC-030:** Given persisted tasks, the list is ordered newest first by `created_at`, and an empty list shows exactly `No study tasks yet.`

## Success Criteria *(mandatory)*

- **SC-001:** 100% of successfully created tasks receive a backend-calculated SLA due date that matches the approved working-day policy in the configured application timezone.
- **SC-002:** 100% of attempted creations with an invalid title (empty, whitespace-only, or over 120 Unicode code points), invalid description (over 1,000 Unicode code points), or invalid priority are rejected with HTTP 422 without persisting a task.
- **SC-003:** 100% of persisted tasks remain available after a backend restart.
- **SC-004:** 100% of completed tasks are reported as Completed and never counted as Overdue.
- **SC-005:** Dashboard counts match the persisted task data and the documented configured-timezone date rules for every tested snapshot, and always satisfy Total = Pending + Completed + Overdue.
- **SC-006:** 100% of status labels displayed by the frontend are exactly Pending, Overdue, or Completed.
- **SC-007:** Automated backend and browser tests cover the SLA boundary cases, timezone date boundaries, validation failures, persistence, completion, and dashboard counts.
- **SC-008:** Security checks confirm restricted CORS, parameterized database access, environment-based configuration, safe error responses, and the documented local/single-user deployment restriction.
- **SC-009:** 100% of creation dates follow the task's creation-time application timezone and 100% of status boundary decisions follow the currently configured application timezone, with `Asia/Kolkata` as the verified default.
- **SC-010:** Displayed status and creation date match backend-provided values regardless of the browser's local timezone.
- **SC-011:** Existing tasks' `creation_date` and `sla_due_date` remain unchanged when the application timezone setting changes.

## Assumptions

- The feature is a single-learner, single-deployment study planner; multi-user isolation is not required.
- The application timezone is configurable and defaults to `Asia/Kolkata`; each task records the timezone in effect at creation, and status classification uses the currently configured timezone while timestamps are stored in UTC.
- UTC is the canonical storage timezone for timestamps, not the basis for calendar-day status decisions.
- The SLA starts from the task creation date in the application timezone configured at creation time, not from an explicit start date or user-selected date.
- The creation date itself is not counted as a working day.
- Weekend-created tasks begin counting from the next working day.
- Public holidays are not excluded.
- Due dates are date-only values, and status uses calendar-date comparisons in the configured application timezone rather than timestamp comparisons.
- The SQLite database is local to the backend deployment and is sufficient for the expected single-user scale.
- The React frontend and FastAPI backend are new implementation artifacts; this specification does not claim they already exist.
- The initial deployment is local/single-user only; authentication is a prerequisite for any future public or multi-user deployment.
- A task's creation-time timezone, `creation_date`, and `sla_due_date` are immutable once stored, and no client-supplied creation date is supported.
- The task list is ordered newest first by `created_at`, and the empty state text is exactly `No study tasks yet.`
- The application is optimized for a small local demonstration; no performance infrastructure is required.

## Out of Scope

- Authentication, accounts, login, roles, permissions, or multi-user sharing in this feature. Authentication is required before any future public multi-user deployment but is not designed here.
- Public or internet-exposed deployment of the unauthenticated application.
- Notifications, reminders, email, SMS, or push alerts.
- Public-holiday calendars or holiday exclusions.
- User-supplied due dates, SLA overrides, business-hours rules, or SLA pause/resume.
- Per-user or browser-local timezone selection; the timezone is a deployment setting, not a per-user preference.
- Editing, deleting, archiving, or uncompleting tasks.
- Recurring tasks, subtasks, tags, projects, or calendar integrations.
- Pagination, reporting exports, analytics beyond the four dashboard counts, or historical count snapshots.
- Mobile-native applications, offline mode, or real-time collaboration.
- Any AI feature inside the application itself.
- Completion timestamps, audit history, rate limiting, request-body quotas, and other optional hardening features not required by the assignment.
- Vitest or React Testing Library dependencies; frontend behavior is verified through Playwright for this feature.
- Caching, queueing, background workers, and other performance infrastructure.

## Known Limitations

- SLA calculations use the configured application timezone (`Asia/Kolkata` by default); learners whose local timezone differs will see due dates based on the configured timezone, not their own.
- Existing tasks keep their creation-time timezone, `creation_date`, and `sla_due_date`; changing the configured timezone only affects status classification and may reclassify incomplete tasks near a date boundary.
- Public holidays and organization-specific non-working days are not considered.
- Weekend creation compresses the available working days because counting starts from the next working day.
- The system is single-user and has no authentication or authorization; it must remain a local demonstration and must not be exposed publicly.
- SQLite persistence is appropriate for a single backend instance, not distributed or high-concurrency deployment.
- Dashboard counts are point-in-time values computed from the current date in the configured application timezone; historical snapshots are not retained.
- Tasks cannot be edited, deleted, or reopened in this feature.
- Title and description length limits are fixed at 120 and 1,000 Unicode code points respectively; they are not configurable in this version.
- Malformed persisted records are skipped or quarantined rather than repaired; the affected task may not appear until an operator corrects the data.
- The API paths in this specification are expectations for design review; final route naming may be adjusted during planning without changing behavior.

## AI Usage and Human Review

This specification was prepared with AI assistance. It must be reviewed by a human before implementation planning or coding begins.

Requirements for AI-assisted implementation:

- A human must review AI-generated code, tests, configuration, and documentation.
- A human must verify the SLA calendar rules against the acceptance criteria and calendar examples.
- A human must run and review backend and browser tests before accepting the feature.
- AI usage and verification evidence must be documented in the project's implementation or release notes.
- AI must not claim that React, FastAPI, SQLite, Playwright, or any application behavior exists until it has been implemented and verified.
