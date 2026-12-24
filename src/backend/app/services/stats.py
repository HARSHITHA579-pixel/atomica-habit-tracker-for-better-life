"""Pure per-day statistics built from plain data (no database)."""
from datetime import date

from app.services import energy as en
from app.services.timeutil import to_key, weekday_abbr


def day_stats(habits: list[dict], logs_by_date: dict[str, dict[str, int]], overrides_by_date: dict[str, dict], d: date) -> dict:
    """habits: [{"id","category",...}]; logs_by_date: {date_key: {habit_id: minutes}}."""
    key = to_key(d)
    day_logs = logs_by_date.get(key, {})
    view = [{"category": h["category"], "completed": h["id"] in day_logs} for h in habits]
    scores = en.contributor_scores(view, overrides_by_date.get(key))
    score = en.overall_score(scores)
    done = sum(1 for h in habits if h["id"] in day_logs)
    total = len(habits)
    focus_minutes = sum(day_logs[h["id"]] for h in habits if h["category"] == "focus" and h["id"] in day_logs)
    return {
        "date": d, "score": score, "status": en.status_for(score), "scores": scores,
        "completed": done, "total": total,
        "pct": round(100 * done / total) if total else 0,
        "focusHours": round(focus_minutes / 60, 1),
    }


def weekly_point(stats: dict) -> dict:
    return {
        "day": weekday_abbr(stats["date"]),
        "energy": stats["score"],
        "habitsPct": stats["pct"],
        "completedHabits": stats["completed"],
        "totalHabits": stats["total"],
        "focusHours": stats["focusHours"],
    }


def any_done_dates(logs_by_date: dict[str, dict[str, int]]) -> set[str]:
    return {k for k, v in logs_by_date.items() if v}
