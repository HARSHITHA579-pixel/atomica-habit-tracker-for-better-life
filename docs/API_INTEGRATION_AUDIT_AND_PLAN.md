# Atomica Frontend–Backend Integration Audit & Plan

> **Scope & Status Note:** Inspected the entire repository at `/Users/harshitha/Documents/Atomica/Atomica`. Existing source code, mock data, UI layouts, and cloud infrastructure have not been modified.

---

## 1. Executive Summary & Backend Reality Check

### 1.1 Existing Backend, Database & Endpoint Findings
Based on direct inspection of the workspace tree (`package.json`, `next.config.ts`, `src/**`, `.env.example`, and `docs/BACKEND_INTEGRATION_GUIDE.md`):

- **Existing Backend Implementation:** **None in this repository.** There are no Next.js Route Handlers (`src/app/api/**`), no backend server package, and no configured backend deployment URL (`NEXT_PUBLIC_ATOMICA_API_BASE_URL` in `.env.example` is empty and `NEXT_PUBLIC_ATOMICA_DATA_MODE` defaults to `"mock"`).
  - *Workspace boundary note:* Attempting `ls ..` was blocked by sandbox permissions (`Operation not permitted`), so if a separate backend repository exists outside this workspace folder, it was not accessible or assumed.
- **Existing Database Models / ORM:** **None.** There are no Prisma/Drizzle schemas, SQL migrations, or NoSQL table definitions. All domain structures currently live as frontend TypeScript interfaces in `src/types/atomica.ts` and seed fixtures in `src/data/mock-data.ts`.
- **Existing Persistence Mechanism:** Browser `localStorage` (`atomica-app-state-v2` and `atomica-theme`) managed by `mockAtomicaAdapter` (`src/services/adapters/mock-atomica-adapter.ts`).
- **Existing Frontend Contract & Adapter Layer (Planned, Not Yet Backed by Live Endpoints):**
  - `src/services/contracts/atomica-backend.contract.ts` (`AtomicaBackendClient`)
  - `src/services/ai/ai-orchestration.interface.ts` (`AiOrchestrationService`)
  - `src/services/adapters/http-atomica-adapter.ts` (`httpAtomicaAdapter` defining planned `/v1/*` client calls)
  - `src/types/api-contracts.ts` & `src/lib/validation/schemas.ts`
  - `src/context/atomica-context.tsx` (`AtomicaProvider`)

---

## 2. Complete Frontend Audit (All 7 Pages + Shared Chrome)

### 2.1 Shared Application Shell, Navigation & Modals
| File | Mock / Hardcoded Dependency | Interactive Operations & State Dependencies |
| :--- | :--- | :--- |
| `src/components/layout/top-header.tsx` | `MOTIVATIONAL_LINES` (3 hardcoded strings), fallback greeting `"Thursday, December 10"`, `state.notifications` from `mock-data.ts`, `state.user.firstName` / `initials` | `markNotificationsRead()`, theme switch via `ThemeToggle`, navigation to `/settings` |
| `src/components/journal/ai-daily-summary-trigger.tsx` | Derives summary client-side from `state.journalEntries` (`selectedDate` or slice of latest 2 entries) | Opens dialog on click, filters summary by recent `dateKey`, links to `/journal` and `/companion`; does **not** yet call `ai.generateDailySummary` |
| `src/components/layout/sidebar.tsx` | Static `NAV_ITEMS` (7 routes) + static `"Aura"` pill badge on `/companion` | Navigation across routes, collapse toggle (ephemeral UI state), renders `AiDailySummaryTrigger` |
| `src/context/atomica-context.tsx` | Hydrates with `INITIAL_ATOMICA_STATE` ("Maya Lin") during SSR/initial render before `useEffect`; falls back to `localStorage` via `mockAtomicaAdapter` | Holds all shared domain state (`user`, `memory`, `privacy`, `energy`, `habits`, `habitHistory`, `journalEntries`, `insight`, `improvements`, `weeklyOverview`, `monthlyConsistency`, `energyCorrelations`, `improvementHistory`, `patterns`, `chatMessages`, `notifications`) |

