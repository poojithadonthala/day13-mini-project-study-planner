# Quickstart: Study Task Management

**Feature**: [spec.md](./spec.md)  
**Plan**: [plan.md](./plan.md)  
**Contract**: [contracts/task-management-contract.md](./contracts/task-management-contract.md)

This guide validates the feature end-to-end. It is a run/verification guide (no
implementation code).

## Prerequisites

- Node.js 20+ installed (`node --version`).
- A modern browser (Chrome, Edge, Firefox, or Safari).
- A local static-file server command available (examples below). No project dependencies
  required.

## 1. Run automated tests

From the repository root:

```powershell
node --test
```

Expected result:
- All tests pass.
- Coverage includes: title/date/priority validation, pending/overdue/completed status
  derivation, task creation, mark-completed behavior, and storage load/save safety.

## 2. Run the app locally

From the repository root, start a static server (pick one):

```powershell
npx --yes serve .
```

Or:

```powershell
python -m http.server 8000
```

Then open the shown local URL (for example `http://localhost:3000` or
`http://localhost:8000`).

## 3. Manual acceptance checks

### US1 - Create and view tasks (P1)

1. Enter title `Read biology chapter 2`, description `Pages 30-45`, a future due date,
   priority `High`, then save.
2. **Expect**: task appears in the list with the entered details and status `Pending`.
3. Try saving with an empty/space-only title.
4. **Expect**: task is not saved; message `Title is required.` is shown.
5. Try saving with an invalid priority value (via an invalid input scenario).
6. **Expect**: task is not saved; message `Priority must be Low, Medium, or High.` is shown.

### US2 - Track completion (P2)

1. Mark the pending task as completed.
2. **Expect**: status changes to `Completed` and remains visible.
3. Confirm completed tasks are visually/textually distinct from pending tasks.
4. **Expect**: no completed task is shown as pending/overdue.

### US3 - Identify pending and overdue (P3)

1. Create a task due today (not completed).
2. Create a task due before today (not completed).
3. Create a task due before today and mark it completed.
4. **Expect**: today/future incomplete = `Pending`; past incomplete = `Overdue`; completed
   past-due = `Completed` (not overdue).

### Edge cases

- Missing due date or invalid date -> not saved, clear corrective message.
- No description -> save succeeds when required fields are valid.
- No tasks -> empty state message `No study tasks yet.` is visible.
- Duplicate title/date -> both tasks remain saved and visible.
- Mark completed twice -> task stays completed with no duplicate/confusing status.
- Reload page -> previously saved valid tasks are still present.

## 4. Quality/constitution verification

- Confirm keyboard-only use works for create and mark-completed actions.
- Confirm status is distinguishable without relying on color alone.
- Confirm no secrets or sensitive data are stored/displayed.
- Confirm automated tests pass before considering the feature complete.
