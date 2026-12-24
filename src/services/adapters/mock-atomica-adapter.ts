import { INITIAL_ATOMICA_STATE } from "@/data/mock-data";
import { getLocalDateKey, getUserTimeZone } from "@/lib/date-utils";
import {
  validateCompanionMessage,
  validateContributorScore,
  validateCreateHabit,
  validateCreateJournalEntry,
  validateUpdateHabitSettings,
  validateUpdateProfile,
} from "@/lib/validation/schemas";
import { normalizeUnknownError } from "@/services/api-client";
import type { AtomicaBackendClient } from "@/services/contracts/atomica-backend.contract";
import type {
  ApiResponse,
  AuthSession,
  CreateHabitRequest,
  CreateJournalEntryRequest,
  GetEnergyHistoryParams,
} from "@/types/api-contracts";
import type {
  AtomicaState,
  ChatMessage,
  DailyImprovement,
  Habit,
  JournalEntry,
  MoodTag,
  ThemePreference,
  UserProfile,
} from "@/types/atomica";

const STATE_STORAGE_KEY = "atomica-app-state-v2";
const THEME_STORAGE_KEY = "atomica-theme";

const EXTENDED_30D_FALLBACK = [
  { date: "Nov 12", score: 67, sleepHours: 6.4, recovery: 65 },
  { date: "Nov 16", score: 69, sleepHours: 6.6, recovery: 67 },
  { date: "Nov 20", score: 73, sleepHours: 7.0, recovery: 71 },
  { date: "Nov 23", score: 70, sleepHours: 6.8, recovery: 69 },
];

function okResponse<T>(data: T): ApiResponse<T> {
  return {
    ok: true,
    data,
    error: null,
    meta: {
      requestId: `mock_${Date.now()}`,
      timestamp: new Date().toISOString(),
      timezone: getUserTimeZone(),
    },
  };
}

function readLocalState(): AtomicaState {
  if (typeof window === "undefined") return INITIAL_ATOMICA_STATE;
  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return INITIAL_ATOMICA_STATE;
    const parsed = JSON.parse(raw) as Partial<AtomicaState>;
    return {
      ...INITIAL_ATOMICA_STATE,
      ...parsed,
      user: { ...INITIAL_ATOMICA_STATE.user, ...(parsed.user ?? {}) },
      memory: { ...INITIAL_ATOMICA_STATE.memory, ...(parsed.memory ?? {}) },
      privacy: { ...INITIAL_ATOMICA_STATE.privacy, ...(parsed.privacy ?? {}) },
      energy: { ...INITIAL_ATOMICA_STATE.energy, ...(parsed.energy ?? {}) },
    };
  } catch {
    return INITIAL_ATOMICA_STATE;
  }
}

function writeLocalState(state: AtomicaState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

function readLocalTheme(): ThemePreference {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // Ignore
  }
  return "light";
}

function writeLocalTheme(theme: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}

export function getActiveImprovement(
  improvements: DailyImprovement[]
): DailyImprovement | undefined {
  return (
    improvements.find((i) => i.status === "pending") ??
    improvements.find((i) => i.status === "accepted") ??
    improvements[0]
  );
}

export function applyProfilePatch(
  user: UserProfile,
  patch: Partial<UserProfile>
): UserProfile {
  const next = { ...user, ...patch };
  if (patch.firstName && !patch.fullName) {
    const parts = next.fullName.split(" ");
    next.fullName = [patch.firstName, ...parts.slice(1)].join(" ").trim();
  }
  next.initials = next.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return next;
}

export function computeUpdatedEnergyScore(
  habits: Habit[],
  baseEnergy: number
): number {
  const completedCount = habits.filter((h) => h.completed).length;
  const ratio = habits.length > 0 ? completedCount / habits.length : 0;
  return Math.min(99, Math.max(58, Math.round(baseEnergy - 4 + ratio * 6)));
}

export function createHabitRecord(input: CreateHabitRequest): Habit {
  return {
    id: `hab_${Date.now()}`,
    ...input,
    completedMinutes: 0,
    completed: false,
    streak: 1,
    bestStreak: 1,
    weeklyHistory: [false, false, false, false, false, false, false],
  };
}