### 2.2 Page 1 — Overview (`/`, `src/app/page.tsx`)
| Component | Mock / Hardcoded Data Used | User Interactions |
| :--- | :--- | :--- |
| `EnergyOverviewCard` (`src/components/dashboard/energy-overview-card.tsx`) | `state.energy` (`score`, `status`, `summary`, `peakWindow`, `hourly`, `contributors`), hardcoded `CONTRIBUTOR_COLORS` palette | Renders 3D `EnergyMeditationGauge` (reads `state.user.gender` and `state.energy.score`) and hourly rhythm chart; links to `/energy` |
| `DailyHabitsCard` (`src/components/dashboard/daily-habits-card.tsx`) | `state.habits` | Filter (`all` / `pending` / `completed`), `toggleHabit(id)` (recalculates energy + streaks + last weekly overview slot) |
| `AiCompanionInsightCard` (`src/components/dashboard/ai-companion-insight-card.tsx`) | `state.insight` (`headline`, `observation`, `confidenceLabel`, `relatedPrompt`), `state.user.companionName` | Sets `draftCompanionPrompt` and navigates to `/companion` |
| `TodaysImprovementCard` (`src/components/dashboard/todays-improvement-card.tsx`) | `state.improvements` via `getActiveImprovement()` | `respondToImprovement(id, "accepted" \| "dismissed")` |
| `DailyReflectionCard` (`src/components/dashboard/daily-reflection-card.tsx`) | `MOOD_OPTIONS` (5 moods), `state.journalEntries.length` | Mood selection, voice UI toggle (`voiceActive` — UI only), `addJournalEntry(text, mood, voiceActive)` |
| `WeeklyOverviewCard` (`src/components/dashboard/weekly-overview-card.tsx`) | `state.weeklyOverview`, `state.habits`, hardcoded `"+6%"` pill (`line 86`) | Displays 7-day consistency bar & energy line chart; links to `/insights` |

### 2.3 Page 2 — My Journal (`/journal`, `src/app/journal/page.tsx`)
- **Mock / Hardcoded Data:** `state.journalEntries`, hardcoded `MOODS` and `ACTIVITY_TAGS`, hardcoded initial `calYear = 2026`, `calMonth = 11` (`December`), `state.privacy.blurJournalPreviews`.
- **Interactions:** Create entry (`addJournalEntry(draft, draftMood, voicePreview, selectedTags)`), focus writing mode toggle, calendar month/date selection (`JournalCalendar`), client-side search + mood filter + tag filter, voice preview UI toggle.
- **Missing Backend Connection:** No paginated server search (`listEntries`), no edit/delete entry UI wired (`deleteEntry` exists in contract only), no audio upload/transcription for `voicePreview`.

### 2.4 Page 3 — AI Companion (`/companion`, `src/app/companion/page.tsx` & `user-memory-panel.tsx`)
- **Mock / Hardcoded Data:** `SUGGESTED_STARTERS` (4 static strings), `state.chatMessages`, `state.user` (`companionName`, `companionTone`, `firstName`, `initials`), `state.energy.score`, `state.memory` (`goals.slice(0,2)`, `preferences.slice(0,2)`, `recurringPatterns.slice(0,1)` in `UserMemoryPanel`).
- **Interactions:** Send message (`sendCompanionMessage`), click starter/follow-up pill, `clearCompanionThread`, voice active UI toggle, mobile memory drawer toggle.
- **Missing Backend Connection:** Currently uses `buildSimulatedPreviewReply()` in mock mode (`~450ms` delay). Needs real AI backend (`POST /v1/ai/companion/messages`), persistent conversation pagination, memory item lifecycle management, and real speech-to-text if voice is enabled.

### 2.5 Page 4 — Habits (`/habits`, `src/app/habits/page.tsx` & `one-small-change-card.tsx`)
- **Mock / Hardcoded Data:** `DAYS` (`M..S`), `FREQUENCIES`, `state.habits`, `state.habitHistory`, `state.weeklyOverview`, `state.improvements`.
- **Interactions:** `toggleHabit`, `addHabit` (dialog), `updateHabitSettings` (edit dialog: frequency/target/cue), filter tabs (`all` / `positive` / `reduce`), `respondToImprovement` on `OneSmallChangeCard`.
- **Missing Backend Connection:** No habit delete/archive flow, no partial minute logging, `weeklyHistory` uses 7 positional booleans instead of dated completion logs.

