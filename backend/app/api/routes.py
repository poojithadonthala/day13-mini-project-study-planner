from __future__ import annotations

import re

from fastapi import APIRouter, Request

from ..errors import ApiError
from ..schemas import (
    DashboardResponse,
    TaskCreate,
    TaskListResponse,
    TaskResponse,
)
from ..service import TaskService

router = APIRouter(prefix="/api", tags=["tasks"])
health_router = APIRouter(tags=["health"])

TASK_ID_RE = re.compile(r"^[1-9][0-9]*$")


def _service(request: Request) -> TaskService:
    return request.app.state.service


@health_router.get("/health")
def root_health() -> dict[str, str]:
    """Liveness probe for the whole service.

    Kept as an alias of /api/health so external health checks do not 404.
    """
    return {"status": "ok"}


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/tasks", response_model=TaskResponse, status_code=201)
def create_task(payload: TaskCreate, request: Request) -> TaskResponse:
    return _service(request).create_task(payload)


@router.get("/tasks", response_model=TaskListResponse)
def list_tasks(request: Request) -> TaskListResponse:
    return TaskListResponse(tasks=_service(request).list_tasks())


@router.post("/tasks/{task_id}/complete", response_model=TaskResponse)
def complete_task(task_id: str, request: Request) -> TaskResponse:
    if not TASK_ID_RE.fullmatch(task_id):
        raise ApiError(
            422,
            "invalid_task_id",
            "Task id must be a positive integer.",
            {"task_id": "Task id must be a positive integer."},
        )
    return _service(request).complete_task(int(task_id))


@router.get("/dashboard", response_model=DashboardResponse)
def dashboard(request: Request) -> DashboardResponse:
    return _service(request).dashboard()
