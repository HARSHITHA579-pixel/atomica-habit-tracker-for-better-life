# Atomica Frontend Backend Integration & Cloud Readiness Guide

This document prepares **Atomica** for backend integration while keeping the frontend independent of specific cloud vendor services until architecture decisions are finalized.

---

## 1. Complete Audit of Frontend-to-Backend Requirements

### 1.1 Page-by-Page & Shared Component Audit

| Surface / Route | Components | Current Mock / Hardcoded Data | User Interactions & Required Backend Mutations | Cross-Page Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **Shared Shell & Header** | `TopHeader`, `Sidebar`, `AiDailySummaryTrigger` | `MOTIVATIONAL_LINES` (header rotating quote), `notifications` array, `journalEntries` for modal summary | Mark notifications read; open/filter AI Daily Summary by date; toggle Light/Dark theme (`localStorage` + future profile sync) | Theme syncs everywhere; notifications read state persists across routes; journal additions update AI Daily Summary |
| **1. Overview (`/`)** | `EnergyOverviewCard`, `EnergyMeditationGauge`, `DailyHabitsCard`, `AiCompanionInsightCard`, `TodaysImprovementCard`, `DailyReflectionCard`, `WeeklyOverviewCard` | `energy` snapshot, `habits`, `insight`, `improvements`, `journalEntries`, `weeklyOverview`, `user` | Toggle habit completion; accept/dismiss `TodaysImprovementCard`; submit quick reflection (mood + voice UI flag + text); navigate to `/companion` with `draftCompanionPrompt` | Toggling a habit updates Energy score, Weekly chart, Habits page, and Habit History; saving reflection updates Journal, Journal count, and AI Daily Summary |
| **2. My Journal (`/journal`)** | `JournalPage`, `JournalCalendar` | `journalEntries`, `ACTIVITY_TAGS`, `privacy.blurJournalPreviews` | Create journal entry (`content`, `mood`, `tags`, `voiceCaptured`, local `dateKey`); search/filter by mood, tag, or calendar date; delete future entries | Syncs entry count to Overview, reflection tags to AI Daily Summary, and privacy blur toggle from Settings |
| **3. AI Companion (`/companion`)** | `CompanionPage`, `UserMemoryPanel`, `AuraAvatar` | `SUGGESTED_STARTERS`, `chatMessages`, `memory` (`goals`, `preferences`, `recurringPatterns`), `user.companionName` & `companionTone` | Send chat message (`text`); click starter or follow-up chip; clear conversation thread; voice UI toggle | Reads `energy.score`, `habits`, `journalEntries`, `improvements`, and `memory` (goals edited in Settings, reflected live in floating memory cards) |
| **4. Habits (`/habits`)** | `HabitsPage`, `OneSmallChangeCard` | `habits`, `habitHistory`, `weeklyOverview`, `improvements` | Toggle habit completion; create habit (`kind`, `title`, `cue`, `identityTag`, `category`, `timeOfDay`, `frequency`, `targetLabel`); edit habit frequency/target/cue; adopt/dismiss "One small change" | Syncs completions/streaks to Overview, Weekly Overview, Insights, and Energy score calculation |
| **5. Energy (`/energy`)** | `EnergyPage`, `EnergyMeditationGauge` | `energy` (`score`, `status`, `hourly`, `phases`, `contributors`, `factors`, `historicalTrend`, `aiObservation`), `EXTENDED_30D_POINTS` | Adjust 4 contributor sliders (`sleep`, `work`, `exercise`, `rest`); filter day windows (`all`/`morning`/`afternoon`/`evening`); switch trend range (`7d`/`14d`/`30d`) | Recalculated `energy.score` & `status` immediately reflect on Overview's 3D figure, Companion chat header/replies, and Journal entry snapshots |
| **6. Insights (`/insights`)** | `InsightsPage` | `weeklyOverview`, `monthlyConsistency`, `patterns`, `energyCorrelations`, `improvementHistory`, static monthly narrative (`Over the last four weeks...` & `+18% 4-week lift`) | Read-only analytics & correlations (requires dynamic backend aggregation endpoint by timezone/window) | Combines habit completions, energy logs, and improvement experiments across weeks |
| **7. Settings (`/settings`)** | `SettingsPage` | `user` (`fullName`, `firstName`, `gender`, `roleOrFocus`, `companionName`, `companionTone`, reminder times, notification booleans), `memory` (`goals`, toggles), `privacy` | Update profile details & gender (updates 3D character), add/remove personal goals, switch theme (`light`/`dark`/`system`), toggle notifications/AI memory/privacy, export JSON, reset workspace | `gender` updates 3D figure on Overview & Energy; `companionName`/`companionTone` update Companion & Insights; `goals` update Companion's floating memory boxes; `blurJournalPreviews` masks Journal entries |