### 2.6 Page 5 — Energy (`/energy`, `src/app/energy/page.tsx`)
- **Mock / Hardcoded Data:** `state.energy` (`score`, `status`, `summary`, `peakWindow`, `hourly`, `phases`, `contributors`, `factors`, `historicalTrend`, `aiObservation`), hardcoded `EXTENDED_30D_POINTS` (`lines 39-44`).
- **Interactions:** 4 contributor range sliders (`updateContributorScore`), hourly window filter (`all`/`morning`/`afternoon`/`evening`), historical trend range tabs (`7d`/`14d`/`30d`), interactive 3D glass meditation figure (`EnergyMeditationGauge`).
- **Missing Backend Connection:** `getHistoricalTrend` contract exists in `httpAtomicaAdapter` but `/energy` slices `EXTENDED_30D_POINTS` locally instead of querying backend; slider adjustments are client-averaged and don't recompute contributor `metric`/`hourly`/`phases`/`aiObservation`.

### 2.7 Page 6 — Insights (`/insights`, `src/app/insights/page.tsx`)
- **Mock / Hardcoded Data:** `state.weeklyOverview`, `state.monthlyConsistency`, `state.patterns`, `state.energyCorrelations`, `state.improvementHistory`, plus hardcoded banner copy (`"Over the last four weeks..."` and `"+18% 4-week lift"` at `lines 51-56`).
- **Interactions:** Purely observational charts and pattern cards.
- **Missing Backend Connection:** `insights.getBundle()` exists in `HttpAtomicaAdapter`, but neither `AtomicaContext` nor `InsightsPage` fetches or renders dynamic `monthlyReflection` / `fourWeekLiftLabel` from it yet.

### 2.8 Page 7 — Settings (`/settings`, `src/app/settings/page.tsx`)
- **Mock / Hardcoded Data:** `state.user`, `state.memory`, `state.privacy`, `themePreference`, hardcoded `"Local Preview (API-ready)"` label (`line 637`).
- **Interactions:** Edit profile (`fullName`, `firstName`, `roleOrFocus`, `companionName`, `gender`), add/remove goals (`updateMemory`), switch theme (`setThemePreference`), toggle reminder times/switches (`updateUser`), switch AI tone & memory toggles (`updateUser` / `updateMemory`), toggle privacy options (`updatePrivacy`), client JSON download, `resetDemoData`.
- **Missing Backend Connection:** No Auth/Account screens (Sign In / Sign Up / Sign Out / Delete Account), Export downloads in-memory state instead of `workspace.exportAll()`, `gender` updates immediately via `updateUser` while text inputs wait for `"Save profile"`.

---

## 3. Endpoint Inventory: Planned Contracts vs. Missing Endpoints

### 3.1 Existing Implemented Live Endpoints
**0 live backend endpoints exist** in this repository (`src/app/api/**` does not exist; backend service is external/unbuilt).

### 3.2 Endpoints Already Defined in `httpAtomicaAdapter` (Client Ready, Backend Pending)
All client calls in `src/services/adapters/http-atomica-adapter.ts` target a configured `NEXT_PUBLIC_ATOMICA_API_BASE_URL`:

| Domain | Method & Planned Path | Payload / Query | Response Contract | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `GET /v1/auth/session` | Cookie session | `AuthSession \| null` | Adapter ready; **no UI caller** |
| **Auth** | `POST /v1/auth/signin` | `SignInRequest` | `AuthSessionResponse` | Adapter ready; **no UI caller** |
| **Auth** | `POST /v1/auth/signup` | `SignUpRequest` | `AuthSessionResponse` | Adapter ready; **no UI caller** |
| **Auth** | `POST /v1/auth/signout` | — | `{ signedOut: boolean }` | Adapter ready; **no UI caller** |
| **Workspace** | `GET /v1/workspace/bootstrap` | `?timezone=&dateKey=` | `AtomicaState` | Called on mount in `AtomicaContext` |
| **Workspace** | `GET /v1/workspace/export` | — | `WorkspaceExportResponse` | Adapter ready; Settings uses local `Blob` |
| **Workspace** | `POST /v1/workspace/reset` | — | `AtomicaState` | Called by `resetDemoData()` |
| **Profile** | `GET /v1/profile` | — | `UserProfile` | Adapter ready; covered by `bootstrap` |
| **Profile** | `PATCH /v1/profile` | `UpdateProfileRequest` | `UserProfile` | Called by `updateUser()` |
| **Profile** | `PATCH /v1/profile/privacy` | `UpdatePrivacyRequest` | `PrivacyPreferences` | Called by `updatePrivacy()` |
| **Profile** | `PUT /v1/profile/theme` | `{ theme }` | `{ theme: ThemePreference }` | Called by `setThemePreference()` |
| **Journal** | `GET /v1/journal/entries` | `?dateKey=&mood=&tag=&query=&cursor=&limit=` | `PaginatedResult<JournalEntry>` | Adapter ready; Journal filters locally |
| **Journal** | `POST /v1/journal/entries` | `CreateJournalEntryRequest` | `CreateJournalEntryResponse` | Called by `addJournalEntry()` |
| **Journal** | `DELETE /v1/journal/entries/:entryId` | — | `{ deletedId: string }` | Adapter ready; **no UI caller** |
| **Habits** | `GET /v1/habits` | — | `Habit[]` | Adapter ready; covered by `bootstrap` |
| **Habits** | `POST /v1/habits` | `CreateHabitRequest` | `Habit` | Called by `addHabit()` |
| **Habits** | `PATCH /v1/habits/:habitId` | `UpdateHabitSettingsRequest` | `Habit` | Called by `updateHabitSettings()` |
| **Habits** | `POST /v1/habits/:habitId/toggle` | `ToggleHabitCompletionRequest` | `ToggleHabitCompletionResponse` | Called by `toggleHabit()` |
| **Habits** | `GET /v1/habits/history` | — | `HabitHistoryLog[]` | Adapter ready; covered by `bootstrap` |
| **Energy** | `GET /v1/energy` | `?dateKey=&timezone=&trendRange=` | `EnergySnapshot` | Adapter ready; covered by `bootstrap` |
| **Energy** | `PATCH /v1/energy/contributors/:contributorId` | `{ score, dateKey, timezone }` | `UpdateEnergyContributorResponse` | Called by `updateContributorScore()` |
| **Energy** | `GET /v1/energy/history` | `?range=7d\|14d\|30d&timezone=` | `GetEnergyHistoryResponse` | Adapter ready; Energy page uses mock array |
| **AI** | `POST /v1/ai/companion/messages` | `SendCompanionMessageRequest` | `SendCompanionMessageResponse` | Called by `sendCompanionMessage()` |
| **AI** | `GET /v1/ai/companion/messages` | — | `ChatMessage[]` | Adapter ready; lacks pagination |
| **AI** | `DELETE /v1/ai/companion/messages` | — | `{ messages: ChatMessage[] }` | Called by `clearCompanionThread()` |
| **AI** | `GET /v1/ai/memory` | — | `UserMemoryProfile` | Adapter ready; covered by `bootstrap` |
| **AI** | `PATCH /v1/ai/memory` | `UpdateUserMemoryRequest` | `UserMemoryProfile` | Called by `updateMemory()` |
| **AI** | `POST /v1/ai/journal-summary` | `JournalDailySummaryRequest` | `JournalDailySummaryResponse` | Adapter ready; **no UI caller yet** |
| **AI** | `POST /v1/ai/recommendations` | `{ timezone }` | `GenerateRecommendationsResponse` | Adapter ready; **no UI caller yet** |
| **AI** | `PATCH /v1/ai/recommendations/:improvementId` | `{ status }` | `DailyImprovement[]` | Called by `respondToImprovement()` |
| **AI** | `POST /v1/ai/energy-observation` | `{ energy, timezone }` | `EnergyObservationResponse` | Adapter ready; **no UI caller yet** |
| **Insights** | `GET /v1/insights` | `?timezone=&window=` | `InsightsBundleResponse` | Adapter ready; **no UI caller yet** |
| **Notify** | `GET /v1/notifications` | — | `ListNotificationsResponse` | Adapter ready; covered by `bootstrap` |
| **Notify** | `POST /v1/notifications/read-all` | — | `{ unreadCount: number }` | Called by `markNotificationsRead()` |

