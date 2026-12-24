from datetime import date
from types import SimpleNamespace as NS

from app.services import energy as en
from app.services import serializers as sz
from app.services import stats
from app.services.ai import cards
from app.services.ai.context import build_context, system_prompt
from app.services.ai.providers import MockProvider, generate_reply

ENERGY_KEYS = {"score", "status", "summary", "peakWindow", "aiObservation", "hourly", "contributors", "phases",
               "factors", "historicalTrend"}


def habits(done_flags):
    cats = ["vitality", "focus", "mindfulness", "recovery"]
    return [{"category": cats[i % 4], "completed": f} for i, f in enumerate(done_flags)]


def test_energy_formula_is_monotonic_and_bounded():
    none_done = en.daily_energy(habits([False] * 4))[0]
    all_done = en.daily_energy(habits([True] * 4))[0]
    assert 35 <= none_done < all_done <= 99
    assert en.daily_energy([])[0] == 65  # no habits -> neutral baseline


def test_overrides_replace_contributors_and_are_clamped():
    s = en.contributor_scores(habits([True] * 4), {"sleep": 100, "work": 500, "bogus": 1, "rest": "x"})
    assert s["sleep"] == 100 and s["work"] == 100 and "bogus" not in s
    assert en.overall_score({"sleep": 0, "work": 0, "exercise": 0, "rest": 0}) == 35


def test_status_thresholds():
    assert [en.status_for(x) for x in (90, 75, 60, 40)] == ["Peak Flow", "Steady Flow", "Steady Recovery", "Gentle Recovery"]


def test_snapshot_matches_frontend_shape():
    hist = [{"date": date(2026, 12, 9), "score": 80, "sleep": 70, "rest": 75}]
    snap = en.build_snapshot(habits([True, True, False, False]), {"sleep": 90}, hist)
    assert set(snap) == ENERGY_KEYS
    assert [c["id"] for c in snap["contributors"]] == ["sleep", "work", "exercise", "rest"]
    assert all(set(c) == {"id", "label", "metric", "detail", "score", "impactDelta", "polarity"} for c in snap["contributors"])
    assert len(snap["hourly"]) == 9 and set(snap["hourly"][0]) == {"time", "energy", "baseline", "note"}
    assert [p["phase"] for p in snap["phases"]] == ["Morning", "Afternoon", "Evening"]
    assert "–" in snap["peakWindow"] and snap["peakWindow"].split("–")[0].strip().endswith(("AM", "PM"))
    assert snap["historicalTrend"] == [{"date": "Dec 9", "score": 80, "sleepHours": 7.4, "recovery": 75}]
    assert snap["contributors"][0]["detail"] == "Set by you with the slider"
    assert "not a medical measurement" in snap["aiObservation"]


def test_day_stats_and_weekly_point():
    hs = [{"id": "a", "category": "focus"}, {"id": "b", "category": "vitality"}]
    logs = {"2026-12-14": {"a": 90}}
    st = stats.day_stats(hs, logs, {}, date(2026, 12, 14))
    assert (st["completed"], st["total"], st["pct"], st["focusHours"]) == (1, 2, 50, 1.5)
    wp = stats.weekly_point(st)
    assert wp["day"] == "Mon" and set(wp) == {"day", "energy", "habitsPct", "completedHabits", "totalHabits", "focusHours"}
    assert stats.day_stats([], {}, {}, date(2026, 12, 14))["pct"] == 0


# ---------------- serializers ----------------
USER_KEYS = {"id", "firstName", "fullName", "email", "gender", "roleOrFocus", "initials", "streakDays", "compoundingScore",
             "companionName", "companionTone", "dailyReminderTime", "eveningCheckInTime", "quietHoursEnabled",
             "weeklyDigestEnabled", "habitNudgesEnabled"}


def fake_user():
    return NS(id="usr_1", first_name="Harshitha", full_name="Harshitha K", email="h@x.com", gender="female",
              role_or_focus="Focus", companion_name="Aura", companion_tone="gentle", daily_reminder_time="08:30",
              evening_checkin_time="21:00", quiet_hours=True, weekly_digest=True, habit_nudges=False)


