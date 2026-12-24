"""Turn database rows into dicts that match src/types/atomica.ts exactly (camelCase).
Duck-typed: any object with the same attributes works, which keeps these unit-testable."""
from datetime import datetime

from app.defaults import DEFAULT_MEMORY, DEFAULT_PRIVACY
from app.services import timeutil as tu


def initials(full_name: str) -> str:
    parts = [p for p in full_name.strip().split() if p]
    if not parts:
        return "A"
    return (parts[0][0] + (parts[-1][0] if len(parts) > 1 else "")).upper()


def compounding_score(streak_days: int) -> str:
    """'1% better every day' compounding, purely illustrative."""
    return f"{(1.01 ** max(streak_days, 0) - 1) * 100:+.1f}%"


def memory_dict(raw: dict | None) -> dict:
    raw = raw or {}
    out = {}
    for key, default in DEFAULT_MEMORY.items():
        val = raw.get(key, default)
        out[key] = list(val) if isinstance(default, list) else bool(val)
    return out


def privacy_dict(raw: dict | None) -> dict:
    raw = raw or {}
    return {k: bool(raw.get(k, v)) for k, v in DEFAULT_PRIVACY.items()}


def user_dict(u, streak_days: int) -> dict:
    return {
        "id": u.id,
        "firstName": u.first_name,
        "fullName": u.full_name,
        "email": u.email,
        "gender": u.gender,
        "roleOrFocus": u.role_or_focus,
        "initials": initials(u.full_name),
        "streakDays": streak_days,
        "compoundingScore": compounding_score(streak_days),
        "companionName": u.companion_name,
        "companionTone": u.companion_tone,
        "dailyReminderTime": u.daily_reminder_time,
        "eveningCheckInTime": u.evening_checkin_time,
        "quietHoursEnabled": u.quiet_hours,
        "weeklyDigestEnabled": u.weekly_digest,
        "habitNudgesEnabled": u.habit_nudges,
    }


def habit_dict(h, view: dict) -> dict:
    return {
        "id": h.id, "title": h.title, "cue": h.cue, "identityTag": h.identity_tag, "kind": h.kind,
        "category": h.category, "timeOfDay": h.time_of_day, "frequency": h.frequency,
        "targetLabel": h.target_label, "targetMinutes": h.target_minutes,
        "completedMinutes": view["completedMinutes"], "completed": view["completed"],
        "streak": view["streak"], "bestStreak": view["bestStreak"], "weeklyHistory": view["weeklyHistory"],
    }


def history_dict(log, habit_title: str, habit_kind: str, tz: str | None, now: datetime | None = None) -> dict:
    return {
        "id": log.id, "habitTitle": habit_title, "kind": habit_kind,
        "dateLabel": tu.display_time(log.logged_at, tz, now), "status": log.status, "note": log.note or "",
    }


def journal_dict(e, tz: str | None, now: datetime | None = None) -> dict:
    return {
        "id": e.id, "dateKey": e.date_key, "createdAt": tu.as_utc(e.created_at).isoformat().replace("+00:00", "Z"),
        "displayTime": tu.display_time(e.created_at, tz, now), "content": e.content, "mood": e.mood,
        "tags": list(e.tags or []), "energyAtTime": e.energy_at_time,
        "voiceCaptured": bool(e.voice_captured), "aiReflection": e.ai_reflection or "",
    }


def chat_dict(m, tz: str | None) -> dict:
    out = {"id": m.id, "sender": m.sender, "text": m.text, "timestamp": tu.clock(m.created_at, tz)}
    if m.suggested_follow_up:
        out["suggestedFollowUp"] = m.suggested_follow_up
    if m.card:
        out["structuredCard"] = m.card
    return out


def improvement_dict(i) -> dict:
    return {
        "id": i.id, "title": i.title, "whyItMatters": i.why_it_matters, "estimatedTime": i.estimated_time,
        "cue": i.cue, "expectedLift": i.expected_lift, "twoMinuteVersion": i.two_minute_version, "status": i.status,
    }


def notification_dict(n, now: datetime | None = None, tz: str | None = None) -> dict:
    return {"id": n.id, "title": n.title, "body": n.body, "timeAgo": tu.time_ago(n.created_at, now, tz),
            "unread": not n.read, "kind": n.kind}