### 3.3 Missing Endpoints & Contract Gaps
The following endpoints are **missing** from `http-atomica-adapter.ts` / `api-contracts.ts` and are required for full production behavior:

1. **Journal Entry Editing:** `PATCH /v1/journal/entries/:entryId` (edit content, mood, or tags after saving).
2. **Habit Deletion / Archival & Partial Logging:** `DELETE /v1/habits/:habitId` (or archive `status`) and `POST /v1/habits/:habitId/progress` (partial minute logs, e.g., `8/20 min` seen in `hab_5`).
3. **Habit Dated Completion Matrix:** `GET /v1/habits/completions?startDate=&endDate=` returning keyed `YYYY-MM-DD` completion dates instead of fragile 7-element boolean index arrays.
4. **Account Deletion / Data Purge:** `DELETE /v1/account` (essential for user privacy controls in wellness/journaling apps).
5. **Auth Recovery Flows:** `POST /v1/auth/refresh`, `POST /v1/auth/forgot-password`, `POST /v1/auth/reset-password`.
6. **Voice Transcription / Audio Pipeline (for future Voice UI buttons):** `POST /v1/media/voice-uploads` (pre-signed upload target or multipart stream) + `POST /v1/ai/transcribe` (returns transcript + duration).
7. **Granular Memory Management:** `POST /v1/ai/memory/items` and `DELETE /v1/ai/memory/items/:itemId` (currently `PATCH /v1/ai/memory` replaces entire `goals[]` / `preferences[]` arrays, risking lost concurrent updates when AI extracts a memory while the user adds a goal).
8. **AI Companion Pagination & Starters:** Cursor pagination on `GET /v1/ai/companion/messages?cursor=&limit=` and personalized starters endpoint (or included in `GenerateRecommendationsResponse`).
9. **Single Notification Action:** `PATCH /v1/notifications/:id/read` alongside `read-all`.
10. **Daily Header Context / Dynamic Overview Lift:** `GET /v1/overview/summary` (or moving `WeeklyOverviewCard`'s hardcoded `"+6%"` and `TopHeader`'s `MOTIVATIONAL_LINES` into `BootstrapWorkspaceResponse` / `InsightsBundleResponse`).

---

## 4. Proposed Database Models & Relationships (Cloud-Agnostic Logical Schema)

No database exists yet. Below is the recommended logical entity-relationship model matching `src/types/atomica.ts`:

```text
User (1) ─── (1) UserProfile & Preferences (names, gender, tone, reminder times, theme)
  │
  ├── (1) PrivacyPreferences (localOnlyMode, blurJournalPreviews, analyticsOptIn)
  ├── (1) UserMemoryProfile (rememberHabits, rememberJournalThemes, rememberEnergyRhythm)
  │     └── (N) MemoryItem (id, userId, kind: goal|preference|pattern, text, source: user|ai, createdAt)
  │
  ├── (N) Habit (id, userId, title, cue, identityTag, kind, category, timeOfDay, frequency, targetMinutes, archivedAt)
  │     └── (N) HabitCompletionLog (id, habitId, userId, dateKey YYYY-MM-DD, status, completedMinutes, note, loggedAt)
  │
  ├── (N) JournalEntry (id, userId, dateKey YYYY-MM-DD, createdAt, content, mood, tags[], energyAtTime, voiceCaptured, aiReflection)
  │
  ├── (N) DailyEnergyLog (id, userId, dateKey YYYY-MM-DD, score, status, summary, peakWindow, aiObservation, hourlyPoints[], contributors[], phases[])
  │
  ├── (N) DailyImprovement (id, userId, dateKey, title, whyItMatters, cue, expectedLift, twoMinuteVersion, status: pending|accepted|dismissed)
  │
  ├── (N) CompanionThread ── (N) ChatMessage (id, threadId, userId, sender, text, structuredCardJson, suggestedFollowUp, createdAt)
  │
  └── (N) Notification (id, userId, kind, title, body, readAt, createdAt)
```

---

## 5. Frontend-to-Backend Feature Mapping & Request/Response Examples

