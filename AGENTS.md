# AGENTS.md

## Current state

- This is a Day 13 Spec Kit exercise. Activity 1/2 artifacts and Activity 3 docs/rules are evidence: preserve `.specify/memory/constitution.md`, `specs/001-study-task-management/`, `docs/architecture.md`, and `.cursor/rules/`. Do not delete or overwrite them unless the task explicitly asks.
- No application behavior is implemented. `index.html`, `styles.css`, and every `src/*.js` file are empty; `tests/unit/` and `tests/integration/` contain no test files. Do not describe features as working.
- There is no `backend/` or `frontend/` source tree, no auth, no REST API, no database, no runtime dependency, no lockfile, and no CI/build/lint/typecheck config. Do not invent commands or implementations.
- Windows/PowerShell workspace. Node.js 24 is installed; the quickstart requires Node 20+.

## Commands

- Run the suite with `npm test` or `node --test` (the only script in `package.json`).
- `node --test` currently reports 0 tests and passes. A green run is not evidence that feature behavior exists.
- Run one test file once tests exist: `node --test tests/unit/<name>.test.js`.
- Manual app check per `specs/001-study-task-management/quickstart.md`: `npx --yes serve .` or `python -m http.server 8000`. This is only meaningful after the UI/modules are implemented.
- No lint, format, typecheck, build, or codegen commands are defined.

## Architecture direction

- The original Activity 1/2 plan is a static vanilla HTML/CSS/JavaScript app using browser `localStorage`, with **no network API**. Its scope is a single learner managing their own tasks; no auth, accounts, sharing, edit, or delete.
- `docs/architecture.md` documents a **future** direction: React + TypeScript frontend, Python + FastAPI backend, REST/JSON, Pydantic validation, backend persistence, and frontend/backend tests. None of that exists in this workspace.
- Do not switch stacks, implement React/FastAPI, or claim they work unless the task explicitly changes the approved direction.
- `.cursor/rules/*.mdc` contain project conventions (Always, Auto Attached, Agent Requested, Manual). OpenCode loads this `AGENTS.md`; read the Cursor rules explicitly when the task touches their scope.

## Functional source of truth

- Follow `specs/001-study-task-management/spec.md` -> `plan.md` -> `tasks.md`; use `research.md`, `data-model.md`, `contracts/task-management-contract.md`, and `quickstart.md` for details.
- Put new tests under `tests/unit/` and `tests/integration/` as planned.
- Do not miss these contract rules: title required after trimming; due date required (`YYYY-MM-DD`); priority exactly `Low`, `Medium`, or `High`; description optional; status labels exactly `Pending`, `Overdue`, `Completed`; completed tasks never appear pending/overdue; mark-completed is idempotent; list is newest-first; empty state is `No study tasks yet.`
- Validation must happen at the boundary with safe, non-sensitive errors. UI must be keyboard-operable, visibly labeled, and must not rely on color alone for status.
- Do not mark work complete on code presence alone: the constitution requires automated tests plus manual verification of affected flows.
