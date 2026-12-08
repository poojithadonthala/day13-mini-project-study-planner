from __future__ import annotations

from datetime import datetime, timezone


def _create(client, title: str = "Task", priority: str = "High"):
    return client.post("/api/tasks", json={"title": title, "priority": priority})


def test_complete_and_idempotent(client) -> None:
    created = _create(client).json()
    first = client.post(f"/api/tasks/{created['id']}/complete")
    assert first.status_code == 200
    assert first.json()["status"] == "Completed"
    assert first.json()["completed"] is True

    second = client.post(f"/api/tasks/{created['id']}/complete")
    assert second.status_code == 200
    assert second.json()["id"] == created["id"]
    assert len(client.get("/api/tasks").json()["tasks"]) == 1


def test_unknown_and_malformed_ids(client) -> None:
    _create(client)
    assert client.post("/api/tasks/999/complete").status_code == 404
    assert client.post("/api/tasks/abc/complete").status_code == 422
    assert client.post("/api/tasks/0/complete").status_code == 422
    assert len(client.get("/api/tasks").json()["tasks"]) == 1


def test_completed_past_due_is_not_overdue(client, clock) -> None:
    created = _create(client, "Past due", "High").json()
    clock.set(datetime(2026, 12, 15, 4, 15, tzinfo=timezone.utc))
    completed = client.post(f"/api/tasks/{created['id']}/complete")
    assert completed.status_code == 200
    assert completed.json()["status"] == "Completed"
    dashboard = client.get("/api/dashboard").json()
    assert dashboard == {
        "total": 1,
        "pending": 0,
        "completed": 1,
        "overdue": 0,
    }