### 5.1 Create Journal Entry (Overview & Journal)
- **Trigger:** `DailyReflectionCard` or `JournalPage` -> `addJournalEntry()` -> `POST /v1/journal/entries`
- **Request:**
```json
{
  "content": "Took a 10-minute sunlight walk right after lunch and felt calmer through my 3 PM calls.",
  "mood": "Calm",
  "tags": ["Morning Walk", "Rest"],
  "voiceCaptured": false,
  "dateKey": "2026-12-14",
  "timezone": "Asia/Kolkata"
}
```
- **Response (`201 Created`):**
```json
{
  "ok": true,
  "data": {
    "entry": {
      "id": "jrn_01JF...",
      "dateKey": "2026-12-14",
      "createdAt": "2026-12-14T09:16:14.000Z",
      "displayTime": "Today, 2:46 PM",
      "content": "Took a 10-minute sunlight walk right after lunch and felt calmer through my 3 PM calls.",
      "mood": "Calm",
      "tags": ["Morning Walk", "Rest"],
      "energyAtTime": 84,
      "voiceCaptured": false,
      "aiReflection": "Midday movement paired with calm recovery continues to stabilize your afternoon energy."
    }
  },
  "error": null,
  "meta": {
    "requestId": "req_01JF...",
    "timestamp": "2026-12-14T09:16:14.210Z",
    "timezone": "Asia/Kolkata"
  }
}
```

### 5.2 Toggle Habit Completion (Overview & Habits)
- **Trigger:** `DailyHabitsCard` / `HabitsPage` -> `toggleHabit()` -> `POST /v1/habits/:habitId/toggle`
- **Request:**
```json
{
  "completed": true,
  "completedMinutes": 20,
  "dateKey": "2026-12-14",
  "timezone": "Asia/Kolkata"
}
```
- **Response (`200 OK`):**
```json
{
  "ok": true,
  "data": {
    "habit": {
      "id": "hab_5",
      "completed": true,
      "completedMinutes": 20,
      "streak": 6,
      "bestStreak": 9
    },
    "historyLog": {
      "id": "hh_01JF...",
      "habitTitle": "Read 12 Pages Fiction",
      "kind": "positive",
      "dateLabel": "Today, 2:47 PM",
      "status": "Completed",
      "note": "After placing phone on charger"
    },
    "updatedEnergy": {
      "score": 84,
      "status": "Steady Flow"
    },
    "updatedWeeklyPoint": {
      "day": "Mon",
      "energy": 84,
      "habitsPct": 75,
      "completedHabits": 6,
      "totalHabits": 8,
      "focusHours": 3.5
    }
  },
  "error": null,
  "meta": { "requestId": "req_02", "timestamp": "2026-12-14T09:17:00.000Z" }
}
```

### 5.3 AI Companion Turn (Companion Page)
- **Trigger:** `CompanionPage` -> `sendCompanionMessage()` -> `POST /v1/ai/companion/messages`
- **Request:**
```json
{
  "text": "Help me understand my day.",
  "dateKey": "2026-12-14",
  "timezone": "Asia/Kolkata",
  "voiceCaptured": false
}
```
- **Response (`200 OK`):**
```json
{
  "ok": true,
  "data": {
    "userMessage": {
      "id": "msg_u_01JF...",
      "sender": "user",
      "text": "Help me understand my day.",
      "timestamp": "2:48 PM"
    },
    "companionMessage": {
      "id": "msg_c_01JF...",
      "sender": "companion",
      "text": "You completed 6 of 8 habits and protected your morning clarity block...",
      "timestamp": "2:48 PM",
      "suggestedFollowUp": "What should I improve tomorrow?",
      "structuredCard": {
        "title": "Daily Synthesis",
        "badge": "Today's Balance",
        "summary": "Estimated energy is holding steady at 84/100.",
        "metrics": [{ "label": "Estimated Energy", "value": "84 / 100" }],
        "actionLabel": "Open Daily Journal",
        "actionHref": "/journal"
      }
    }
  },
  "error": null,
  "meta": { "requestId": "req_03", "timestamp": "2026-12-14T09:18:01.000Z" }
}
```

### 5.4 Profile Update (Settings -> Overview/Energy 3D Character)
- **Trigger:** `SettingsPage` -> `updateUser({ gender: "female" })` -> `PATCH /v1/profile`
- **Request:** `{ "gender": "female" }`
- **Response:** `ApiResponse<UserProfile>` returning normalized profile (`initials`, `gender`, `companionTone`, etc.).

