from datetime import date

import pytest

from app.sla import add_working_days, calculate_sla_due_date


def test_allowances() -> None:
    friday = date(2026, 12, 11)
    assert calculate_sla_due_date(friday, "High") == date(2026, 12, 14)
    assert calculate_sla_due_date(friday, "Medium") == date(2026, 12, 16)
    assert calculate_sla_due_date(friday, "Low") == date(2026, 12, 18)


def test_saturday_and_sunday_creation() -> None:
    assert calculate_sla_due_date(date(2026, 12, 12), "High") == date(2026, 12, 14)
    assert calculate_sla_due_date(date(2026, 12, 13), "High") == date(2026, 12, 14)


def test_weekday_creation() -> None:
    assert calculate_sla_due_date(date(2026, 12, 9), "High") == date(2026, 12, 10)
    assert calculate_sla_due_date(date(2026, 12, 10), "High") == date(2026, 12, 11)


def test_creation_date_not_counted() -> None:
    assert add_working_days(date(2026, 12, 14), 1) == date(2026, 12, 15)


def test_month_and_year_boundary() -> None:
    assert calculate_sla_due_date(date(2026, 12, 31), "High") == date(2027, 1, 1)
    assert calculate_sla_due_date(date(2026, 12, 31), "Medium") == date(2027, 1, 5)


def test_leap_day() -> None:
    assert calculate_sla_due_date(date(2028, 2, 28), "High") == date(2028, 2, 29)


def test_invalid_priority() -> None:
    with pytest.raises(ValueError):
        calculate_sla_due_date(date(2026, 12, 11), "Urgent")
