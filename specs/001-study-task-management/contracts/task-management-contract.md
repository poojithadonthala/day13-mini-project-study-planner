# Contract: Study Task Management

**Date**: 2026-12-08  
**Spec**: [spec.md](./spec.md)  
**Data model**: [../data-model.md](../data-model.md)

This feature has no network API. The contract below defines the user-facing operations and
module boundaries that the UI and automated tests rely on.

## Operations

### 1. Create Study Task

**Intent**: Add a new study task (FR-001..FR-008, FR-016).

**Input**:

| Field | Type | Required | Accepted values |
|-------|------|----------|-----------------|
| `title` | string | Yes | Non-empty after trimming |
| `description` | string | No | Any text, including empty |
| `dueDate` | string | Yes | Valid `YYYY-MM-DD` calendar date |
| `priority` | string | Yes | `Low`, `Medium`, or `High` |

**Success result**:
- Task is stored with `completed=false`, system `id`, and `createdAt`.
- UI returns to a ready state and the task appears in the task list.
- Result shape (logical): `{ ok: true, task: StudyTask }`

**Validation errors** (task is NOT saved):

| Condition | Message (user-facing) |
|-----------|-----------------------|
| Title missing/empty/whitespace | `Title is required.` |
| Due date missing/invalid | `A valid due date is required.` |
| Priority not allowed | `Priority must be Low, Medium, or High.` |

**Error result shape**: `{ ok: false, errors: { title?: string, dueDate?: string, priority?: string } }`

### 2. List Study Tasks

**Intent**: Show all stored tasks (FR-009, FR-010, FR-012..FR-015).

**Input**: none.

**Result**:
- Returns all stored tasks for the current learner/browser profile.
- Each item includes: `id`, `title`, `description`, `dueDate`, `priority`, `completed`,
  and derived `status` (`Pending` | `Overdue` | `Completed`).
- Default ordering: newest created first (stable, predictable).
- Empty state: no tasks -> visible message `No study tasks yet.`

### 3. Mark Task Completed

**Intent**: Mark a pending/overdue task as completed (FR-011, FR-012, FR-015, FR-016).

**Input**:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `taskId` | string | Yes | ID of an existing task |

**Success result**:
- Task `completed` becomes `true`.
- Task remains visible with status `Completed`.
- Operation is idempotent: completing an already completed task returns success with no
  duplicate change.
- Result shape (logical): `{ ok: true, task: StudyTask }`

**Error result**:
- Unknown task ID: `{ ok: false, error: "Task not found." }` (no crash, no data loss).

## Status Display Contract

- Status label text MUST be exactly `Pending`, `Overdue`, or `Completed`.
- Completed tasks MUST never display as `Pending` or `Overdue`.
- Pending/overdue tasks MUST expose a clear "Mark completed" action.
- Completed tasks MUST NOT expose a misleading "Mark completed" action as the primary state.
- Status MUST be distinguishable by text (not color alone).

## Accessibility Contract

- Every input has a visible label.
- Validation errors are shown as text near the relevant field and are keyboard reachable.
- All actions (save, mark completed) are operable by keyboard.
- Focus remains visible; no interaction requires hover-only or color-only perception.

## Persistence Contract

- Storage key is app-owned and documented in code.
- Load:
  - Valid stored tasks are displayed.
  - Malformed storage payload does not crash the app; valid records are preserved when
    possible and a safe error message is shown.
- Save:
  - Save occurs only after successful validation.
  - Add/complete operations do not remove unrelated existing valid tasks.
