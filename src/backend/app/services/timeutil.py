"""Timezone-safe date helpers. The client's dateKey (YYYY-MM-DD) is the source of truth for 'today'."""
import re
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

DATE_KEY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def get_zone(name: str | None):
    if not name:
        return timezone.utc
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        return timezone.utc


def as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def parse_date_key(value: str) -> date:
    if not DATE_KEY_RE.match(value or ""):
        raise ValueError("dateKey must be YYYY-MM-DD")
    return date.fromisoformat(value)


def to_key(d: date) -> str:
    return d.isoformat()


def today_key(tz_name: str | None, now: datetime | None = None) -> str:
    now = as_utc(now or datetime.now(timezone.utc))
    return to_key(now.astimezone(get_zone(tz_name)).date())


def clock(dt: datetime, tz_name: str | None) -> str:
    local = as_utc(dt).astimezone(get_zone(tz_name))
    h12 = local.hour % 12 or 12
    return f"{h12}:{local.minute:02d} {'AM' if local.hour < 12 else 'PM'}"


def month_day(d: date) -> str:
    return f"{d.strftime('%b')} {d.day}"


def display_time(dt: datetime, tz_name: str | None, now: datetime | None = None) -> str:
    zone = get_zone(tz_name)
    local = as_utc(dt).astimezone(zone)
    today = as_utc(now or datetime.now(timezone.utc)).astimezone(zone).date()
    if local.date() == today:
        return f"Today, {clock(dt, tz_name)}"
    if local.date() == today - timedelta(days=1):
        return f"Yesterday, {clock(dt, tz_name)}"
    return f"{month_day(local.date())}, {clock(dt, tz_name)}"


def time_ago(dt: datetime, now: datetime | None = None, tz_name: str | None = None) -> str:
    now = as_utc(now or datetime.now(timezone.utc))
    secs = (now - as_utc(dt)).total_seconds()
    if secs < 60:
        return "Just now"
    if secs < 3600:
        return f"{int(secs // 60)}m ago"
    if secs < 86400:
        return f"{int(secs // 3600)}h ago"
    if secs < 172800:
        return "Yesterday"
    return month_day(as_utc(dt).astimezone(get_zone(tz_name)).date())


def last_n_dates(end: date, n: int) -> list[date]:
    return [end - timedelta(days=i) for i in range(n - 1, -1, -1)]


def weekday_abbr(d: date) -> str:
    return WEEKDAYS[d.weekday()]


def valid_tz(name: str | None) -> bool:
    if not name:
        return False
    try:
        ZoneInfo(name)
        return True
    except (ZoneInfoNotFoundError, ValueError, OSError):
        return False
