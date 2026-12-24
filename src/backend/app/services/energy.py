"""Single source of truth for the (illustrative, non-medical) energy estimate.

Inputs are plain dicts so this module has no database dependency:
    habit = {"category": "focus|vitality|mindfulness|recovery", "completed": bool}
    overrides = {"sleep": 80, ...}   # slider values the user set that day
"""
from app.services.timeutil import month_day

CONTRIBUTOR_ORDER = ("sleep", "work", "exercise", "rest")
LABELS = {"sleep": "Sleep", "work": "Work", "exercise": "Exercise", "rest": "Rest"}
WEIGHTS = {"sleep": 0.30, "work": 0.20, "exercise": 0.25, "rest": 0.25}
CATEGORIES = {"work": ("focus",), "exercise": ("vitality",), "rest": ("recovery", "mindfulness")}
FACTOR_CATEGORY = {"sleep": "Sleep", "work": "Workload", "exercise": "Activity", "rest": "Recovery"}

HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22]
HOUR_LABELS = ["6a", "8a", "10a", "12p", "2p", "4p", "6p", "8p", "10p"]
HOUR_OFFSETS = [-12, 2, 13, 8, -5, 1, 6, -2, -14]
HOUR_NOTES = [
    "Waking up", "Morning light", "Focus window", "Steady output", "Afternoon dip",
    "Reset lift", "Evening movement", "Winding down", "Screen-free prep",
]


def clamp(v: float, lo: int, hi: int) -> int:
    return int(max(lo, min(hi, round(v))))


def _ratio(habits: list[dict], cats: tuple[str, ...]) -> float | None:
    rel = [h for h in habits if h["category"] in cats]
    return None if not rel else sum(1 for h in rel if h["completed"]) / len(rel)


def contributor_scores(habits: list[dict], overrides: dict | None = None) -> dict[str, int]:
    rw, rx, rr = (_ratio(habits, CATEGORIES[k]) for k in ("work", "exercise", "rest"))
    scores = {
        "sleep": 70,
        "work": clamp(55 + 40 * rw, 0, 100) if rw is not None else 65,
        "exercise": clamp(50 + 45 * rx, 0, 100) if rx is not None else 60,
        "rest": clamp(55 + 40 * rr, 0, 100) if rr is not None else 65,
    }
    for key, val in (overrides or {}).items():
        if key in scores and isinstance(val, (int, float)):
            scores[key] = clamp(val, 0, 100)
    return scores


def overall_score(scores: dict[str, int]) -> int:
    return clamp(sum(WEIGHTS[k] * scores[k] for k in CONTRIBUTOR_ORDER), 35, 99)


def status_for(score: int) -> str:
    if score >= 85:
        return "Peak Flow"
    if score >= 72:
        return "Steady Flow"
    if score >= 58:
        return "Steady Recovery"
    return "Gentle Recovery"


SUMMARIES = {
    "Peak Flow": "Strong recovery and momentum today",
    "Steady Flow": "Balanced recovery with steady focus",
    "Steady Recovery": "Moderate energy; small resets will help",
    "Gentle Recovery": "Low-energy day; protect rest and keep goals tiny",
}


def daily_energy(habits: list[dict], overrides: dict | None = None) -> tuple[int, str]:
    score = overall_score(contributor_scores(habits, overrides))
    return score, status_for(score)


def _hourly(score: int) -> list[dict]:
    out = []
    for label, off, note in zip(HOUR_LABELS, HOUR_OFFSETS, HOUR_NOTES):
        value = clamp(score + off, 30, 99)
        out.append({"time": label, "energy": value, "baseline": max(25, value - 8), "note": note})
    return out


def _fmt_hour(h: int) -> str:
    h = max(0, min(23, h))
    return f"{h % 12 or 12}:00 {'AM' if h < 12 else 'PM'}"


