"""Pure streak logic. `done` is the set of YYYY-MM-DD keys on which a habit was completed."""
from datetime import date, timedelta

from app.services.timeutil import to_key


def _is_active(d: date, frequency: str) -> bool:
    return not (frequency == "Weekdays" and d.weekday() >= 5)


def _active_on_or_before(d: date, frequency: str) -> date:
    while not _is_active(d, frequency):
        d -= timedelta(days=1)
    return d


def _prev_active(d: date, frequency: str) -> date:
    return _active_on_or_before(d - timedelta(days=1), frequency)


def current_streak(done: set[str], today: date, frequency: str = "Daily") -> int:
    """Consecutive active days ending today (or yesterday if today isn't done yet).
    '5x / week' and '3x / week' are treated like Daily in this MVP."""
    cursor = _active_on_or_before(today, frequency)
    if cursor == today and to_key(cursor) not in done:
        cursor = _prev_active(cursor, frequency)
    count = 0
    while to_key(cursor) in done:
        count += 1
        cursor = _prev_active(cursor, frequency)
    return count


def best_streak(done: set[str], frequency: str = "Daily") -> int:
    days = sorted(d for d in (date.fromisoformat(k) for k in done) if _is_active(d, frequency))
    best = run = 0
    prev: date | None = None
    for d in days:
        run = run + 1 if prev is not None and _prev_active(d, frequency) == prev else 1
        best = max(best, run)
        prev = d
    return best


def week_flags(done: set[str], today: date) -> list[bool]:
    monday = today - timedelta(days=today.weekday())
    return [to_key(monday + timedelta(days=i)) in done for i in range(7)]
