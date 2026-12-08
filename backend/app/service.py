from __future__ import annotations

from datetime import date

from .clock import Clock
from .config import Settings
from .errors import ApiError
from .repository import (
    complete_task,
    insert_task,
    list_tasks,
)
from .schemas import DashboardResponse, TaskCreate, TaskResponse
from .sla import calculate_sla_due_date
from .status import classify_status


class TaskService:
    def __init__(self, settings: Settings, clock: Clock) -> None:
        self.settings = settings
        self.clock = clock

    def _today(self) -> date:
        return self.clock.now_utc().astimezone(self.settings.app_timezone).date()

    def _to_response(self, record) -> TaskResponse:
        status = classify_status(
            completed=record.completed,
            sla_due_date=record.sla_due_date,
            today=self._today(),
        )
        return TaskResponse(
            id=str(record.id),
            title=record.title,
            description=record.description,
            priority=record.priority,
            created_at=record.created_at.isoformat().replace("+00:00", "Z"),
            creation_timezone=record.creation_timezone,
            creation_date=record.creation_date.isoformat(),
            sla_due_date=record.sla_due_date.isoformat(),
            completed=record.completed,
            status=status,
        )

    def create_task(self, payload: TaskCreate) -> TaskResponse:
        now = self.clock.now_utc()
        creation_date = now.astimezone(self.settings.app_timezone).date()
        sla_due_date = calculate_sla_due_date(creation_date, payload.priority)
        record = insert_task(
            self.settings.database_path,
            title=payload.title,
            description=payload.description or "",
            priority=payload.priority,
            created_at=now,
            creation_timezone=self.settings.timezone_name,
            creation_date=creation_date,
            sla_due_date=sla_due_date,
            completed=False,
        )
        return self._to_response(record)

    def list_tasks(self) -> list[TaskResponse]:
        return [
            self._to_response(record)
            for record in list_tasks(self.settings.database_path)
        ]

    def complete_task(self, task_id: int) -> TaskResponse:
        record = complete_task(self.settings.database_path, task_id)
        if record is None:
            raise ApiError(404, "task_not_found", "Task not found.")
        return self._to_response(record)

    def dashboard(self) -> DashboardResponse:
        counts = {"Pending": 0, "Completed": 0, "Overdue": 0}
        records = list_tasks(self.settings.database_path)
        today = self._today()
        for record in records:
            status = classify_status(
                completed=record.completed,
                sla_due_date=record.sla_due_date,
                today=today,
            )
            counts[status] += 1
        return DashboardResponse(
            total=len(records),
            pending=counts["Pending"],
            completed=counts["Completed"],
            overdue=counts["Overdue"],
        )
