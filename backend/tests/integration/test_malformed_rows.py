from __future__ import annotations

import sqlite3


def test_malformed_row_is_skipped_from_list_and_counts(client, settings) -> None:
    valid = client.post(
        "/api/tasks",
        json={"title": "Valid task", "priority": "High"},
    )
    assert valid.status_code == 201

    conn = sqlite3.connect(settings.database_path)
    try:
        conn.execute(
            """
            INSERT INTO tasks
                (title, description, priority, created_at, creation_timezone,
                 creation_date, sla_due_date, completed)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "Broken task",
                "",
                "High",
                "not-a-timestamp",
                "Asia/Kolkata",
                "2026-12-11",
                "2026-12-14",
                0,
            ),
        )
        conn.commit()
    finally:
        conn.close()

    listed = client.get("/api/tasks")
    assert listed.status_code == 200
    tasks = listed.json()["tasks"]
    assert len(tasks) == 1
    assert tasks[0]["title"] == "Valid task"

    dashboard = client.get("/api/dashboard").json()
    assert dashboard == {
        "total": 1,
        "pending": 1,
        "completed": 0,
        "overdue": 0,
    }
    assert dashboard["total"] == (
        dashboard["pending"] + dashboard["completed"] + dashboard["overdue"]
    )


def test_bad_timezone_row_is_skipped(client, settings) -> None:
    client.post("/api/tasks", json={"title": "Valid", "priority": "Low"})
    conn = sqlite3.connect(settings.database_path)
    try:
        conn.execute(
            """
            INSERT INTO tasks
                (title, description, priority, created_at, creation_timezone,
                 creation_date, sla_due_date, completed)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "Bad zone",
                "",
                "Low",
                "2026-12-11T04:15:00Z",
                "Not/AZone",
                "2026-12-11",
                "2026-12-18",
                0,
            ),
        )
        conn.commit()
    finally:
        conn.close()

    assert len(client.get("/api/tasks").json()["tasks"]) == 1
    assert client.get("/api/dashboard").json()["total"] == 1
