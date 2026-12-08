from __future__ import annotations

import logging

import pytest
from fastapi.testclient import TestClient

from app.config import load_settings


def test_cors_allowed_and_disallowed(client) -> None:
    allowed = client.get(
        "/api/tasks", headers={"Origin": "http://localhost:5173"}
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get(
        "/api/tasks", headers={"Origin": "https://evil.example"}
    )
    assert blocked.headers.get("access-control-allow-origin") is None


def test_cors_preflight_allows_configured_dev_and_preview_origins(client) -> None:
    for origin in (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ):
        response = client.options(
            "/api/tasks",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == origin


def test_cors_preflight_rejects_unconfigured_origin(client) -> None:
    response = client.options(
        "/api/tasks",
        headers={
            "Origin": "http://localhost:5174",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 400
    assert response.headers.get("access-control-allow-origin") is None


def test_parameterized_sql_preserves_quote_content(client) -> None:
    title = "Robert'); DROP TABLE tasks;--"
    created = client.post(
        "/api/tasks", json={"title": title, "priority": "High"}
    )
    assert created.status_code == 201
    listed = client.get("/api/tasks")
    assert listed.status_code == 200
    assert listed.json()["tasks"][0]["title"] == title

    second = client.post(
        "/api/tasks", json={"title": "Still works", "priority": "Low"}
    )
    assert second.status_code == 201


def test_safe_500_does_not_expose_details(app, monkeypatch) -> None:
    def explode():
        raise RuntimeError("secret database detail")

    monkeypatch.setattr(app.state.service, "list_tasks", explode)
    with TestClient(app, raise_server_exceptions=False) as safe_client:
        response = safe_client.get("/api/tasks")
    assert response.status_code == 500
    body = response.text
    assert "secret database detail" not in body
    assert "Traceback" not in body
    assert response.json()["error"]["code"] == "internal_error"


def test_invalid_timezone_fails_startup(monkeypatch) -> None:
    monkeypatch.setenv("APP_TIMEZONE", "Not/AZone")
    with pytest.raises(RuntimeError):
        load_settings()


def test_default_host_is_loopback(monkeypatch) -> None:
    monkeypatch.delenv("HOST", raising=False)
    assert load_settings().host == "127.0.0.1"


def test_logs_do_not_contain_description(client, caplog) -> None:
    secret = "private study note 12345"
    with caplog.at_level(logging.INFO):
        response = client.post(
            "/api/tasks",
            json={
                "title": "Log safe",
                "description": secret,
                "priority": "High",
            },
        )
    assert response.status_code == 201
    assert secret not in caplog.text
