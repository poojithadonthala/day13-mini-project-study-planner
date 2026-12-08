from datetime import date

from app.status import classify_status


def test_due_today_is_pending() -> None:
    assert (
        classify_status(
            completed=False,
            sla_due_date=date(2026, 12, 14),
            today=date(2026, 12, 14),
        )
        == "Pending"
    )


def test_due_yesterday_is_overdue() -> None:
    assert (
        classify_status(
            completed=False,
            sla_due_date=date(2026, 12, 14),
            today=date(2026, 12, 15),
        )
        == "Overdue"
    )


def test_completed_past_due_is_completed() -> None:
    assert (
        classify_status(
            completed=True,
            sla_due_date=date(2026, 12, 14),
            today=date(2026, 12, 15),
        )
        == "Completed"
    )