### 1.2 Persisted vs. Ephemeral UI State
- **Must Persist Server-Side Across Devices/Sessions:**
  - Authenticated identity, `UserProfile` (names, `gender`, focus label, companion preferences, reminder times, notification toggles).
  - `PrivacyPreferences` & `ThemePreference` (`atomica-theme` cached locally for instant SSR/paint + synced to profile).
  - `UserMemoryProfile` (goals, preferences, recurring patterns, memory opt-in flags).
  - `JournalEntry[]` (including local `dateKey` in `YYYY-MM-DD`), `Habit[]`, `HabitHistoryLog[]`.
  - `EnergySnapshot` & daily/historical contributor logs + computed scores.
  - `CompanionInsight`, `DailyImprovement[]`, `ChatMessage[]` threads, `NotificationItem[]`.
  - Aggregated `InsightsBundleResponse` metrics (`weeklyOverview`, `monthlyConsistency`, `energyCorrelations`, `improvementHistory`, `patterns`).
- **Ephemeral Client-Only UI State (Never Persisted to DB):**
  - Sidebar collapse state, mobile drawer open/close, active filters/search inputs, notification popover open state, dialog open state, `draftCompanionPrompt` handoff, `isCompanionTyping`, `isSyncing`, and `voiceActive` preview flag.

### 1.3 Timezone & Date Safety Notes
- Client calendar dates (`dateKey` formatted `YYYY-MM-DD`) must be resolved via `getLocalDateKey()` (`src/lib/date-utils.ts`) rather than `.toISOString().slice(0, 10)` to avoid UTC midnight day-shifts.
- Every API request attaches the `X-User-Timezone` header (IANA timezone string from `getUserTimeZone()`), and creation payloads carry explicit `dateKey` + `timezone` so daily streaks, midnight boundaries, and scheduled check-in reminders evaluate in the user's local timezone.

---

## 2. Frontend Integration Folder Structure

```text
src/
├── types/
│   ├── atomica.ts                       # Core domain models (UserProfile, Habit, JournalEntry, EnergySnapshot, ...)
│   └── api-contracts.ts                 # Versioned API envelopes, errors, and request/response DTOs
├── lib/
│   ├── env.ts                           # Public env configuration (NEXT_PUBLIC_ATOMICA_DATA_MODE, API base URL, timeout)
│   ├── date-utils.ts                    # Timezone-safe YYYY-MM-DD & local formatting helpers
│   ├── atomica-service.ts               # Backward-compatible facade for legacy helper imports
│   └── validation/
│       └── schemas.ts                   # Runtime input/payload validators & ContractValidationError
├── services/
│   ├── api-client.ts                    # Centralized fetch transport, timeouts, headers, AtomicaApiError normalization
│   ├── atomica-client.ts                # Adapter selector (`mock` vs `api`)
│   ├── ai/
│   │   └── ai-orchestration.interface.ts # Port decoupling AI prompts, memory, and summaries from React UI
│   ├── contracts/
│   │   └── atomica-backend.contract.ts  # Unified AtomicaBackendClient interface per bounded context
│   └── adapters/
│       ├── mock-atomica-adapter.ts      # LocalStorage + preview simulator adapter implementing AtomicaBackendClient
│       └── http-atomica-adapter.ts      # Real REST adapter targeting /v1/* endpoints via apiRequest
└── context/
    └── atomica-context.tsx              # Single source of truth with optimistic updates, sync status, error handling & rollback
```

---

## 3. API Endpoint & Data Contract Specification (`/v1`)

