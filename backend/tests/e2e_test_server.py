from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import uvicorn
from fastapi import HTTPException
from pydantic import BaseModel

from app.clock import FrozenClock
from app.config import Settings
from app.db import session
from app.main import create_app

BASE_INSTANT = datetime(2026, 12, 11, 4, 15, tzinfo=timezone.utc)


class ClockRequest(BaseModel):
    now: str


def main() -> None:
    """Run the API with a frozen test clock and a throwaway database.

    This harness exists only for Playwright E2E runs. The production app never
    exposes a clock override or a reset endpoint.
    """
    db_path = Path(os.getenv("E2E_DATABASE_PATH", "./data/e2e.db")).resolve()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()

    settings = Settings(
        app_timezone=ZoneInfo("Asia/Kolkata"),
        database_path=db_path,
    )
    clock = FrozenClock(BASE_INSTANT)
    app = create_app(settings, clock)

    @app.post("/__test__/clock")
    def set_clock(payload: ClockRequest) -> dict[str, str]:
        """Test-only clock control, mounted exclusively in this harness."""
        try:
            instant = datetime.fromisoformat(payload.now.replace("Z", "+00:00"))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid instant.") from exc
        if instant.tzinfo is None:
            raise HTTPException(
                status_code=422, detail="Instant must include a timezone."
            )
        clock.set(instant)
        return {"now": clock.now_utc().isoformat().replace("+00:00", "Z")}

    @app.post("/__test__/reset")
    def reset_state() -> dict[str, str]:
        """Test-only database reset so browser scenarios start from empty."""
        with session(db_path) as conn:
            conn.execute("DELETE FROM tasks")
            conn.execute("DELETE FROM sqlite_sequence WHERE name = 'tasks'")
        clock.set(BASE_INSTANT)
        return {"status": "reset"}

    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")


if __name__ == "__main__":
    main()