---

## 6. Authentication, Authorization & Persistence Issues to Resolve

1. **No Login / Session Gate in UI:** `AtomicaProvider` immediately renders `INITIAL_ATOMICA_STATE` ("Maya Lin") on SSR and client mount before knowing if a user is authenticated. In `api` mode, unauthenticated visitors must be routed to sign-in/onboarding rather than seeing demo user data.
2. **Cookie Auth & CORS Requirements:** `apiRequest` (`src/services/api-client.ts`) uses `credentials: "include"` so tokens live in HTTP-only `Secure` cookies instead of `localStorage`. When deploying frontend and backend on separate origins/subdomains, strict CORS (`Access-Control-Allow-Credentials: true`, exact origin allowlist, `SameSite` cookie configuration) and CSRF protection are mandatory.
3. **Row-Level Authorization:** Every endpoint (`/v1/habits/:id`, `/v1/journal/entries/:id`, `/v1/ai/*`) must validate ownership (`record.userId === session.userId`) server-side to prevent IDOR.
4. **Memory & Privacy Opt-Out Enforcement:** `UserMemoryProfile` flags (`rememberHabits`, `rememberJournalThemes`, `rememberEnergyRhythm`) and `PrivacyPreferences` (`localOnlyMode`, `analyticsOptIn`) must be enforced before sending context to AI prompts or insights aggregators.
5. **Client Error & Session-Expiry UX:** `AtomicaContext` stores `apiError` and `isSyncing`, but no global banner/toast renders errors or redirects on `401 UNAUTHORIZED`.

---

## 7. Architectural Problems to Fix Before Integration

