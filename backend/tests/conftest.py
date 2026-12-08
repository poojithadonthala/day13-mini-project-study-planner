from __future__ import annotations

import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.clock import FrozenClock  # noqa: E402
from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        app_timezone=ZoneInfo("Asia/Kolkata"),
        database_path=tmp_path / "tasks.db",
    )


@pytest.fixture
def clock() -> FrozenClock:
    return FrozenClock(datetime(2026, 12, 11, 4, 15, tzinfo=timezone.utc))


@pytest.fixture
def app(settings: Settings, clock: FrozenClock):
    return create_app(settings, clock)


@pytest.fixture
def client(app):
    with TestClient(app) as test_client:
        yield test_client
