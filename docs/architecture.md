# Study Planner Architecture (Future Direction)

## Status and scope

This document describes the **future** Study Planner architecture for upcoming implementation work. It is a planning/design artifact for Activity 3.

- **Current evidence (preserved):** Activity 1 and Activity 2 artifacts remain in place, including the original vanilla HTML/CSS/JavaScript implementation plan and specifications under `.specify/` and `specs/001-study-task-management/`.
- **Future implementation direction:** The Study Planner will move to a **React + TypeScript frontend** and a **FastAPI + Python backend**.
- **Important:** FastAPI or React functionality does **not** already exist in this workspace. No application functionality is implemented by this document.

## Planned architecture overview

The future Study Planner will use a client-server web architecture:

- **Frontend:** React + TypeScript (single-page application)
- **Backend:** FastAPI + Python (REST API)
- **Communication:** HTTP/JSON REST API calls from frontend to backend
- **Validation:** Pydantic schemas for backend request/response validation; TypeScript types for frontend data safety
- **Persistence:** Backend persistence layer (database/storage abstraction) for study tasks
- **Testing:** Automated tests across frontend, backend, and contract-critical flows

```text
[React + TypeScript UI]
        |
        |  REST (HTTP/JSON)
        v
[FastAPI + Python API]
        |
        |  validated models / service calls
        v
[Persistence layer / database]
```

## Frontend responsibilities (React + TypeScript)

The frontend will be responsible for user interaction and presentation:

- Render the study task form and task list/status views.
- Collect user input for creating tasks (title, description, due date, priority).
- Perform basic client-side input checks for fast feedback (while relying on backend validation as authoritative).
- Call backend REST endpoints for create/list/complete operations.
- Handle UI states: loading, empty, success, validation errors, and server errors.
- Display task status clearly as text labels (`Pending`, `Overdue`, `Completed`) with accessible, non-color-only cues.
- Maintain accessible keyboard/mouse interaction and responsive layout.
- Use typed interfaces/types for props, component state, and API payloads.

## Backend responsibilities (FastAPI + Python)

The backend will be responsible for business rules, validation, and data persistence:

- Expose REST endpoints for study task operations (e.g., create task, list tasks, mark task completed).
- Validate incoming requests using Pydantic schemas (required fields, formats, allowed values).
- Enforce task rules (e.g., non-empty title, valid due date, allowed priority, completion behavior).
- Derive or return task status consistently according to the specification rules.
- Handle errors safely with appropriate HTTP status codes and user-safe messages.
- Persist and retrieve tasks through a backend persistence layer.
- Provide a stable API contract for frontend integration.

## REST API communication

The frontend and backend will communicate through RESTful HTTP endpoints using JSON:

- **Create task:** frontend sends task input; backend validates, stores, and returns the created task.
- **List tasks:** frontend requests tasks; backend returns stored tasks with required fields/status.
- **Complete task:** frontend requests completion for a task ID; backend marks it completed idempotently and returns the updated task/result.

Planned contract practices:
- Use clear resource-oriented URLs and standard HTTP methods.
- Use consistent request/response shapes.
- Return actionable validation errors and appropriate status codes (`200`, `201`, `400`/`422`, `404`, etc.).
- Keep contracts aligned with the Study Planner spec and data model.

## Pydantic validation

Pydantic will be used at the FastAPI boundary to validate and serialize data:

- Request schemas validate incoming payloads before business logic/persistence.
- Response schemas define stable output shapes returned to the frontend.
- Field constraints enforce rules such as required title, valid date format, and allowed priority values.
- Validation errors are translated into safe, structured API responses.

Pydantic validation complements (not replaces) frontend checks: the backend remains the source of truth for validation.

## Backend persistence layer

The backend will include a persistence layer to store study tasks durably:

- API handlers will not embed storage-specific details directly.
- A repository/service layer will handle create/read/update operations for tasks.
- The persistence layer will support safe data access and predictable behavior for valid/invalid records.
- The design should preserve existing valid task data when new fields/changes are introduced in future iterations.
- Storage technology can be selected during implementation (e.g., SQLite for a simple local start), but the API and domain rules should remain stable.

## Testing approach

Testing will verify important behavior at the right layer:

- **Backend automated tests (pytest + FastAPI test client):**
  - Schema/validation tests for required fields, invalid dates/priorities, and malformed input.
  - Endpoint tests for create/list/complete flows and status codes.
  - Persistence integration tests with isolated test data.
- **Frontend automated tests (React testing tools, e.g., Vitest + React Testing Library):**
  - Component rendering tests for form, list, empty state, and status labels.
  - Interaction tests for create/complete flows and validation/error display.
  - API-integration behavior mocked or contracted as appropriate.
- **Contract/acceptance checks:**
  - Verify frontend-backend request/response alignment.
  - Run manual end-to-end checks for core user scenarios (create, view, complete, pending/overdue).

No tests are claimed as passing/existing for React/FastAPI in this workspace yet; this section defines the expected approach.

## Cursor rule activation modes

Cursor project rules can be activated in different modes. This project uses the following rule files:

| Rule file | Mode | File pattern / scope | Purpose |
|---|---|---|---|
| `.cursor/rules/project-conventions.mdc` | **Always** | Applies to all work in the project (no file-pattern restriction) | Project-wide conventions for naming, security/validation, accessibility, testing, and maintainability |
| `.cursor/rules/backend-fastapi.mdc` | **Auto Attached** | `backend/**/*.py` | FastAPI/Python backend conventions applied when working on matching backend files |
| `.cursor/rules/frontend-react.mdc` | **Auto Attached** | `frontend/**/*.tsx` | React/TypeScript frontend conventions applied when working on matching frontend files |
| `.cursor/rules/agent-requested.mdc` | **Agent Requested** | No glob; selected by agent based on description | Cross-layer architecture/API-contract guidance when a task affects React + TypeScript frontend, Python + FastAPI backend, REST contracts, Pydantic validation, persistence, or testing alignment |
| `.cursor/rules/manual.mdc` | **Manual** | No glob; included only when explicitly requested | Explicit developer-invoked review checklist for consistency, evidence preservation, and pre-submission verification |

### Mode explanations

- **Always:** The rule is included in every AI interaction for the project. Use this for project-wide standards that should always be followed (e.g., Study Planner conventions).
- **Agent Requested:** The rule is available to the agent, and the agent decides to include it when it is relevant to the task (based on the rule description). This project defines `.cursor/rules/agent-requested.mdc` for cross-layer architecture and API-contract decisions.
- **Auto Attached:** The rule is automatically included when files matching its configured glob/pattern are involved (e.g., `backend/**/*.py` or `frontend/**/*.tsx`). Use this for layer-specific guidance.
- **Manual:** The rule is only included when a user explicitly asks for it (for example by referencing the rule). This project defines `.cursor/rules/manual.mdc` for explicit developer review checks.

## Preservation note

All Activity 1 and Activity 2 evidence remains unchanged by this architecture document. The original vanilla JavaScript plan/specification is retained for traceability while the project prepares for a future React + TypeScript / FastAPI + Python implementation.
