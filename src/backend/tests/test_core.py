from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from starlette.requests import Request

from app.core.ratelimit import RateLimiter
from app.core.security import (create_session_token, decode_session_token, hash_password, is_valid_email,
                               verify_password)
from app.deps import client_ip
from app.services import habits as hb
from app.services import timeutil as tu


def test_password_hash_roundtrip():
    h = hash_password("correct horse battery")
    assert h.startswith("scrypt$") and "correct" not in h
    assert verify_password("correct horse battery", h)
    assert not verify_password("wrong", h)
    assert not verify_password("x", "garbage")
    assert hash_password("a") != hash_password("a")  # random salt


def test_session_token_roundtrip_and_tamper():
    secret = "s" * 40
    tok, exp = create_session_token("usr_1", secret, 7)
    assert decode_session_token(tok, secret) == "usr_1"
    assert decode_session_token(tok, "other" * 10) is None
    assert decode_session_token(tok + "x", secret) is None
    old, _ = create_session_token("usr_1", secret, 1, now=datetime.now(timezone.utc) - timedelta(days=3))
    assert decode_session_token(old, secret) is None


def test_email_validation():
    assert is_valid_email("a@b.co")
    assert not is_valid_email("nope") and not is_valid_email("a@b") and not is_valid_email("a b@c.com")


def test_rate_limiter():
    rl = RateLimiter(3, 60)
    assert [rl.allow("ip", now=t) for t in (0, 1, 2)] == [True, True, True]
    assert rl.allow("ip", now=3) is False
    assert rl.allow("other", now=3) is True
    assert rl.allow("ip", now=61) is True  # window slid


def test_client_ip_uses_uvicorn_processed_client(monkeypatch):
    monkeypatch.setattr(
        "app.deps.get_settings",
        lambda: SimpleNamespace(trust_proxy=True),
    )
    request = Request(
        {
            "type": "http",
            "client": ("203.0.113.9", 1234),
            "headers": [(b"x-forwarded-for", b"198.51.100.1")],
        }
    )

    assert client_ip(request) == "203.0.113.9"


# ---------------- time ----------------
def test_today_key_respects_timezone_near_midnight():
    utc = datetime(2026, 12, 14, 18, 25, tzinfo=timezone.utc)  # 23:55 in Kolkata
    assert tu.today_key("Asia/Kolkata", utc) == "2026-12-14"
    later = utc + timedelta(minutes=10)  # 00:05 next day in Kolkata
    assert tu.today_key("Asia/Kolkata", later) == "2026-12-15"
    assert tu.today_key("America/Los_Angeles", later) == "2026-12-14"
    assert tu.today_key("Pacific/Kiritimati", utc) == "2026-12-15"  # UTC+14


def test_display_time_and_clock():
    now = datetime(2026, 12, 14, 9, 30, tzinfo=timezone.utc)  # 15:00 IST
    same_day = datetime(2026, 12, 14, 9, 16, tzinfo=timezone.utc)  # 14:46 IST
    yday = datetime(2026, 12, 13, 16, 5, tzinfo=timezone.utc)  # 21:35 IST on the 13th
    older = datetime(2026, 12, 7, 3, 15, tzinfo=timezone.utc)  # 08:45 IST
    assert tu.display_time(same_day, "Asia/Kolkata", now) == "Today, 2:46 PM"
    assert tu.display_time(yday, "Asia/Kolkata", now) == "Yesterday, 9:35 PM"
    assert tu.display_time(older, "Asia/Kolkata", now) == "Dec 7, 8:45 AM"
    assert tu.clock(datetime(2026, 1, 1, 0, 5, tzinfo=timezone.utc), "UTC") == "12:05 AM"
    assert tu.clock(datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc), "UTC") == "12:00 PM"


def test_naive_datetimes_are_treated_as_utc_and_bad_tz_falls_back():
    naive = datetime(2026, 12, 14, 9, 16)
    assert tu.clock(naive, "Not/AZone") == "9:16 AM"
    assert tu.valid_tz("Asia/Kolkata") and not tu.valid_tz("Mars/Base") and not tu.valid_tz("")


def test_time_ago():
    now = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)
    assert tu.time_ago(now - timedelta(seconds=10), now) == "Just now"
    assert tu.time_ago(now - timedelta(minutes=18), now) == "18m ago"
    assert tu.time_ago(now - timedelta(hours=2), now) == "2h ago"
    assert tu.time_ago(now - timedelta(hours=30), now) == "Yesterday"
    assert tu.time_ago(now - timedelta(days=9), now) == "Dec 5"


def test_parse_date_key():
    assert tu.parse_date_key("2026-12-14") == date(2026, 12, 14)
    for bad in ("2026-1-1", "tomorrow", "", "2026-13-40"):
        with pytest.raises(ValueError):
            tu.parse_date_key(bad)


# ---------------- streaks ----------------
def keys(*days):
    return {d.isoformat() for d in days}


def test_streak_counts_today_and_grace_for_today_not_done():
    today = date(2026, 12, 14)  # Monday
    done = keys(*(today - timedelta(days=i) for i in range(0, 5)))
    assert hb.current_streak(done, today) == 5
    done_without_today = keys(*(today - timedelta(days=i) for i in range(1, 5)))
    assert hb.current_streak(done_without_today, today) == 4  # still alive until the day ends
    gap = keys(today - timedelta(days=2), today - timedelta(days=3))
    assert hb.current_streak(gap, today) == 0
    assert hb.current_streak(set(), today) == 0


def test_weekday_streak_skips_weekends():
    fri, mon = date(2026, 12, 11), date(2026, 12, 14)
    done = keys(date(2026, 12, 10), fri, mon)
    assert hb.current_streak(done, mon, "Weekdays") == 3
    assert hb.current_streak(done, mon, "Daily") == 1  # weekend breaks a daily habit
    sat = date(2026, 12, 12)
    assert hb.current_streak(keys(date(2026, 12, 10), fri), sat, "Weekdays") == 2  # Saturday is not "missed"


def test_best_streak_and_week_flags():
    base = date(2026, 12, 1)
    done = keys(base, base + timedelta(1), base + timedelta(2), base + timedelta(5), base + timedelta(6))
    assert hb.best_streak(done) == 3
    assert hb.best_streak(set()) == 0
    monday = date(2026, 12, 14)
    flags = hb.week_flags(keys(monday, monday + timedelta(2)), date(2026, 12, 16))
    assert flags == [True, False, True, False, False, False, False]
