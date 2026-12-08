from __future__ import annotations

import logging
from datetime import date, datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from .db import session
from .models import TaskRecord

logger = logging.getLogger("study_planner")

VALID_PRIORITIES = {"High", "Medium", "Low"}


class MalformedRow(ValueError):
    pass


def utc_iso(value: datetime) -> str:
    return (
        value.astimezone(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )


def _parse_created_at(raw: object) -> datetime:
    if not isinstance(raw, str):
        raise MalformedRow("created_at is not text")
    parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise MalformedRow("created_at has no timezone")
    return parsed.astimezone(timezone.utc)


def _row_to_record(row: object) -> TaskRecord:
    try:
        row_id = int(row["id"])  # type: ignore[index]
        title = row["title"]  # type: ignore[index]
        description = row["description"]  # type: ignore[index]
        priority = row["priority"]  # type: ignore[index]
        if not isinstance(title, str) or not isinstance(description, str):
            raise MalformedRow("text fields are invalid")
        if priority not in VALID_PRIORITIES:
            raise MalformedRow("priority is invalid")
        created_at = _parse_created_at(row["created_at"])  # type: ignore[index]
        creation_timezone = row["creation_timezone"]  # type: ignore[index]
        if not isinstance(creation_timezone, str):
            raise MalformedRow("creation_timezone is invalid")
        try:
            ZoneInfo(creation_timezone)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise MalformedRow("creation_timezone is invalid") from exc
        creation_date = date.fromisoformat(row["creation_date"])  # type: ignore[index]
        sla_due_date = date.fromisoformat(row["sla_due_date"])  # type: ignore[index]
        completed_raw = row["completed"]  # type: ignore[index]
        if completed_raw not in (0, 1):
            raise MalformedRow("completed is invalid")
        return TaskRecord(
            id=row_id,
            title=title,
            description=description,
            priority=priority,
            created_at=created_at,
            creation_timezone=creation_timezone,
            creation_date=creation_date,
            sla_due_date=sla_due_date,
            completed=bool(completed_raw),
        )
    except MalformedRow:
        raise
    except Exception as exc:
        raise MalformedRow("row could not be parsed") from exc


def insert_task(
    path: Path,
    *,
    title: str,
    description: str,
    priority: str,
    created_at: datetime,
    creation_timezone: str,
    creation_date: date,
    sla_due_date: date,
    completed: bool = False,
) -> TaskRecord:
    with session(path) as conn:
        cursor = conn.execute(
            """
            INSERT INTO tasks
                (title, description, priority, created_at, creation_timezone,
                 creation_date, sla_due_date, completed)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                title,
                description,
                priority,
                utc_iso(created_at),
                creation_timezone,
                creation_date.isoformat(),
                sla_due_date.isoformat(),
                int(completed),
            ),
        )
        row = conn.execute(
            "SELECT * FROM tasks WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
        return _row_to_record(row)


def list_tasks(path: Path) -> list[TaskRecord]:
    with session(path) as conn:
        rows = conn.execute(
            "SELECT * FROM tasks ORDER BY created_at DESC, id DESC"
        ).fetchall()
    records: list[TaskRecord] = []
    for row in rows:
        try:
            records.append(_row_to_record(row))
        except MalformedRow:
            logger.warning("Skipping malformed persisted task row id=%s", row["id"])
    return records


def get_task(path: Path, task_id: int) -> TaskRecord | None:
    with session(path) as conn:
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    if row is None:
        return None
    try:
        return _row_to_record(row)
    except MalformedRow:
        logger.warning("Skipping malformed persisted task row id=%s", row["id"])
        return None


def complete_task(path: Path, task_id: int) -> TaskRecord | None:
    with session(path) as conn:
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if row is None:
            return None
        try:
            record = _row_to_record(row)
        except MalformedRow:
            logger.warning("Skipping malformed persisted task row id=%s", row["id"])
            return None
        if not record.completed:
            conn.execute("UPDATE tasks SET completed = 1 WHERE id = ?", (task_id,))
            row = conn.execute(
                "SELECT * FROM tasks WHERE id = ?", (task_id,)
            ).fetchone()
            record = _row_to_record(row)
        return record