All endpoints return a standard envelope:
```json
{
  "ok": true,
  "data": {},
  "error": null,
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-12-12T02:23:33Z",
    "timezone": "America/New_York"
  }
}
```
Normalized error codes (`ApiErrorCode`): `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `SERVER_ERROR`, `NETWORK_ERROR`, `TIMEOUT`.

### 3.1 Authentication & User Session
- `GET /v1/auth/session` -> `ApiResponse<AuthSession | null>`
- `POST /v1/auth/signin` (`SignInRequest`) -> `ApiResponse<AuthSessionResponse>` (sets HTTP-only auth cookies; no secret tokens stored in `localStorage`)
- `POST /v1/auth/signup` (`SignUpRequest`) -> `ApiResponse<AuthSessionResponse>`
- `POST /v1/auth/signout` -> `ApiResponse<{ signedOut: boolean }>`

### 3.2 Workspace Bootstrap & Data Portability
- `GET /v1/workspace/bootstrap?timezone=...&dateKey=YYYY-MM-DD` -> `ApiResponse<AtomicaState>`
- `GET /v1/workspace/export` -> `ApiResponse<WorkspaceExportResponse>`
- `POST /v1/workspace/reset` -> `ApiResponse<AtomicaState>`

### 3.3 Profile, Preferences & Privacy
- `GET /v1/profile` -> `ApiResponse<UserProfile>`
- `PATCH /v1/profile` (`UpdateProfileRequest`: names, `gender`, focus, companion name/tone, reminder times, notification switches) -> `ApiResponse<UserProfile>`
- `PATCH /v1/profile/privacy` (`UpdatePrivacyRequest`) -> `ApiResponse<PrivacyPreferences>`
- `PUT /v1/profile/theme` (`UpdateThemePreferenceRequest`) -> `ApiResponse<{ theme: ThemePreference }>`

### 3.4 Journal & Daily Activity Logs
- `GET /v1/journal/entries?dateKey=&mood=&tag=&query=&cursor=&limit=` -> `ApiResponse<PaginatedResult<JournalEntry>>`
- `POST /v1/journal/entries` (`CreateJournalEntryRequest`) -> `ApiResponse<CreateJournalEntryResponse>` (returns persisted entry + optional updated daily summary)
- `DELETE /v1/journal/entries/:entryId` -> `ApiResponse<{ deletedId: string }>`

### 3.5 Habits & Completion History
- `GET /v1/habits` -> `ApiResponse<Habit[]>`
- `POST /v1/habits` (`CreateHabitRequest`) -> `ApiResponse<Habit>`
- `PATCH /v1/habits/:habitId` (`UpdateHabitSettingsRequest`) -> `ApiResponse<Habit>`
- `POST /v1/habits/:habitId/toggle` (`ToggleHabitCompletionRequest`) -> `ApiResponse<ToggleHabitCompletionResponse>` (returns updated habit, history log entry, recalculated energy, and updated weekly chart point)
- `GET /v1/habits/history` -> `ApiResponse<HabitHistoryLog[]>`

### 3.6 Energy Intelligence
- `GET /v1/energy?dateKey=YYYY-MM-DD&timezone=...&trendRange=14d` -> `ApiResponse<EnergySnapshot>`
- `PATCH /v1/energy/contributors/:contributorId` (`UpdateEnergyContributorRequest`) -> `ApiResponse<UpdateEnergyContributorResponse>`
- `GET /v1/energy/history?range=7d|14d|30d&timezone=...` -> `ApiResponse<GetEnergyHistoryResponse>`

### 3.7 AI Orchestration, Memory & Recommendations (`AiOrchestrationService`)
- `POST /v1/ai/companion/messages` (`SendCompanionMessageRequest`) -> `ApiResponse<SendCompanionMessageResponse>` (returns saved user message, personalized AI reply + optional structured card, and optional `memoryPatch`)
- `GET /v1/ai/companion/messages` -> `ApiResponse<ChatMessage[]>`
- `DELETE /v1/ai/companion/messages` -> `ApiResponse<{ messages: ChatMessage[] }>`
- `GET /v1/ai/memory` -> `ApiResponse<UserMemoryProfile>`
- `PATCH /v1/ai/memory` (`UpdateUserMemoryRequest`) -> `ApiResponse<UserMemoryProfile>`
- `POST /v1/ai/journal-summary` (`JournalDailySummaryRequest`) -> `ApiResponse<JournalDailySummaryResponse>`
- `POST /v1/ai/recommendations` -> `ApiResponse<GenerateRecommendationsResponse>`
- `PATCH /v1/ai/recommendations/:improvementId` (`{ status: "accepted" | "dismissed" }`) -> `ApiResponse<DailyImprovement[]>`
- `POST /v1/ai/energy-observation` (`EnergyObservationRequest`) -> `ApiResponse<EnergyObservationResponse>`

### 3.8 Insights & Notifications
- `GET /v1/insights?timezone=...&window=4w` -> `ApiResponse<InsightsBundleResponse>`
- `GET /v1/notifications` -> `ApiResponse<ListNotificationsResponse>`
- `POST /v1/notifications/read-all` -> `ApiResponse<{ unreadCount: number }>`

---

## 4. Switching Between Mock Mode and Real Backend Mode

1. Copy `.env.example` to `.env.local`.
2. Keep `NEXT_PUBLIC_ATOMICA_DATA_MODE=mock` during frontend-only development (`mockAtomicaAdapter`).
3. For the recommended same-origin Next.js proxy, set:
   ```bash
   NEXT_PUBLIC_ATOMICA_DATA_MODE=api
   NEXT_PUBLIC_ATOMICA_API_BASE_URL=
   BACKEND_URL=https://api.your-domain.com
   ```
4. No UI components or context hooks need refactoring — `AtomicaProvider` routes all operations through `atomicaBackendClient` (`AtomicaBackendClient`), validating inputs via `src/lib/validation/schemas.ts`, tracking `isSyncing`, normalizing `AtomicaApiError`, and rolling back optimistic updates on failure.

---

## 5. Pending AWS Architecture Decisions (To Finalize Later)

No AWS services have been selected or provisioned yet. Before building the backend, finalize these architectural choices:

1. **API Ingress & Routing Strategy**
   - How will TLS, custom domains, rate limiting, CORS, and cookie-based auth forwarding be terminated in front of the backend API?
   - Decide whether Next.js SSR/edge acts as a thin BFF proxy or whether the browser communicates directly with the API origin.
2. **Backend Compute Model**
   - Serverless functions vs. containerized long-running service vs. managed container/orchestration.
   - Key tradeoff: AI streaming responses / multi-step orchestration timeouts vs. bursty daily check-in traffic and cold-start sensitivity.
3. **Authentication & Session Management**
   - Managed identity provider vs. custom auth service; HTTP-only `Secure`/`SameSite` session cookies vs. short-lived JWT + refresh rotation; OAuth/passkey roadmap.
4. **Data Persistence & Time-Series / Analytics Storage**
   - Relational vs. single-table NoSQL vs. hybrid storage for:
     - Structured transactional state (`UserProfile`, `Habit`, active streaks, `DailyImprovement`).
     - High-volume chronological records (`JournalEntry`, `ChatMessage`, daily `EnergySnapshot` logs, `HabitHistoryLog`).
     - Behavioral pattern & weekly/monthly consistency aggregations (`InsightsBundleResponse`).
5. **AI Model Hosting, Streaming & Memory Storage**
   - Managed foundation model service vs. external LLM provider accessed privately from backend servers.
   - Strategy for semantic user memory retrieval (structured JSON profile summary vs. vector embeddings store) and PII/privacy opt-out enforcement (`rememberHabits`, `rememberJournalThemes`, `rememberEnergyRhythm`).
   - Synchronous request-response vs. Server-Sent Events (SSE) / WebSocket streaming for longer companion responses.
6. **Voice Note Capture & Media Pipeline (Future)**
   - UI already includes voice toggles on Overview, Journal, and Companion.
   - Decide pre-signed direct upload storage, encryption, speech-to-text transcription pipeline, and retention policy (audio retained vs. deleted after transcription).
7. **Scheduled Background Jobs & Notifications**
   - Timezone-aware cron/scheduler strategy for `dailyReminderTime`, `eveningCheckInTime`, `quietHoursEnabled`, and `weeklyDigestEnabled`, plus push/email delivery channels.
8. **Security, Encryption, Privacy & Compliance**
   - Key management for encrypting sensitive journal & mental-wellness reflections at rest, per-user deletion/export SLA (`GET /v1/workspace/export` and account purge), audit logging, and PII scrubbing before sending prompts to AI models.
