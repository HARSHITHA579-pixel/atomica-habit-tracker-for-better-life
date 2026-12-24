"""Loads everything about one user for one 'today' and builds the AtomicaState the frontend expects.
Create a fresh Workspace after any mutation so the numbers are recomputed from the database."""
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import models as m
from app.services import energy as en
from app.services import habits as hb
from app.services import serializers as sz
from app.services import stats
from app.services import timeutil as tu

STREAK_MILESTONES = (3, 7, 14, 21, 30, 50, 100)
CAT_TO_PATTERN = {"focus": "Focus", "vitality": "Movement", "recovery": "Recovery", "mindfulness": "Recovery"}


class Workspace:
    def __init__(self, db: Session, user: m.User, tz: str | None, today_key: str, now: datetime | None = None):
        self.db, self.user = db, user
        self.tz = tz or user.timezone
        self.today_key = today_key
        self.today = date.fromisoformat(today_key)
        self.now = now or datetime.now(timezone.utc)

        all_habits = list(db.scalars(select(m.Habit).where(m.Habit.user_id == user.id).order_by(m.Habit.created_at, m.Habit.id)))
        self.habit_titles = {h.id: (h.title, h.kind) for h in all_habits}
        self.habits = [h for h in all_habits if not h.archived]
        self._active_ids = {h.id for h in self.habits}
        self.logs = list(db.scalars(select(m.HabitLog).where(m.HabitLog.user_id == user.id)))

        self.done_by_habit: dict[str, set[str]] = defaultdict(set)
        self.logs_by_date: dict[str, dict[str, int]] = defaultdict(dict)
        self.today_log: dict[str, m.HabitLog] = {}
        for lg in self.logs:
            if lg.habit_id not in self._active_ids:
                continue
            self.done_by_habit[lg.habit_id].add(lg.date_key)
            self.logs_by_date[lg.date_key][lg.habit_id] = lg.completed_minutes
            if lg.date_key == today_key:
                self.today_log[lg.habit_id] = lg

        self.overrides_by_date = {
            o.date_key: o.scores for o in db.scalars(select(m.EnergyOverride).where(m.EnergyOverride.user_id == user.id))
        }
        self.created_date = tu.as_utc(user.created_at).astimezone(tu.get_zone(self.tz)).date()

    # ---- habits ----
    def habit_view(self, h: m.Habit) -> dict:
        done = self.done_by_habit.get(h.id, set())
        streak = hb.current_streak(done, self.today, h.frequency)
        lg = self.today_log.get(h.id)
        return {
            "completed": lg is not None,
            "completedMinutes": lg.completed_minutes if lg else 0,
            "streak": streak,
            "bestStreak": max(hb.best_streak(done, h.frequency), streak),
            "weeklyHistory": hb.week_flags(done, self.today),
        }

    def habit_payload(self, h: m.Habit) -> dict:
        return sz.habit_dict(h, self.habit_view(h))

    def habits_payload(self) -> list[dict]:
        return [self.habit_payload(h) for h in self.habits]

    def habit_energy_view(self) -> list[dict]:
        return [{"category": h.category, "completed": h.id in self.today_log} for h in self.habits]

    def habit_history_payload(self, limit: int = 12) -> list[dict]:
        rows = sorted((lg for lg in self.logs if lg.habit_id in self.habit_titles),
                      key=lambda lg: tu.as_utc(lg.logged_at), reverse=True)[:limit]
        return [sz.history_dict(lg, *self.habit_titles[lg.habit_id], self.tz, self.now) for lg in rows]

    def overall_streak(self) -> int:
        return hb.current_streak(stats.any_done_dates(self.logs_by_date), self.today, "Daily")

    # ---- energy ----
    def energy_history(self, days: int) -> list[dict]:
        out = []
        for d in tu.last_n_dates(self.today, days):
            if d < self.created_date and d != self.today:
                continue
            s = stats.day_stats([{"id": h.id, "category": h.category} for h in self.habits],
                                self.logs_by_date, self.overrides_by_date, d)
            out.append({"date": d, "score": s["score"], "sleep": s["scores"]["sleep"], "rest": s["scores"]["rest"]})
        return out

    def energy_snapshot(self, trend_days: int = 7) -> dict:
        return en.build_snapshot(self.habit_energy_view(), self.overrides_by_date.get(self.today_key),
                                 self.energy_history(trend_days))

    def today_energy(self) -> tuple[int, str]:
        return en.daily_energy(self.habit_energy_view(), self.overrides_by_date.get(self.today_key))

    # ---- weekly / insights ----
    def _habit_dicts(self) -> list[dict]:
        return [{"id": h.id, "category": h.category} for h in self.habits]

    def day(self, d: date) -> dict:
        return stats.day_stats(self._habit_dicts(), self.logs_by_date, self.overrides_by_date, d)

    def weekly_overview(self) -> list[dict]:
        return [stats.weekly_point(self.day(d)) for d in tu.last_n_dates(self.today, 7)]

    def weekly_today(self) -> dict:
        return stats.weekly_point(self.day(self.today))

    def insights_bundle(self) -> dict:
        calm_dates = {e.date_key for e in self._journal_rows() if e.mood == "Calm"}
        weeks = []
        for w in range(4):
            end = self.today - timedelta(days=7 * (3 - w))
            days = [self.day(d) for d in tu.last_n_dates(end, 7)]
            weeks.append({
                "week": f"Wk {w + 1}",
                "consistencyPct": round(sum(x["pct"] for x in days) / 7),
                "avgEnergy": round(sum(x["score"] for x in days) / 7),
                "calmDays": sum(1 for x in days if tu.to_key(x["date"]) in calm_dates),
            })
        has_data = any(self.logs_by_date.get(tu.to_key(d)) for d in tu.last_n_dates(self.today, 28))
        lift = weeks[3]["consistencyPct"] - weeks[0]["consistencyPct"]
        if has_data:
            reflection = (f"Over the last four weeks your habit consistency averaged "
                          f"{round(sum(w['consistencyPct'] for w in weeks) / 4)}% and your estimated energy averaged "
                          f"{round(sum(w['avgEnergy'] for w in weeks) / 4)}/100.")
            lift_label = f"{lift:+d}% 4-week change"
        else:
            reflection = "Complete a few habits and reflections, and your monthly picture will appear here."
            lift_label = "Building your baseline"
        accepted = list(self.db.scalars(select(m.Improvement).where(
            m.Improvement.user_id == self.user.id, m.Improvement.status == "accepted")
            .order_by(m.Improvement.created_at.desc()).limit(10)))
        return {
            "monthlyReflection": reflection,
            "fourWeekLiftLabel": lift_label,
            "weeklyOverview": self.weekly_overview(),
            "monthlyConsistency": weeks,
            "energyCorrelations": [],  # needs weeks of data; planned for the intelligence phase
            "improvementHistory": [{
                "id": i.id, "date": tu.month_day(tu.as_utc(i.created_at).astimezone(tu.get_zone(self.tz)).date()),
                "change": i.title, "outcome": i.expected_lift, "status": "Experimenting",
            } for i in accepted],
            "patterns": self.patterns(),
        }

    def patterns(self) -> list[dict]:
        window = tu.last_n_dates(self.today, 28)
        keys = [tu.to_key(d) for d in window]
        if sum(1 for k in keys if self.logs_by_date.get(k)) < 7 or not self.habits:
            return []
        out = []
        by_wd: dict[int, list[int]] = defaultdict(list)
        for d in window:
            by_wd[d.weekday()].append(self.day(d)["pct"])
        best_wd = max(by_wd, key=lambda w: sum(by_wd[w]) / len(by_wd[w]))
        avg = round(sum(by_wd[best_wd]) / len(by_wd[best_wd]))
        out.append({"id": "pat_best_day", "title": "Your strongest day", "correlation": f"{avg}% habits done",
                    "description": f"{tu.WEEKDAYS[best_wd]} is your most consistent day over the last 4 weeks.",
                    "impact": "positive", "category": "Focus", "cadence": "Last 28 days"})
        counts = {h.id: sum(1 for k in keys if k in self.done_by_habit.get(h.id, set())) for h in self.habits}
        top = max(self.habits, key=lambda h: counts[h.id])
        low = min(self.habits, key=lambda h: counts[h.id])
        out.append({"id": "pat_top_habit", "title": "Most consistent habit", "correlation": f"{counts[top.id]}/28 days",
                    "description": f"'{top.title}' is the habit you return to most.", "impact": "positive",
                    "category": CAT_TO_PATTERN.get(top.category, "Focus"), "cadence": "Last 28 days"})
        if low.id != top.id:
            out.append({"id": "pat_low_habit", "title": "Needs a smaller start", "correlation": f"{counts[low.id]}/28 days",
                        "description": f"'{low.title}' is easy to skip. Try its 2-minute version.", "impact": "attention",
                        "category": CAT_TO_PATTERN.get(low.category, "Focus"), "cadence": "Last 28 days"})
        return out

    # ---- journal / chat / improvements / notifications ----
    def _journal_rows(self, limit: int = 200) -> list[m.JournalEntry]:
        return list(self.db.scalars(select(m.JournalEntry).where(m.JournalEntry.user_id == self.user.id)
                                    .order_by(m.JournalEntry.created_at.desc()).limit(limit)))

    def journal_payload(self, limit: int = 30) -> list[dict]:
        return [sz.journal_dict(e, self.tz, self.now) for e in self._journal_rows(limit)]

    def chat_payload(self, limit: int = 60) -> list[dict]:
        rows = list(self.db.scalars(select(m.ChatMessage).where(m.ChatMessage.user_id == self.user.id)
                                    .order_by(m.ChatMessage.created_at.desc()).limit(limit)))
        return [sz.chat_dict(c, self.tz) for c in reversed(rows)]

    def improvements_payload(self) -> list[dict]:
        rows = self.db.scalars(select(m.Improvement).where(m.Improvement.user_id == self.user.id)
                               .order_by(m.Improvement.created_at.desc()).limit(10))
        return [sz.improvement_dict(i) for i in rows]

    def notifications_payload(self, limit: int = 20) -> dict:
        rows = list(self.db.scalars(select(m.Notification).where(m.Notification.user_id == self.user.id)
                                    .order_by(m.Notification.created_at.desc()).limit(limit)))
        return {"items": [sz.notification_dict(n, self.now, self.tz) for n in rows],
                "unreadCount": sum(1 for n in rows if not n.read)}

    def insight_payload(self) -> dict:
        total = len(self.habits)
        done = len(self.today_log)
        score, status = self.today_energy()
        if not self.logs:
            return {"id": f"ins_{self.today_key}", "headline": "Welcome — let's start with one tiny habit.",
                    "observation": "Complete one habit today and Aura will begin noticing your patterns.",
                    "confidenceLabel": "Just getting started", "relatedPrompt": "Help me understand my day."}
        days = len({k for k in self.logs_by_date if self.logs_by_date[k]})
        return {"id": f"ins_{self.today_key}",
                "headline": f"You've completed {done} of {total} habits today.",
                "observation": f"Your estimated energy is {score}/100 ({status}). "
                               f"Your current streak is {self.overall_streak()} day(s).",
                "confidenceLabel": f"Based on {days} day(s) of activity",
                "relatedPrompt": "Help me understand my day."}

    # ---- full state ----
    def user_payload(self) -> dict:
        return sz.user_dict(self.user, self.overall_streak())

    def state(self, trend_days: int = 7) -> dict:
        bundle = self.insights_bundle()
        return {
            "user": self.user_payload(),
            "memory": sz.memory_dict(self.user.memory),
            "privacy": sz.privacy_dict(self.user.privacy),
            "energy": self.energy_snapshot(trend_days),
            "habits": self.habits_payload(),
            "habitHistory": self.habit_history_payload(),
            "journalEntries": self.journal_payload(),
            "insight": self.insight_payload(),
            "improvements": self.improvements_payload(),
            "weeklyOverview": self.weekly_overview(),
            "monthlyConsistency": bundle["monthlyConsistency"],
            "energyCorrelations": [],
            "improvementHistory": bundle["improvementHistory"],
            "patterns": bundle["patterns"],
            "chatMessages": self.chat_payload(),
            "notifications": self.notifications_payload()["items"],
        }