export function createJournalEntryRecord(
  request: CreateJournalEntryRequest,
  energyAtTime: number
): JournalEntry {
  return {
    id: `jrn_${Date.now()}`,
    dateKey: request.dateKey || getLocalDateKey(),
    createdAt: new Date().toISOString(),
    displayTime: "Just now",
    content: request.content.trim(),
    mood: request.mood,
    tags: request.tags.length > 0 ? request.tags : ["Daily Note"],
    energyAtTime,
    voiceCaptured: Boolean(request.voiceCaptured),
    aiReflection:
      "Saved locally in preview mode. Connecting your backend AI service will generate personalized reflections from your history.",
  };
}

/**
 * Local UI preview responder used ONLY when NEXT_PUBLIC_ATOMICA_DATA_MODE=mock.
 * Replaced automatically by POST /v1/ai/companion/messages in API mode.
 */
export function buildSimulatedPreviewReply(
  userText: string,
  state: AtomicaState
): ChatMessage {
  const lower = userText.toLowerCase();
  const completedCount = state.habits.filter((h) => h.completed).length;
  const totalCount = state.habits.length;
  const score = state.energy.score;
  const pendingHabit = state.habits.find((h) => !h.completed);
  const recentMessages = state.chatMessages.slice(-4);
  const lastCompanionText =
    recentMessages
      .slice()
      .reverse()
      .find((m) => m.sender === "companion")
      ?.text.toLowerCase() ?? "";
  const isStructured = state.user.companionTone === "structured";
  const topGoal = state.memory.goals[0];

  if (lower.includes("understand my day") || lower.includes("my day")) {
    return {
      id: `msg_${Date.now()}`,
      sender: "companion",
      timestamp: "Just now",
      text: isStructured
        ? `Summary for today, ${state.user.firstName}: ${completedCount}/${totalCount} habits complete, estimated energy ${score}/100, and morning focus stayed steady with low context switching.`
        : `Looking at today as a whole, ${state.user.firstName}, you protected your morning clarity block and a midday movement reset. Even with evening items remaining, your estimated energy is holding steady at ${score}/100.`,
      suggestedFollowUp: "What should I improve tomorrow?",
      structuredCard: {
        title: "Daily Synthesis",
        badge: "Preview Snapshot",
        summary: `You completed ${completedCount} of ${totalCount} habits with steady morning focus.`,
        metrics: [
          { label: "Estimated Energy", value: `${score} / 100` },
          { label: "Habits Done", value: `${completedCount} / ${totalCount}` },
          { label: "Latest Mood", value: state.journalEntries[0]?.mood ?? "Calm" },
        ],
        actionLabel: "Open Daily Journal",
        actionHref: "/journal",
      },
    };
  }

  if (
    lower.includes("consistency") ||
    lower.includes("struggling") ||
    lower.includes("streak")
  ) {
    return {
      id: `msg_${Date.now()}`,
      sender: "companion",
      timestamp: "Just now",
      text: isStructured
        ? `Consistency drops when friction stays high on low-energy days. Shrink "${pendingHabit?.title ?? "your evening routine"}" to a 2-minute version to keep the chain unbroken.`
        : `Consistency rarely breaks from lack of motivation — it usually breaks when a habit stays full-sized on a heavy day. When energy dips, shrink "${pendingHabit?.title ?? "your evening routine"}" down to a 2-minute version so you still show up without draining yourself.`,
      suggestedFollowUp: "What should I improve tomorrow?",
      structuredCard: {
        title: "The 2-Minute Consistency Rule",
        badge: "Atomic Habits Cue",
        summary: "Scale the effort down on tired days, never the commitment to showing up.",
        metrics: [
          { label: "Full Target", value: pendingHabit?.targetLabel ?? "20 min" },
          { label: "2-Min Version", value: "2 pages / 2 min" },
          { label: "Never Miss Twice", value: "Active" },
        ],
        actionLabel: "Review Habits",
        actionHref: "/habits",
      },
    };
  }

  if (lower.includes("improve tomorrow") || lower.includes("tomorrow")) {
    const activeImp = getActiveImprovement(state.improvements);
    return {
      id: `msg_${Date.now()}`,
      sender: "companion",
      timestamp: "Just now",
      text: `Keep tomorrow simple: focus on one lever. ${activeImp ? `If you "${activeImp.title.toLowerCase()}" right after its cue (${activeImp.cue.toLowerCase()}), your afternoon clarity usually lifts gently.` : "Protect your first 30 minutes notification-free and take a short walk after lunch."}`,
      suggestedFollowUp: "I'm feeling unproductive today.",
      structuredCard: {
        title: activeImp?.title ?? "10-Minute Post-Lunch Walk",
        badge: "One Small Change",
        summary:
          activeImp?.whyItMatters ??
          "Softens the 2 PM energy trough and improves evening wind-down.",
        metrics: [
          { label: "Effort", value: activeImp?.estimatedTime ?? "10 min" },
          {
            label: "Expected Lift",
            value: activeImp?.expectedLift ?? "+12% clarity",
          },
        ],
        actionLabel: "Open Habits & One Change",
        actionHref: "/habits",
      },
    };
  }

  if (
    lower.includes("unproductive") ||
    lower.includes("tired") ||
    lower.includes("behind")
  ) {
    return {
      id: `msg_${Date.now()}`,
      sender: "companion",
      timestamp: "Just now",
      text: `Pause for a breath, ${state.user.firstName}. Feeling unproductive often signals a need for recovery or fewer open loops. You've already logged ${completedCount} intentional habits today — pick one gentle closure for tonight.`,
      suggestedFollowUp: "Help me understand my day.",
      structuredCard: {
        title: "Gentle Reset Protocol",
        badge: "Supportive Reframe",
        summary: "Trade pressure for one restorative step before tonight's wind-down.",
        metrics: [
          { label: "Next Peak Window", value: "9:00 AM" },
          { label: "Recommended Reset", value: "5m breath + water" },
        ],
      },
    };
  }

  if (
    (lower.includes("more") ||
      lower.includes("how") ||
      lower.includes("why") ||
      lower.includes("yes")) &&
    (lastCompanionText.includes("morning") || lastCompanionText.includes("walk"))
  ) {
    return {
      id: `msg_${Date.now()}`,
      sender: "companion",
      timestamp: "Just now",
      text: `Tying a 10-minute reset directly to finishing lunch removes decision fatigue. ${topGoal ? `It also directly supports your goal to "${topGoal.toLowerCase()}".` : ""}`,
      suggestedFollowUp: "Help me understand my day.",
    };
  }

  if (
    lower.includes("goal") ||
    lower.includes("sleep") ||
    lower.includes("energy")
  ) {
    return {
      id: `msg_${Date.now()}`,
      sender: "companion",
      timestamp: "Just now",
      text: `Keeping ${state.memory.goals.length} active goals in view — starting with "${topGoal ?? "protecting morning focus"}". With estimated energy near ${score}/100, protecting tonight's wind-down sets up tomorrow cleanly.`,
      suggestedFollowUp: "What should I improve tomorrow?",
      structuredCard: {
        title: "Goal & Energy Alignment",
        badge: "Memory Context",
        summary: state.energy.aiObservation,
        metrics: [
          { label: "Active Goals", value: `${state.memory.goals.length}` },
          {
            label: "Sleep Contributor",
            value: state.energy.contributors[0]?.metric ?? "7h 42m",
          },
        ],
        actionLabel: "Explore Energy Intelligence",
        actionHref: "/energy",
      },
    };
  }

  return {
    id: `msg_${Date.now()}`,
    sender: "companion",
    timestamp: "Just now",
    text: `I'm here with you, ${state.user.firstName}. You're holding an estimated energy score of ${score}/100 with ${completedCount} of ${totalCount} habits completed today. Would you like to unpack a weekly pattern or pick one small shift?`,
    suggestedFollowUp: "Why am I struggling with consistency?",
  };
}

