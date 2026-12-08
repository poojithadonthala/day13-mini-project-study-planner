from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Protocol


class Clock(Protocol):
    def now_utc(self) -> datetime:
        ...


class SystemClock:
    def now_utc(self) -> datetime:
        return datetime.now(timezone.utc).replace(microsecond=0)


class FrozenClock:
    """Test-only clock used by pytest and the E2E harness."""

    def __init__(self, instant: datetime) -> None:
        self._instant = instant.astimezone(timezone.utc).replace(microsecond=0)

    def now_utc(self) -> datetime:
        return self._instant

    def set(self, instant: datetime) -> None:
        self._instant = instant.astimezone(timezone.utc).replace(microsecond=0)

    def advance(self, **kwargs: float) -> None:
        self._instant = self._instant + timedelta(**kwargs)
