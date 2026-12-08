from __future__ import annotations

from datetime import datetime, timezone


def _create(client, title: str, priority: str):
    response = client.post("/api/tasks", json={"title": title, "priority": priority})
    assert response.status_code == 201
    return response.json()


def test_empty_dashboard(client) -> None:
    response = client.get("/api/dashboard")
    assert response.status_code == 200
    assert response.json() == {
        "total": 0,
        "pending": 0,
        "completed": 0,
        "overdue": 0,
    }


def test_mixed_dashboard_and_invariant(client, clock) -> None:
    high = _create(client, "High", "High")
    medium = _create(client, "Medium", "Medium")
    _create(client, "Low", "Low")
    assert client.post(f"/api/tasks/{medium['id']}/complete").status_code == 200

    clock.set(datetime(2026, 12, 15, 4, 15, tzinfo=timezone.utc))
    dashboard = client.get("/api/dashboard").json()
    assert dashboard == {
        "total": 3,
        "pending": 1,
        "completed": 1,
        "overdue": 1,
    }
    assert dashboard["total"] == (
        dashboard["pending"] + dashboard["completed"] + dashboard["overdue"]
    )

    statuses = {task["id"]: task["status"] for task in client.get("/api/tasks").json()["tasks"]}
    assert statuses[high["id"]] == "Overdue"
    assert statuses[medium["id"]] == "Completed"


def test_counts_reflect_new_tasks_and_completion(client) -> None:
    assert client.get("/api/dashboard").json()["total"] == 0
    task = _create(client, "One", "High")
    assert client.get("/api/dashboard").json()["pending"] == 1
    client.post(f"/api/tasks/{task['id']}/complete")
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["pending"] == 0
    assert dashboard["completed"] == 1