function summarizeEntriesForMock(
  entries: JournalEntry[],
  dateKey?: string
) {
  const scope = dateKey
    ? entries.filter((e) => e.dateKey === dateKey)
    : entries.slice(0, 2);

  if (scope.length === 0) {
    return {
      heading: dateKey ? `No entries logged on ${dateKey}` : "Your journal is ready",
      body: "Writing even two honest sentences helps surface gentle energy and mood patterns over time.",
      mood: "Quiet Day",
      energyAtTime: null as number | null,
      tags: [] as string[],
      entryCount: 0,
      generatedAt: new Date().toISOString(),
    };
  }

  const lead = scope[0];
  const uniqueTags = Array.from(new Set(scope.flatMap((e) => e.tags))).slice(0, 4);

  return {
    heading: dateKey ? `Summary for ${dateKey}` : "AI Daily Summary",
    body: `You felt primarily ${lead.mood.toLowerCase()} with an estimated energy level around ${lead.energyAtTime}/100. Themes that stood out: ${uniqueTags.join(", ") || "mindful pacing"}. ${lead.aiReflection ?? ""}`,
    mood: lead.mood,
    energyAtTime: lead.energyAtTime,
    tags: uniqueTags,
    entryCount: scope.length,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * LocalStorage-backed mock adapter implementing the identical AtomicaBackendClient
 * interface used by HttpAtomicaAdapter. Enables offline UI development and instant
 * drop-in migration once the cloud API is deployed.
 */
export const mockAtomicaAdapter: AtomicaBackendClient = {
  mode: "mock",

  auth: {
    async getSession() {
      const current = readLocalState();
      const session: AuthSession = {
        userId: current.user.id,
        email: current.user.email,
        authenticated: true,
      };
      return okResponse(session);
    },
    async signIn(req) {
      const current = readLocalState();
      const user = { ...current.user, email: req.email };
      writeLocalState({ ...current, user });
      return okResponse({
        session: { userId: user.id, email: user.email, authenticated: true },
        user,
      });
    },
    async signUp(req) {
      const current = readLocalState();
      const user = applyProfilePatch(current.user, {
        firstName: req.firstName,
        fullName: req.fullName,
        email: req.email,
      });
      writeLocalState({ ...current, user });
      return okResponse({
        session: { userId: user.id, email: user.email, authenticated: true },
        user,
      });
    },
    async signOut() {
      return okResponse({ signedOut: true });
    },
    async deleteAccount() {
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(STATE_STORAGE_KEY);
        } catch {
          // Ignore
        }
      }
      return okResponse({ deleted: true });
    },
  },

  profile: {
    async getProfile() {
      return okResponse(readLocalState().user);
    },
    async updateProfile(patch) {
      const valid = validateUpdateProfile(patch);
      const current = readLocalState();
      const user = applyProfilePatch(current.user, valid);
      writeLocalState({ ...current, user });
      return okResponse(user);
    },
    async updatePrivacy(patch) {
      const current = readLocalState();
      const privacy = { ...current.privacy, ...patch };
      writeLocalState({ ...current, privacy });
      return okResponse(privacy);
    },
    getThemePreference: readLocalTheme,
    async saveThemePreference({ theme }) {
      writeLocalTheme(theme);
    },
  },

  journal: {
    async listEntries(params) {
      const current = readLocalState();
      const q = params?.query?.trim().toLowerCase() ?? "";
      const items = current.journalEntries.filter((entry) => {
        const matchesMood =
          !params?.mood || params.mood === "All" || entry.mood === params.mood;
        const matchesDate = !params?.dateKey || entry.dateKey === params.dateKey;
        const matchesTag =
          !params?.tag || params.tag === "All" || entry.tags.includes(params.tag);
        const matchesQuery =
          !q ||
          entry.content.toLowerCase().includes(q) ||
          entry.mood.toLowerCase().includes(q) ||
          entry.tags.some((t) => t.toLowerCase().includes(q));
        return matchesMood && matchesDate && matchesTag && matchesQuery;
      });
      return okResponse({
        items,
        nextCursor: null,
        totalCount: items.length,
      });
    },
    async createEntry(request) {
      const valid = validateCreateJournalEntry(request);
      const current = readLocalState();
      const entry = createJournalEntryRecord(valid, current.energy.score);
      const journalEntries = [entry, ...current.journalEntries];
      writeLocalState({ ...current, journalEntries });
      return okResponse({
        entry,
        updatedSummary: summarizeEntriesForMock(journalEntries, valid.dateKey),
      });
    },
    async deleteEntry(entryId) {
      const current = readLocalState();
      const journalEntries = current.journalEntries.filter(
        (e) => e.id !== entryId
      );
      writeLocalState({ ...current, journalEntries });
      return okResponse({ deletedId: entryId });
    },
  },

  habits: {
    async listHabits() {
      return okResponse(readLocalState().habits);
    },
    async createHabit(request) {
      const valid = validateCreateHabit(request);
      const current = readLocalState();
      const created = createHabitRecord(valid);
      writeLocalState({ ...current, habits: [created, ...current.habits] });
      return okResponse(created);
    },
    async updateSettings(habitId, patch) {
      const valid = validateUpdateHabitSettings(patch);
      const current = readLocalState();
      const habits = current.habits.map((h) =>
        h.id === habitId ? { ...h, ...valid } : h
      );
      const updated = habits.find((h) => h.id === habitId);
      if (!updated) {
        throw normalizeUnknownError(new Error(`Habit ${habitId} not found.`));
      }
      writeLocalState({ ...current, habits });
      return okResponse(updated);
    },
    async toggleCompletion(habitId, request) {
      const current = readLocalState();
      const habits = current.habits.map((h) => {
        if (h.id !== habitId) return h;
        const completed = request.completed;
        const nextHistory = [...h.weeklyHistory];
        nextHistory[nextHistory.length - 1] = completed;
        const nextStreak = completed ? h.streak + 1 : Math.max(0, h.streak - 1);
        return {
          ...h,
          completed,
          completedMinutes: completed
            ? (request.completedMinutes ?? h.targetMinutes)
            : 0,
          streak: nextStreak,
          bestStreak: Math.max(h.bestStreak, nextStreak),
          weeklyHistory: nextHistory,
        };
      });

      const updatedHabit = habits.find((h) => h.id === habitId);
      if (!updatedHabit) {
        throw normalizeUnknownError(new Error(`Habit ${habitId} not found.`));
      }

      const newScore = computeUpdatedEnergyScore(
        habits,
        INITIAL_ATOMICA_STATE.energy.score
      );
      const newStatus =
        newScore >= 85
          ? "Vibrant Flow"
          : newScore >= 75
            ? "Steady Flow"
            : "Gentle Recovery";

      const completedCount = habits.filter((h) => h.completed).length;
      const pct = Math.round((completedCount / Math.max(1, habits.length)) * 100);
      const weeklyOverview = current.weeklyOverview.map((d, idx) =>
        idx === current.weeklyOverview.length - 1
          ? {
              ...d,
              energy: newScore,
              habitsPct: pct,
              completedHabits: completedCount,
              totalHabits: habits.length,
            }
          : d
      );

      const historyLog = updatedHabit.completed
        ? {
            id: `hh_${Date.now()}`,
            habitTitle: updatedHabit.title,
            kind: updatedHabit.kind,
            dateLabel: "Just now",
            status:
              updatedHabit.kind === "reduce"
                ? ("Avoided" as const)
                : ("Completed" as const),
            note: updatedHabit.cue,
          }
        : null;

      const habitHistory = historyLog
        ? [historyLog, ...current.habitHistory.slice(0, 11)]
        : current.habitHistory;

      writeLocalState({
        ...current,
        habits,
        habitHistory,
        weeklyOverview,
        energy: {
          ...current.energy,
          score: newScore,
          status: newStatus,
        },
      });

      return okResponse({
        habit: updatedHabit,
        historyLog,
        updatedEnergy: { score: newScore, status: newStatus },
        updatedWeeklyPoint: weeklyOverview[weeklyOverview.length - 1],
      });
    },
    async listHistory() {
      return okResponse(readLocalState().habitHistory);
    },
  },

  energy: {
    async getSnapshot() {
      return okResponse(readLocalState().energy);
    },
    async updateContributor(request) {
      const validScore = validateContributorScore(request.score);
      const current = readLocalState();
      const contributors = current.energy.contributors.map((c) => {
        if (c.id !== request.contributorId) return c;
        const deltaNum = Math.round((validScore - 70) * 0.45);
        return {
          ...c,
          score: validScore,
          impactDelta: `${deltaNum >= 0 ? "+" : ""}${deltaNum}%`,
          polarity:
            deltaNum > 3
              ? ("positive" as const)
              : deltaNum < -2
                ? ("drain" as const)
                : ("neutral" as const),
        };
      });
      const avg = Math.round(
        contributors.reduce((acc, c) => acc + c.score, 0) / contributors.length
      );
      const status =
        avg >= 85
          ? "Vibrant Flow"
          : avg >= 75
            ? "Steady Flow"
            : "Gentle Recovery";

      writeLocalState({
        ...current,
        energy: {
          ...current.energy,
          score: avg,
          status,
          contributors,
        },
      });

      return okResponse({
        score: avg,
        status,
        contributors,
        isIllustrativeEstimate: true,
      });
    },
    async getHistoricalTrend(params: GetEnergyHistoryParams) {
      const current = readLocalState();
      const history = current.energy.historicalTrend;
      const points =
        params.range === "7d"
          ? history.slice(-4)
          : params.range === "30d"
            ? [...EXTENDED_30D_FALLBACK, ...history]
            : history;
      return okResponse({ range: params.range, points });
    },
  },

  ai: {
    async sendMessage(request) {
      const valid = validateCompanionMessage(request);
      const current = readLocalState();
      const userMessage: ChatMessage = {
        id: `msg_${Date.now()}_u`,
        sender: "user",
        text: valid.text,
        timestamp: "Just now",
      };
      const withUser = {
        ...current,
        chatMessages: [...current.chatMessages, userMessage],
      };
      const companionMessage = buildSimulatedPreviewReply(valid.text, withUser);
      writeLocalState({
        ...withUser,
        chatMessages: [...withUser.chatMessages, companionMessage],
      });
      return okResponse({
        userMessage,
        companionMessage,
      });
    },
    async listMessages() {
      return okResponse(readLocalState().chatMessages);
    },
    async clearMessages() {
      const current = readLocalState();
      const messages: ChatMessage[] = [
        {
          id: `msg_reset_${Date.now()}`,
          sender: "companion",
          timestamp: "Just now",
          text: `Fresh space, ${current.user.firstName}. Whenever you're ready, tell me how your day feels or pick a starter below.`,
          suggestedFollowUp: "Help me understand my day.",
        },
      ];
      writeLocalState({ ...current, chatMessages: messages });
      return okResponse({ messages });
    },
    async getMemory() {
      return okResponse(readLocalState().memory);
    },
    async updateMemory(patch) {
      const current = readLocalState();
      const memory = { ...current.memory, ...patch };
      writeLocalState({ ...current, memory });
      return okResponse(memory);
    },
    async generateDailySummary(request) {
      const current = readLocalState();
      return okResponse(
        summarizeEntriesForMock(current.journalEntries, request.dateKey)
      );
    },
    async generateRecommendations() {
      const current = readLocalState();
      return okResponse({
        insight: current.insight,
        improvements: current.improvements,
      });
    },
    async respondToImprovement(request) {
      const current = readLocalState();
      const improvements = current.improvements.map((item) =>
        item.id === request.improvementId
          ? { ...item, status: request.status }
          : item
      );
      writeLocalState({ ...current, improvements });
      return okResponse(improvements);
    },
    async analyzeEnergyObservation(request) {
      return okResponse({
        observation: request.energy.aiObservation,
        generatedAt: new Date().toISOString(),
      });
    },
  },

  insights: {
    async getBundle() {
      const current = readLocalState();
      return okResponse({
        monthlyReflection:
          "Over the last four weeks, your consistency climbed gently from 61% to 79%. The biggest shift isn't doing more — it's protecting your quiet mornings and taking a brief walk before afternoon fatigue builds.",
        fourWeekLiftLabel: "+18% 4-week lift",
        weeklyOverview: current.weeklyOverview,
        monthlyConsistency: current.monthlyConsistency,
        energyCorrelations: current.energyCorrelations,
        improvementHistory: current.improvementHistory,
        patterns: current.patterns,
      });
    },
  },

  notifications: {
    async list() {
      const items = readLocalState().notifications;
      return okResponse({
        items,
        unreadCount: items.filter((n) => n.unread).length,
      });
    },
    async markAllRead() {
      const current = readLocalState();
      const notifications = current.notifications.map((n) => ({
        ...n,
        unread: false,
      }));
      writeLocalState({ ...current, notifications });
      return okResponse({ unreadCount: 0 });
    },
  },

  workspace: {
    async bootstrap() {
      return okResponse(readLocalState());
    },
    async exportAll() {
      return okResponse({
        exportedAt: new Date().toISOString(),
        schemaVersion: "1.0",
        workspace: readLocalState(),
      });
    },
    async reset() {
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(STATE_STORAGE_KEY);
        } catch {
          // Ignore
        }
      }
      return okResponse(INITIAL_ATOMICA_STATE);
    },
  },
};

export type MockBuildJournalHelper = (
  content: string,
  mood: MoodTag,
  energyAtTime: number,
  voiceCaptured?: boolean,
  tags?: string[]
) => JournalEntry;
