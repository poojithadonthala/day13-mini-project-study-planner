from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, field_validator

Priority = Literal["High", "Medium", "Low"]
Status = Literal["Pending", "Overdue", "Completed"]


class TaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    description: str | None = None
    priority: Priority

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("Title is required.")
        title = value.strip()
        if not title:
            raise ValueError("Title is required.")
        if len(title) > 120:
            raise ValueError("Title must be 120 Unicode code points or fewer.")
        return title

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: object) -> str:
        if value is None:
            return ""
        if not isinstance(value, str):
            raise ValueError("Description must be text.")
        description = value.strip()
        if len(description) > 1000:
            raise ValueError("Description must be 1000 Unicode code points or fewer.")
        return description


class TaskResponse(BaseModel):
    id: str
    title: str
    description: str
    priority: Priority
    created_at: str
    creation_timezone: str
    creation_date: str
    sla_due_date: str
    completed: bool
    status: Status


class TaskListResponse(BaseModel):
    tasks: list[TaskResponse]


class DashboardResponse(BaseModel):
    total: int
    pending: int
    completed: int
    overdue: int


class ErrorBody(BaseModel):
    code: str
    message: str
    fields: dict[str, str] | None = None


class ErrorResponse(BaseModel):
    error: ErrorBody
