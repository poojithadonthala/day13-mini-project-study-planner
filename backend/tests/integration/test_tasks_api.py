from __future__ import annotations

from datetime import datetime, timezone

import pytest


def _create(client, title: str, priority: str = "High"):
    return client.post(
        "/api/tasks",
        json={"title": title, "description": "notes", "priority": priority},
    )


def test_create_each_priority(client) -> None:
    expected = {
        "High": "2026-12-14",
        "Medium": "2026-12-16",
        "Low": "2026-12-18",
    }
    for priority, due_date in expected.items():
        response = _create(client, f"Task {priority}", priority)
        assert response.status_code == 201
        body = response.json()
        assert body["priority"] == priority
        assert body["sla_due_date"] == due_date
        assert body["creation_date"] == "2026-12-11"
        assert body["creation_timezone"] == "Asia/Kolkata"
        assert body["completed"] is False
        assert body["status"] == "Pending"
        assert body["created_at"].endswith("Z")


def test_list_shape_and_empty_state(client) -> None:
    response = client.get("/api/tasks")
    assert response.status_code == 200
    assert response.json() == {"tasks": []}


def test_list_newest_first_with_id_tie_breaker(client) -> None:
    ids = []
    for index in range(3):
        response = _create(client, f"Task {index}")
        assert response.status_code == 201
        ids.append(response.json()["id"])
    listed = client.get("/api/tasks").json()["tasks"]
    assert [task["id"] for task in listed] == list(reversed(ids))


def test_status_becomes_overdue_after_due_date(client, clock) -> None:
    created = _create(client, "Overdue task", "High")
    assert created.status_code == 201
    clock.set(datetime(2026, 12, 15, 4, 15, tzinfo=timezone.utc))
    listed = client.get("/api/tasks").json()["tasks"]
    assert listed[0]["status"] == "Overdue"


def test_unknown_priority_rejected(client) -> None:
    response = _create(client, "Bad", "Urgent")
    assert response.status_code == 422
    assert "priority" in response.json()["error"]["fields"]


def test_duplicate_content_creates_separate_tasks(client) -> None:
    first = _create(client, "Same", "High").json()
    second = _create(client, "Same", "High").json()
    assert first["id"] != second["id"]
    assert len(client.get("/api/tasks").json()["tasks"]) == 2
