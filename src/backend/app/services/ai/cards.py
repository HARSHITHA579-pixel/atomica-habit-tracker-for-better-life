"""Deterministic pieces of Aura's reply (numbers come from code, not from the model)."""

FOLLOW_UPS = ["What should I improve tomorrow?", "Help me understand my day.", "How is my energy trending?"]


def pick_follow_up(user_text: str) -> str:
    t = user_text.lower()
    if "improve" in t or "tomorrow" in t:
        return FOLLOW_UPS[1]
    if "day" in t:
        return FOLLOW_UPS[0]
    return FOLLOW_UPS[2] if "energy" not in t else FOLLOW_UPS[0]


def wants_card(user_text: str) -> bool:
    t = user_text.lower()
    return any(k in t for k in ("my day", "understand", "energy", "summary", "how am i"))


def build_card(ctx: dict, active_streak: int) -> dict | None:
    if ctx.get("minimal"):
        return None
    metrics = []
    if ctx["energy"]:
        metrics.append({"label": "Estimated Energy", "value": f"{ctx['energy']['score']} / 100"})
    if ctx["habits"]:
        done = sum(1 for h in ctx["habits"] if h["completed"])
        metrics.append({"label": "Habits Today", "value": f"{done} / {len(ctx['habits'])}"})
    metrics.append({"label": "Active Streak", "value": f"{active_streak} days"})
    return {
        "title": "Today's Snapshot",
        "badge": "From your data",
        "summary": "Numbers below are calculated by Atomica from your habits and check-ins.",
        "metrics": metrics,
        "actionLabel": "Open Energy",
        "actionHref": "/energy",
    }
