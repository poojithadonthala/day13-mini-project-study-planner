from __future__ import annotations

from datetime import date


def classify_status(*, completed: bool, sla_due_date: date, today: date) -> str:
    if completed:
        return "Completed"
    if sla_due_date >= today:
        return "Pending"
    return "Overdue"