1. **Two Conflicting Client Energy Formulas:** `toggleHabit` calls `computeUpdatedEnergyScore(habits, INITIAL_ATOMICA_STATE.energy.score)` (anchored to hardcoded `82`), while `updateContributorScore` overwrites `energy.score` with the simple mean of 4 sliders. Fix: make the backend the single authoritative energy calculation engine and keep client updates purely optimistic previews reconciled by the response.
2. **Stale Relative Date/Time Strings:** Seed & builder helpers bake `"Today, 6:10 PM"`, `"Yesterday"`, `"Just now"`, `"18m ago"`, and static `weeklyOverview` weekday order (`Mon..Sun` where `"today"` is assumed to be the last element `length - 1`) directly into stored fields. Fix: store ISO-8601 timestamps + `dateKey` (`YYYY-MM-DD`) and format relative labels client-side.
3. **Hardcoded Initial Calendar Month & Static Insights Copy:** `src/app/journal/page.tsx` initializes `calYear = 2026, calMonth = 11`; `src/app/insights/page.tsx` hardcodes monthly reflection prose (`lines 52-56`); `src/app/energy/page.tsx` hardcodes `EXTENDED_30D_POINTS` (`lines 39-44`). Fix: initialize calendar to `getLocalDateKey()`, wire `InsightsPage` to `insights.getBundle()`, and wire `/energy` 7d/14d/30d tabs to `energy.getHistoricalTrend()`.
4. **Monolithic Bootstrap vs. Growing History:** Fetching all `journalEntries`, `chatMessages`, and `habitHistory` inside a single `/v1/workspace/bootstrap` response will degrade as history grows. Fix: keep bootstrap lightweight (current profile, today's habits, energy summary, active improvement, unread badge count) and load paginated journal/chat/insights data per route.
5. **Mock Theme / State Hydration vs. Logged-in User State:** Next.js `cacheComponents` (`next.config.ts`) + `"use client"` context means user-specific authenticated pages should opt out of static cross-user caching cleanly.

---

## 8. Page-by-Page Integration Plan (Recommended Sequence)

### Phase 0 — Pre-Integration Hardening (Frontend Cleanup)
- Wire global `apiError` toast/banner + `401` redirect handler in `AtomicaProvider`.
- Initialize Journal calendar to current local month/year and replace hardcoded static text blocks (`Insights` banner, `Settings` `"Local Preview (API-ready)"` badge, `Energy` `EXTENDED_30D_POINTS`) with adapter-fed values (still using `mockAtomicaAdapter` until backend is ready).

### Phase 1 — Authentication, Profile & Settings (`/settings`, Header, Shell)
- Dependencies: `/v1/auth/*`, `/v1/profile/*`, `/v1/workspace/export`, `DELETE /v1/account`.
- Tasks: Build Sign-In / Sign-Up routes & session check in `AtomicaProvider`; connect `Settings` form + `gender` toggle + `Export JSON` to `httpAtomicaAdapter`; sync theme preference across devices.

### Phase 2 — Habits & Completion Tracking (`/habits`, `/` DailyHabitsCard)
- Dependencies: `/v1/habits/*`, dated `HabitCompletionLog` backend table.
- Tasks: Connect `createHabit`, `updateSettings`, `toggleCompletion` (using authoritative server response), add delete/archive habit control, and switch `weeklyHistory` from fixed positional booleans to dated completion maps.

### Phase 3 — Energy Intelligence (`/energy`, `/` EnergyOverviewCard)
- Dependencies: `/v1/energy`, `/v1/energy/contributors/:id`, `/v1/energy/history`.
- Tasks: Replace client average simulator with server-computed illustrative energy model; connect `7d`/`14d`/`30d` tabs to `energy.getHistoricalTrend`; reconcile Overview 3D meditation character gauge & percentage with server energy state.

### Phase 4 — Journal & Daily Reflections (`/journal`, `/` DailyReflectionCard, Sidebar AI Daily Summary)
- Dependencies: `/v1/journal/entries` (paginated + filters), `PATCH/DELETE /v1/journal/entries/:id`, `/v1/ai/journal-summary`.
- Tasks: Connect `JournalPage` search/filter/calendar to server pagination; wire `AiDailySummaryTrigger` to `ai.generateDailySummary`; add edit/delete entry controls; scope voice capture behind capability check until `/v1/ai/transcribe` is built.

### Phase 5 — AI Companion, Memory & Insights (`/companion`, `/insights`, `/` Insight & Improvement Cards)
- Dependencies: `/v1/ai/companion/messages`, `/v1/ai/memory`, `/v1/ai/recommendations`, `/v1/insights`, `/v1/notifications`.
- Tasks: Replace `buildSimulatedPreviewReply` in live mode with `POST /v1/ai/companion/messages` (preserving mock mode for offline local dev); wire `UserMemoryPanel` granular memory items; connect `InsightsPage` to `GET /v1/insights` and `TopHeader` notifications to `/v1/notifications`.

---

## 9. Testing & Verification Requirements

- **Contract & Schema Validation Tests:** Unit tests verifying `src/lib/validation/schemas.ts` rejects invalid `dateKey`, out-of-range contributor scores (`<0` or `>100`), malformed times, and empty payloads cleanly.
- **Adapter Parity Tests:** Automated contract suite running identical scenarios against both `MockAtomicaAdapter` and a local/staging `HttpAtomicaAdapter` mock server to verify identical `ApiResponse<T>` envelopes and `AtomicaApiError` mapping (`400/401/403/404/422/429/500`).
- **Integration & E2E Flow Tests (Playwright / Vitest):**
  - **Auth & Isolation:** Unauthenticated redirect, session cookie persistence across reloads, 401 handling, two-user isolation test (prevent IDOR).
  - **Cross-Page Synchronization:** Setting `gender` in `/settings` updates the 3D glass character on `/` and `/energy`; toggling a habit on `/habits` updates `/` and `/energy`; creating a journal entry updates `/` count and `AiDailySummaryTrigger`.
  - **Timezone Boundary Tests:** Mock client timezones (`UTC-8`, `UTC+5:30`, `UTC+14`) near midnight (`23:55` local) to guarantee `dateKey` and streak increments land on the user's local calendar day.
  - **Optimistic Rollback Tests:** Simulate HTTP `500` / network timeout on `toggleHabit` and `addJournalEntry` and assert UI rolls back to prior snapshot cleanly with a visible, recoverable error message.
- **Security & Privacy Checks:** Verify no credentials or secrets exist in client build output (`next build` static grep), `blurJournalPreviews` masks timeline text, and disabled `UserMemoryProfile` flags exclude restricted sources from AI requests.