# ---------------------------------------------------------------- seeding & maintenance
STARTER_HABITS = [
    dict(title="10m Morning Sunlight & Water", cue="After making my morning drink", identity_tag="Grounded Starter",
         kind="positive", category="vitality", time_of_day="morning", frequency="Daily", target_label="10 min", target_minutes=10),
    dict(title="5m Breath Reset", cue="Before my afternoon work block", identity_tag="Present Thinker",
         kind="positive", category="mindfulness", time_of_day="afternoon", frequency="Daily", target_label="5 min", target_minutes=5),
    dict(title="Read 10 Pages", cue="After placing my phone on the charger", identity_tag="Curious Reader",
         kind="positive", category="recovery", time_of_day="evening", frequency="Daily", target_label="15 min", target_minutes=15),
]


def greeting_text(u: m.User) -> str:
    return (f"Hi {u.first_name}, I'm {u.companion_name}. I'll help you notice your patterns and make small, "
            "steady changes. How is your day going so far?")


def seed_user(db: Session, user: m.User, today_key: str) -> None:
    for spec in STARTER_HABITS:
        db.add(m.Habit(user_id=user.id, **spec))
    db.add(m.ChatMessage(user_id=user.id, sender="companion", text=greeting_text(user),
                         suggested_follow_up="Help me understand my day."))
    db.add(m.Notification(user_id=user.id, kind="insight", title="Welcome to Atomica",
                          body="Complete your first habit to start your streak."))
    db.add(m.Improvement(user_id=user.id, date_key=today_key, title="Start with the 2-minute version of one habit",
                         why_it_matters="Tiny starts are easier to repeat, and repetition builds identity.",
                         estimated_time="2 min", cue="Right after your next meal", expected_lift="Builds consistency",
                         two_minute_version="Do just 2 minutes of your easiest habit."))


