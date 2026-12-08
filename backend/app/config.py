from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


@dataclass(frozen=True)
class Settings:
    app_timezone: ZoneInfo
    database_path: Path
    cors_origins: tuple[str, ...] = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    )
    host: str = "127.0.0.1"
    port: int = 8000

    @property
    def timezone_name(self) -> str:
        return self.app_timezone.key


def load_settings() -> Settings:
    tz_name = os.getenv("APP_TIMEZONE", "Asia/Kolkata").strip() or "Asia/Kolkata"
    try:
        tz = ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise RuntimeError(f"Invalid APP_TIMEZONE '{tz_name}'") from exc

    db_path = Path(os.getenv("DATABASE_PATH", "./data/study.db")).expanduser()

    raw_origins = os.getenv(
        "CORS_ORIGINS",
        (
            "http://localhost:5173,http://127.0.0.1:5173,"
            "http://localhost:4173,http://127.0.0.1:4173"
        ),
    )
    origins = tuple(o.strip() for o in raw_origins.split(",") if o.strip())
    if not origins:
        raise RuntimeError("CORS_ORIGINS must contain at least one origin")

    host = os.getenv("HOST", "127.0.0.1").strip() or "127.0.0.1"
    try:
        port = int(os.getenv("PORT", "8000"))
    except ValueError as exc:
        raise RuntimeError("PORT must be an integer") from exc
    if not 1 <= port <= 65535:
        raise RuntimeError("PORT must be between 1 and 65535")

    return Settings(
        app_timezone=tz,
        database_path=db_path,
        cors_origins=origins,
        host=host,
        port=port,
    )
