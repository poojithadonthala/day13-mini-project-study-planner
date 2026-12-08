from __future__ import annotations

from datetime import date, timedelta

ALLOWANCE: dict[str, int] = {"High": 1, "Medium": 3, "Low": 5}


def add_working_days(start: date, working_days: int) -> date:
    """Advance from start, counting Monday-Friday only; start is not counted."""
    if working_days < 0:
        raise ValueError("working_days must be non-negative")
    current = start
    counted = 0
    while counted < working_days:
        current += timedelta(days=1)
        if current.weekday() < 5:
            counted += 1
    return current


def calculate_sla_due_date(creation_date: date, priority: str) -> date:
    try:
        allowance = ALLOWANCE[priority]
    except KeyError as exc:
        raise ValueError(f"Unsupported priority: {priority}") from exc
    return add_working_days(creation_date, allowance)
