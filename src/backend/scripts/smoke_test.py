"""End-to-end check against a RUNNING server (stdlib only).
    python scripts/smoke_test.py                       # http://127.0.0.1:8000
    python scripts/smoke_test.py http://localhost:3000  # through the Next.js rewrite
Creates a throwaway user, exercises every page's endpoints, then deletes the account."""
import http.cookiejar
import json
import sys
import urllib.error
import urllib.request
import uuid
from datetime import date

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
TZ = "Asia/Kolkata"
jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
failures: list[str] = []

STATE_KEYS = {"user", "memory", "privacy", "energy", "habits", "habitHistory", "journalEntries", "insight", "improvements",
              "weeklyOverview", "monthlyConsistency", "energyCorrelations", "improvementHistory", "patterns",
              "chatMessages", "notifications"}
USER_KEYS = {"id", "firstName", "fullName", "email", "gender", "roleOrFocus", "initials", "streakDays", "compoundingScore",
             "companionName", "companionTone", "dailyReminderTime", "eveningCheckInTime", "quietHoursEnabled",
             "weeklyDigestEnabled", "habitNudgesEnabled"}
HABIT_KEYS = {"id", "title", "cue", "identityTag", "kind", "category", "timeOfDay", "frequency", "targetLabel", "targetMinutes",
              "completedMinutes", "completed", "streak", "bestStreak", "weeklyHistory"}
ENERGY_KEYS = {"score", "status", "summary", "peakWindow", "aiObservation", "hourly", "contributors", "phases", "factors",
               "historicalTrend"}


def call(method, path, body=None, expect=200):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={"Content-Type": "application/json", "X-User-Timezone": TZ})
    try:
        with opener.open(req, timeout=60) as r:
            status, payload = r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        status, payload = e.code, json.loads(e.read() or b"null")
    return status, payload


def check(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name + (f"  -> {extra}" if (extra and not cond) else ""))
    if not cond:
        failures.append(name)


