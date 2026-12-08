from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import create_app


def test_task_survives_backend_restart(settings, clock) -> None:
    first_app = create_app(settings, clock)
    with TestClient(first_app) as first_client:
        created = first_client.post(
            "/api/tasks",
            json={"title": "Persisted task", "priority": "Medium"},
        )
        assert created.status_code == 201
        task_id = created.json()["id"]

    second_app = create_app(settings, clock)
    with TestClient(second_app) as second_client:
        listed = second_client.get("/api/tasks")
        assert listed.status_code == 200
        tasks = listed.json()["tasks"]
        assert len(tasks) == 1
        assert tasks[0]["id"] == task_id
        assert tasks[0]["title"] == "Persisted task"
