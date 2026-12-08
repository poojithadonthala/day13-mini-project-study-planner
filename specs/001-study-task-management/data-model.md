# Data Model: Study Task Management

**Date**: 2026-12-08  
**Spec**: [spec.md](./spec.md)  
**Research**: [research.md](./research.md)

## Entities

### Study Task

Represents one learner-created study activity.

| Field | Type | Required | Description | Validation / Rules |
|-------|------|----------|-------------|--------------------|
| `id` | string | Yes | Unique task identifier | System-generated; unique within stored tasks; opaque to user. |
| `title` | string | Yes | Short name of the study task | Trim surrounding spaces for validation. Reject empty or whitespace-only input. Preserve meaningful text. |
| `description` | string | No | Optional task details | May be empty/missing. If provided, store as entered (no unsafe rendering). |
| `dueDate` | string (`YYYY-MM-DD`) | Yes | Calendar day the task is due | Required. Must be a valid calendar date. Used for local-day status comparison. |
| `priority` | enum | Yes | Learner-assigned importance | Allowed values only: `Low`, `Medium`, `High`. Any other value rejected. |
| `completed` | boolean | Yes | Completion state | Defaults to `false` on creation. Can transition `false -> true`. |
| `createdAt` | string (ISO datetime) | Yes | Creation timestamp | System-set on creation; used for stable display ordering. |

**Derived (not stored as source of truth):**

| Field | Type | Derivation |
|-------|------|------------|
| `status` | enum | `Completed` when `completed=true`; otherwise `Overdue` when `dueDate` is before today's local calendar day; otherwise `Pending`. |

## Relationships

- **Learner (1) -> (0..n) Study Task**: a learner owns and manages many tasks.
- Tasks are independent; no subtasks, tags, projects, or sharing relationships in this
  feature.

## Validation Rules (mapped to spec)

- **VR-001 (FR-002, FR-003)**: `title` is mandatory; empty/whitespace-only titles are
  rejected with a clear corrective message.
- **VR-002 (FR-005, FR-006)**: `dueDate` is mandatory and must be a valid calendar date;
  missing/invalid values are rejected with a clear corrective message.
- **VR-003 (FR-007, FR-008)**: `priority` must be exactly one of `Low`, `Medium`, `High`;
  any other value is rejected with a clear corrective message.
- **VR-004 (FR-004)**: `description` is optional.
- **VR-005 (FR-011, FR-015)**: Only pending tasks need completion action; completing an
  already completed task results in no status change.

## State Transitions

```text
[New valid input]
      |
      v
  (Pending)  -- dueDate before today, completed=false --> (Overdue)
      |  ^                                               |
      |  | dueDate becomes today/future while pending     |
      |  +-----------------------------------------------+
      |
      +-- mark completed --> (Completed) [terminal for this feature]
```

Rules:
- New tasks start as **Pending** unless their due date is already before today, in which
  case they are **Overdue**.
- **Pending/Overdue** is time-derived from `completed` + `dueDate` + local today.
- **Completed** is explicit and takes precedence: completed tasks are never Pending/Overdue.
- Re-completing a completed task is idempotent (no duplicate state change).

## Storage Shape

```json
{
  "version": 1,
  "tasks": [
    {
      "id": "task_001",
      "title": "Read chapter 3",
      "description": "Focus on definitions",
      "dueDate": "2026-12-10",
      "priority": "High",
      "completed": false,
      "createdAt": "2026-12-08T09:00:00.000Z"
    }
  ]
}
```

Compatibility rules:
- Reading ignores unknown fields on valid task records.
- Invalid/malformed records are skipped safely; valid records remain available.
- Add/complete operations preserve existing valid stored tasks.