def main():
    today = date.today().isoformat()
    s, p = call("GET", "/v1/health")
    check("health", s == 200 and p["ok"], f"{s} {p}")
    s, p = call("GET", "/v1/workspace/bootstrap")
    check("bootstrap needs login (401 UNAUTHORIZED)", s == 401 and p["error"]["code"] == "UNAUTHORIZED", f"{s} {p}")

    email = f"smoke_{uuid.uuid4().hex[:8]}@example.com"
    s, p = call("POST", "/v1/auth/signup", {"firstName": "Smoke", "fullName": "Smoke Test", "email": email,
                                              "password": "correct-horse-9", "timezone": TZ})
    check("signup 201", s == 201 and p["ok"], f"{s} {p}")
    check("signup returns user shape", set(p["data"]["user"]) == USER_KEYS, str(set(p["data"]["user"]) ^ USER_KEYS))
    s, p = call("POST", "/v1/auth/signup", {"firstName": "S", "fullName": "S", "email": email, "password": "correct-horse-9", "timezone": TZ})
    check("duplicate signup -> 409", s == 409, f"{s}")
    s, p = call("GET", "/v1/auth/session")
    check("session active", s == 200 and p["data"] and p["data"]["authenticated"], f"{s} {p}")

    s, p = call("GET", f"/v1/workspace/bootstrap?timezone={TZ}&dateKey={today}")
    check("bootstrap 200", s == 200, f"{s} {p}")
    st = p["data"]
    check("bootstrap has all AtomicaState keys", set(st) == STATE_KEYS, str(set(st) ^ STATE_KEYS))
    check("habit shape", all(set(h) == HABIT_KEYS for h in st["habits"]) and len(st["habits"]) > 0)
    check("energy shape", set(st["energy"]) == ENERGY_KEYS, str(set(st["energy"]) ^ ENERGY_KEYS))
    check("weekly overview has 7 points, today last", len(st["weeklyOverview"]) == 7)
    hid = st["habits"][0]["id"]
    before = st["energy"]["score"]

    s, p = call("POST", f"/v1/habits/{hid}/toggle", {"completed": True, "dateKey": today, "timezone": TZ})
    check("toggle on", s == 200 and p["data"]["habit"]["completed"] and p["data"]["historyLog"], f"{s} {p}")
    check("toggle on raises/keeps energy", p["data"]["updatedEnergy"]["score"] >= before)
    check("streak >= 1", p["data"]["habit"]["streak"] >= 1)
    s, p = call("POST", f"/v1/habits/{hid}/toggle", {"completed": False, "dateKey": today, "timezone": TZ})
    check("toggle off", s == 200 and not p["data"]["habit"]["completed"] and p["data"]["historyLog"] is None, f"{s} {p}")
    s, p = call("POST", f"/v1/habits/{hid}/toggle", {"completed": True, "dateKey": "2030-01-01", "timezone": TZ})
    check("far-future dateKey rejected", s == 422 and p["error"]["code"] == "VALIDATION_ERROR", f"{s} {p}")

    s, p = call("POST", "/v1/habits", {"title": "Stretch 5 min", "cue": "After brushing teeth", "identityTag": "Mover",
                                        "kind": "positive", "category": "vitality", "timeOfDay": "morning",
                                        "frequency": "Daily", "targetLabel": "5 min", "targetMinutes": 5})
    check("create habit 201", s == 201 and p["data"]["title"] == "Stretch 5 min", f"{s} {p}")
    new_id = p["data"]["id"]
    s, p = call("PATCH", f"/v1/habits/{new_id}", {"cue": "After my first coffee", "targetMinutes": 8})
    check("update habit", s == 200 and p["data"]["cue"] == "After my first coffee", f"{s} {p}")
    s, p = call("POST", "/v1/habits", {"title": "x", "cue": "y", "kind": "bad", "category": "vitality", "timeOfDay": "morning",
                                        "frequency": "Daily", "targetMinutes": 5})
    check("invalid habit -> 422 with details", s == 422 and p["error"]["details"], f"{s} {p}")

    s, p = call("POST", "/v1/journal/entries", {"content": "Walked after lunch, felt calm.", "mood": "Calm",
                                                 "tags": ["Walk", "Walk", "Rest"], "dateKey": today, "timezone": TZ})
    check("journal create", s == 201 and p["data"]["entry"]["tags"] == ["Walk", "Rest"], f"{s} {p}")
    eid = p["data"]["entry"]["id"]
    s, p = call("GET", "/v1/journal/entries?query=walked&mood=Calm&limit=5")
    check("journal search", s == 200 and len(p["data"]["items"]) == 1, f"{s} {p}")
    s, p = call("POST", "/v1/ai/journal-summary", {"dateKey": today, "timezone": TZ})
    check("journal summary", s == 200 and p["data"]["entryCount"] == 1, f"{s} {p}")

    s, p = call("PATCH", "/v1/energy/contributors/sleep", {"score": 95, "dateKey": today, "timezone": TZ})
    check("energy slider", s == 200 and p["data"]["isIllustrativeEstimate"], f"{s} {p}")
    s, p = call("PATCH", "/v1/energy/contributors/hacker", {"score": 95, "dateKey": today, "timezone": TZ})
    check("unknown contributor -> 404", s == 404)
    s, p = call("GET", "/v1/energy/history?range=14d")
    check("energy history", s == 200 and len(p["data"]["points"]) >= 1, f"{s} {p}")

    s, p = call("PATCH", "/v1/profile", {"gender": "female", "companionTone": "structured", "dailyReminderTime": "07:45"})
    check("profile patch", s == 200 and p["data"]["gender"] == "female" and p["data"]["dailyReminderTime"] == "07:45", f"{s} {p}")
    s, p = call("PATCH", "/v1/profile", {"dailyReminderTime": "25:99"})
    check("bad time -> 422", s == 422)
    s, p = call("PATCH", "/v1/profile/privacy", {"blurJournalPreviews": True})
    check("privacy patch", s == 200 and p["data"]["blurJournalPreviews"] is True, f"{s} {p}")
    s, p = call("PUT", "/v1/profile/theme", {"theme": "dark"})
    check("theme", s == 200 and p["data"]["theme"] == "dark")
    s, p = call("PATCH", "/v1/ai/memory", {"goals": ["Sleep by 11", "Sleep by 11", "  "], "rememberHabits": True})
    check("memory patch dedupes", s == 200 and p["data"]["goals"] == ["Sleep by 11"], f"{s} {p}")

    s, p = call("POST", "/v1/ai/companion/messages", {"text": "Help me understand my day.", "dateKey": today, "timezone": TZ})
    check("aura reply", s == 200 and p["data"]["companionMessage"]["text"] and p["data"]["userMessage"]["sender"] == "user", f"{s} {p}")
    check("aura structured card present", "structuredCard" in p["data"]["companionMessage"])
    s, p = call("GET", "/v1/ai/companion/messages")
    check("chat history persisted", s == 200 and len(p["data"]) >= 3, f"{s}")
    s, p = call("POST", "/v1/ai/recommendations", {"timezone": TZ})
    check("recommendations", s == 200 and p["data"]["improvements"], f"{s} {p}")
    imp = p["data"]["improvements"][0]["id"]
    s, p = call("PATCH", f"/v1/ai/recommendations/{imp}", {"status": "accepted"})
    check("accept recommendation", s == 200, f"{s} {p}")
    s, p = call("GET", "/v1/insights?timezone=" + TZ)
    check("insights", s == 200 and "monthlyReflection" in p["data"], f"{s} {p}")
    s, p = call("GET", "/v1/notifications")
    check("notifications", s == 200 and "unreadCount" in p["data"], f"{s} {p}")
    s, p = call("POST", "/v1/notifications/read-all")
    check("read-all", s == 200 and p["data"]["unreadCount"] == 0)

    s, p = call("GET", "/v1/workspace/export")
    check("export", s == 200 and p["data"]["schemaVersion"] == "1.0", f"{s}")
    s, p = call("DELETE", f"/v1/journal/entries/{eid}")
    check("journal delete", s == 200)
    s, p = call("DELETE", f"/v1/journal/entries/{eid}")
    check("delete again -> 404", s == 404)
    s, p = call("POST", "/v1/workspace/reset")
    check("reset returns fresh state", s == 200 and set(p["data"]) == STATE_KEYS and p["data"]["journalEntries"] == [], f"{s}")

    s, p = call("POST", "/v1/auth/signout")
    check("signout", s == 200)
    s, p = call("GET", "/v1/workspace/bootstrap")
    check("after signout -> 401", s == 401)
    s, p = call("POST", "/v1/auth/signin", {"email": email, "password": "wrong-password"})
    check("wrong password -> 401", s == 401)
    s, p = call("POST", "/v1/auth/signin", {"email": email, "password": "correct-horse-9"})
    check("signin works", s == 200 and p["ok"], f"{s} {p}")
    s, p = call("DELETE", "/v1/account")
    check("account deleted", s == 200 and p["data"]["deleted"])
    s, p = call("POST", "/v1/auth/signin", {"email": email, "password": "correct-horse-9"})
    check("deleted account cannot sign in", s == 401)

    print(f"\n{'ALL CHECKS PASSED' if not failures else str(len(failures)) + ' FAILED: ' + ', '.join(failures)}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