def _phases(hourly: list[dict]) -> list[dict]:
    spec = [
        ("Morning", "6:00 AM – 12:00 PM", hourly[0:3], ("Peak Clarity", "Steady Start", "Slow Start")),
        ("Afternoon", "12:00 PM – 5:30 PM", hourly[3:6], ("Peak Output", "Steady Recovery", "Afternoon Dip")),
        ("Evening", "5:30 PM – 10:30 PM", hourly[6:9], ("Bright Evening", "Gentle Wind-Down", "Deep Rest Mode")),
    ]
    notes = ("Strong window — protect it.", "Reasonable window — keep it simple.", "Go gently here.")
    out = []
    for name, window, pts, labels in spec:
        score = round(sum(p["energy"] for p in pts) / len(pts))
        idx = 0 if score >= 82 else 1 if score >= 68 else 2
        out.append({"phase": name, "window": window, "score": score, "status": labels[idx], "note": notes[idx]})
    return out


def _contributor_items(scores: dict[str, int], has_override: set[str]) -> list[dict]:
    items = []
    for key in CONTRIBUTOR_ORDER:
        s = scores[key]
        delta = round((s - 70) * 0.45)
        hours = 5 + s / 100 * 3.5
        metric = {
            "sleep": f"~{hours:.1f}h estimated",
            "work": f"Focus score {s}",
            "exercise": f"Movement score {s}",
            "rest": f"Recovery score {s}",
        }[key]
        detail = "Set by you with the slider" if key in has_override else "Estimated from today's habits"
        items.append({
            "id": key, "label": LABELS[key], "metric": metric, "detail": detail, "score": s,
            "impactDelta": f"{delta:+d}%",
            "polarity": "positive" if delta > 3 else "drain" if delta < -2 else "neutral",
        })
    return items


def _factors(scores: dict[str, int]) -> list[dict]:
    out = []
    for key in CONTRIBUTOR_ORDER:
        s = scores[key]
        if s >= 75:
            out.append({"id": f"fac_{key}", "label": f"Strong {LABELS[key].lower()} contribution",
                        "detail": f"{LABELS[key]} is scoring {s}/100 today", "impact": f"+{s - 70} pts",
                        "kind": "positive", "category": FACTOR_CATEGORY[key]})
        elif s < 60:
            out.append({"id": f"fac_{key}", "label": f"{LABELS[key]} needs attention",
                        "detail": f"{LABELS[key]} is scoring {s}/100 today", "impact": f"-{70 - s} pts",
                        "kind": "negative", "category": FACTOR_CATEGORY[key]})
    return out


def observation(scores: dict[str, int], score: int, status: str) -> str:
    best = max(CONTRIBUTOR_ORDER, key=lambda k: scores[k])
    worst = min(CONTRIBUTOR_ORDER, key=lambda k: scores[k])
    return (
        f"Estimated energy is {score}/100 ({status}). {LABELS[best]} is your strongest contributor "
        f"and {LABELS[worst].lower()} has the most room to improve. "
        "This is an illustrative estimate based on your habits and check-ins, not a medical measurement."
    )


def build_snapshot(habits: list[dict], overrides: dict | None, history: list[dict]) -> dict:
    """history: [{"date": date, "score": int, "sleep": int, "rest": int}]"""
    scores = contributor_scores(habits, overrides)
    score = overall_score(scores)
    status = status_for(score)
    hourly = _hourly(score)
    peak = max(range(len(hourly)), key=lambda i: hourly[i]["energy"])
    h = HOURS[peak]
    return {
        "score": score,
        "status": status,
        "summary": SUMMARIES[status],
        "peakWindow": f"{_fmt_hour(h - 1)} – {_fmt_hour(h + 2)}",
        "aiObservation": observation(scores, score, status),
        "hourly": hourly,
        "contributors": _contributor_items(scores, set((overrides or {}).keys())),
        "phases": _phases(hourly),
        "factors": _factors(scores),
        "historicalTrend": [
            {
                "date": month_day(p["date"]),
                "score": p["score"],
                "sleepHours": round(5 + p["sleep"] / 100 * 3.5, 1),
                "recovery": p["rest"],
            }
            for p in history
        ],
    }