def purge_user_data(db: Session, user_id: str, keep_user: bool = True) -> None:
    for model in (m.HabitLog, m.Habit, m.JournalEntry, m.ChatMessage, m.Improvement, m.Notification, m.EnergyOverride):
        db.execute(delete(model).where(model.user_id == user_id))
    if not keep_user:
        db.execute(delete(m.User).where(m.User.id == user_id))


def maybe_streak_notification(db: Session, user_id: str, habit_title: str, streak: int) -> None:
    if streak not in STREAK_MILESTONES:
        return
    title, body = f"{streak}-day streak", f"You've completed '{habit_title}' {streak} days in a row."
    exists = db.scalar(select(m.Notification.id).where(m.Notification.user_id == user_id,
                                                        m.Notification.title == title, m.Notification.body == body))
    if not exists:
        db.add(m.Notification(user_id=user_id, kind="habit", title=title, body=body))


def reflection_for(mood: str, tags: list[str], energy: int) -> str:
    themes = f" around {', '.join(tags[:2])}" if tags else ""
    return (f"Noted: you felt {mood.lower()}{themes}. Your estimated energy was {energy}/100 when you wrote this. "
            "Small, repeatable steps like this are how patterns become visible.")


def generate_improvements(ws: Workspace) -> list[m.Improvement]:
    open_habits = [h for h in ws.habits if h.id not in ws.today_log][:2]
    items = []
    for h in open_habits:
        items.append(m.Improvement(
            user_id=ws.user.id, date_key=ws.today_key, title=f"Do the 2-minute version of '{h.title}'",
            why_it_matters=f"Small starts build the '{h.identity_tag}' identity. Tiny, repeatable steps beat big plans.",
            estimated_time="2 min", cue=h.cue, expected_lift="Builds consistency",
            two_minute_version=f"Spend just 2 minutes on: {h.title}."))
    if not items:
        items.append(m.Improvement(
            user_id=ws.user.id, date_key=ws.today_key, title="Protect tonight's wind-down",
            why_it_matters="You covered your habits today. Protecting rest keeps tomorrow's energy steady.",
            estimated_time="10 min", cue="After dinner", expected_lift="Steadier tomorrow",
            two_minute_version="Dim the lights and put your phone away for 2 minutes."))
    return items