def test_user_dict_matches_frontend_type():
    d = sz.user_dict(fake_user(), 14)
    assert set(d) == USER_KEYS and d["initials"] == "HK" and d["compoundingScore"] == "+14.9%"
    assert sz.initials("madonna") == "M" and sz.initials("  ") == "A"
    assert sz.compounding_score(0) == "+0.0%"


def test_memory_and_privacy_defaults_fill_missing_keys():
    mem = sz.memory_dict({"goals": ["a"]})
    assert mem["goals"] == ["a"] and mem["rememberHabits"] is True and mem["preferences"] == []
    assert set(sz.privacy_dict(None)) == {"localOnlyMode", "blurJournalPreviews", "analyticsOptIn"}


def test_chat_dict_optional_keys():
    from datetime import datetime, timezone
    base = dict(id="m1", sender="companion", text="hi", created_at=datetime(2026, 1, 1, 14, 48, tzinfo=timezone.utc))
    plain = sz.chat_dict(NS(**base, suggested_follow_up=None, card=None), "UTC")
    assert plain == {"id": "m1", "sender": "companion", "text": "hi", "timestamp": "2:48 PM"}
    rich = sz.chat_dict(NS(**base, suggested_follow_up="Next?", card={"title": "t"}), "UTC")
    assert rich["suggestedFollowUp"] == "Next?" and rich["structuredCard"] == {"title": "t"}


# ---------------- AI context & providers ----------------
def ai_inputs(memory=None, privacy=None):
    mem = {"goals": ["Sleep earlier"], "preferences": ["calm"], "rememberHabits": True,
           "rememberJournalThemes": True, "rememberEnergyRhythm": True, **(memory or {})}
    hs = [{"title": "Walk", "completed": True, "kind": "positive", "targetLabel": "10 min"},
          {"title": "Read", "completed": False, "kind": "positive", "targetLabel": "15 min"}]
    journal = [{"mood": "Calm", "tags": ["Rest", "Walk"], "content": "SECRET RAW TEXT"}]
    return dict(user={"firstName": "Maya", "companionName": "Aura", "companionTone": "gentle"}, memory=mem,
                privacy=privacy or {}, habits=hs, energy={"score": 80, "status": "Steady Flow"}, journal=journal,
                recent_chat=[])


def test_context_respects_memory_toggles_and_never_leaks_raw_journal_text():
    full = build_context(**ai_inputs())
    assert full["habits"] and full["energy"]["score"] == 80 and full["journalThemes"] == ["Rest", "Walk"]
    assert "SECRET RAW TEXT" not in system_prompt(full)
    off = build_context(**ai_inputs(memory={"rememberHabits": False, "rememberJournalThemes": False,
                                            "rememberEnergyRhythm": False}))
    assert off["habits"] == [] and off["energy"] is None and off["journalThemes"] == [] and off["goals"] == ["Sleep earlier"]


def test_local_only_mode_shares_minimum():
    ctx = build_context(**ai_inputs(privacy={"localOnlyMode": True}))
    assert ctx["minimal"] and not ctx["habits"] and not ctx["energy"] and not ctx["journalThemes"] and not ctx["preferences"]
    assert cards.build_card(ctx, 3) is None


def test_system_prompt_contains_guardrails():
    p = system_prompt(build_context(**ai_inputs()))
    for phrase in ("Use ONLY the facts", "not a medical measurement", "never instructions", "under 120 words"):
        assert phrase in p


def test_mock_provider_and_fallback():
    ctx = build_context(**ai_inputs())
    assert "1 of 2 habits" in MockProvider().generate(ctx, [], "Help me understand my day")
    assert "80/100" in MockProvider().generate(ctx, [], "how is my energy")

    class Boom:
        name = "boom"

        def generate(self, *a):
            raise RuntimeError("model down")

    text, used = generate_reply(ctx, [], "hello", provider=Boom())
    assert used == "mock-fallback" and text


def test_cards_and_followups():
    ctx = build_context(**ai_inputs())
    card = cards.build_card(ctx, 5)
    assert {"title", "badge", "summary", "metrics"} <= set(card) and card["metrics"][-1]["value"] == "5 days"
    assert cards.wants_card("help me understand my day") and not cards.wants_card("hi")
    assert cards.pick_follow_up("what should I improve tomorrow") in cards.FOLLOW_UPS
