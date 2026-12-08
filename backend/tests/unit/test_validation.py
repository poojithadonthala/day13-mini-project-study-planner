from __future__ import annotations

from datetime import datetime, timezone


def _create(client, **overrides):
    payload = {"title": "Read chapter", "priority": "High"}
    payload.update(overrides)
    return client.post("/api/tasks", json=payload)


def test_title_required_and_whitespace_rejected(client) -> None:
    for title in ("", "   ", "\t\n"):
        response = _create(client, title=title)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"


def test_title_boundaries_and_unicode(client) -> None:
    assert _create(client, title="a").status_code == 201
    assert _create(client, title="a" * 120).status_code == 201
    assert _create(client, title="a" * 121).status_code == 422
    assert _create(client, title="😀" * 120).status_code == 201
    assert _create(client, title="😀" * 121).status_code == 422


def test_description_boundaries_and_normalization(client) -> None:
    response = _create(client, description=None)
    assert response.status_code == 201
    assert response.json()["description"] == ""

    assert _create(client, description="d" * 1000).status_code == 201
    assert _create(client, description="d" * 1001).status_code == 422


def test_priority_validation(client) -> None:
    assert _create(client, priority="Urgent").status_code == 422
    assert client.post("/api/tasks", json={"title": "No priority"}).status_code == 422


def test_server_managed_fields_rejected(client) -> None:
    for field, value in {
        "id": "99",
        "created_at": "2026-12-11T00:00:00Z",
        "creation_date": "2026-12-11",
        "creation_timezone": "UTC",
        "sla_due_date": "2026-12-14",
        "completed": True,
        "status": "Completed",
    }.items():
        response = _create(client, **{field: value})
        assert response.status_code == 422, field
        assert "error" in response.json()


def test_utc_midnight_creation_dates(client, clock) -> None:
    clock.set(datetime(2026, 12, 9, 18, 29, 59, tzinfo=timezone.utc))
    first = _create(client, title="Before midnight")
    assert first.status_code == 201
    assert first.json()["creation_date"] == "2026-12-09"

    clock.set(datetime(2026, 12, 9, 18, 30, 0, tzinfo=timezone.utc))
    second = _create(client, title="At midnight")
    assert second.status_code == 201
    assert second.json()["creation_date"] == "2026-12-10"
