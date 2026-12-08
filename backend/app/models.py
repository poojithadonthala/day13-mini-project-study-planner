from __future__ import annotations

from datetime import date, datetime


class TaskRecord:
    __slots__ = (
        "id",
        "title",
        "description",
        "priority",
        "created_at",
        "creation_timezone",
        "creation_date",
        "sla_due_date",
        "completed",
    )

    def __init__(
        self,
        *,
        id: int,
        title: str,
        description: str,
        priority: str,
        created_at: datetime,
        creation_timezone: str,
        creation_date: date,
        sla_due_date: date,
        completed: bool,
    ) -> None:
        self.id = id
        self.title = title
        self.description = description
        self.priority = priority
        self.created_at = created_at
        self.creation_timezone = creation_timezone
        self.creation_date = creation_date
        self.sla_due_date = sla_due_date
        self.completed = completed
