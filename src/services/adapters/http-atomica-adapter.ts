import { getUserTimeZone } from "@/lib/date-utils";
import {
  validateCompanionMessage,
  validateContributorScore,
  validateCreateHabit,
  validateCreateJournalEntry,
  validateUpdateHabitSettings,
  validateUpdateProfile,
} from "@/lib/validation/schemas";
import { apiRequest } from "@/services/api-client";
import type { AtomicaBackendClient } from "@/services/contracts/atomica-backend.contract";
import type {
  AuthSession,
  AuthSessionResponse,
  BootstrapWorkspaceResponse,
  CreateJournalEntryResponse,
  GenerateRecommendationsResponse,
  GetEnergyHistoryResponse,
  InsightsBundleResponse,
  JournalDailySummaryResponse,
  ListNotificationsResponse,
  PaginatedResult,
  SendCompanionMessageResponse,
  ToggleHabitCompletionResponse,
  UpdateEnergyContributorResponse,
  WorkspaceExportResponse,
} from "@/types/api-contracts";
import type {
  AtomicaState,
  ChatMessage,
  DailyImprovement,
  EnergySnapshot,
  Habit,
  HabitHistoryLog,
  JournalEntry,
  PrivacyPreferences,
  ThemePreference,
  UserMemoryProfile,
  UserProfile,
} from "@/types/atomica";

const THEME_STORAGE_KEY = "atomica-theme";

function loadLocalThemeFallback(): ThemePreference {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // Ignore storage read errors
  }
  return "light";
}

function saveLocalThemeFallback(theme: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Cloud-agnostic REST API adapter implementing AtomicaBackendClient.
 * Activates automatically when NEXT_PUBLIC_ATOMICA_DATA_MODE=api and
 * NEXT_PUBLIC_ATOMICA_API_BASE_URL is configured.
 */
export const httpAtomicaAdapter: AtomicaBackendClient = {
  mode: "api",

  auth: {
    getSession: () => apiRequest<AuthSession | null>("/v1/auth/session"),
    signIn: (body) =>
      apiRequest<AuthSessionResponse>("/v1/auth/signin", {
        method: "POST",
        body,
      }),
    signUp: (body) =>
      apiRequest<AuthSessionResponse>("/v1/auth/signup", {
        method: "POST",
        body,
      }),
    signOut: () =>
      apiRequest<{ signedOut: boolean }>("/v1/auth/signout", {
        method: "POST",
      }),
    deleteAccount: () =>
      apiRequest<{ deleted: boolean }>("/v1/account", {
        method: "DELETE",
      }),
  },

  profile: {
    getProfile: () => apiRequest<UserProfile>("/v1/profile"),
    updateProfile: (patch) =>
      apiRequest<UserProfile>("/v1/profile", {
        method: "PATCH",
        body: validateUpdateProfile(patch),
      }),
    updatePrivacy: (patch) =>
      apiRequest<PrivacyPreferences>("/v1/profile/privacy", {
        method: "PATCH",
        body: patch,
      }),
    getThemePreference: loadLocalThemeFallback,
    async saveThemePreference({ theme }) {
      saveLocalThemeFallback(theme);
      await apiRequest<{ theme: ThemePreference }>("/v1/profile/theme", {
        method: "PUT",
        body: { theme },
      });
    },
  },

  journal: {
    listEntries: (params) =>
      apiRequest<PaginatedResult<JournalEntry>>("/v1/journal/entries", {
        query: {
          dateKey: params?.dateKey,
          mood: params?.mood,
          tag: params?.tag,
          query: params?.query,
          cursor: params?.cursor,
          limit: params?.limit,
        },
      }),
    createEntry: (request) =>
      apiRequest<CreateJournalEntryResponse>("/v1/journal/entries", {
        method: "POST",
        body: validateCreateJournalEntry(request),
      }),
    deleteEntry: (entryId) =>
      apiRequest<{ deletedId: string }>(`/v1/journal/entries/${entryId}`, {
        method: "DELETE",
      }),
  },

  habits: {
    listHabits: () => apiRequest<Habit[]>("/v1/habits"),
    createHabit: (request) =>
      apiRequest<Habit>("/v1/habits", {
        method: "POST",
        body: validateCreateHabit(request),
      }),
    updateSettings: (habitId, patch) =>
      apiRequest<Habit>(`/v1/habits/${habitId}`, {
        method: "PATCH",
        body: validateUpdateHabitSettings(patch),
      }),
    toggleCompletion: (habitId, request) =>
      apiRequest<ToggleHabitCompletionResponse>(
        `/v1/habits/${habitId}/toggle`,
        {
          method: "POST",
          body: request,
        }
      ),
    listHistory: () => apiRequest<HabitHistoryLog[]>("/v1/habits/history"),
  },

  energy: {
    getSnapshot: (params) =>
      apiRequest<EnergySnapshot>("/v1/energy", {
        query: {
          dateKey: params.dateKey,
          timezone: params.timezone,
          trendRange: params.trendRange,
        },
      }),
    updateContributor: (request) =>
      apiRequest<UpdateEnergyContributorResponse>(
        `/v1/energy/contributors/${request.contributorId}`,
        {
          method: "PATCH",
          body: {
            score: validateContributorScore(request.score),
            dateKey: request.dateKey,
            timezone: request.timezone,
          },
        }
      ),
    getHistoricalTrend: (params) =>
      apiRequest<GetEnergyHistoryResponse>("/v1/energy/history", {
        query: {
          range: params.range,
          timezone: params.timezone,
        },
      }),
  },

  ai: {
    sendMessage: (request) =>
      apiRequest<SendCompanionMessageResponse>("/v1/ai/companion/messages", {
        method: "POST",
        body: validateCompanionMessage(request),
        // Replies can take up to 90s when the model is cold
        timeoutMs: 100000,
      }),
    listMessages: () =>
      apiRequest<ChatMessage[]>("/v1/ai/companion/messages"),
    clearMessages: () =>
      apiRequest<{ messages: ChatMessage[] }>("/v1/ai/companion/messages", {
        method: "DELETE",
      }),
    getMemory: () => apiRequest<UserMemoryProfile>("/v1/ai/memory"),
    updateMemory: (patch) =>
      apiRequest<UserMemoryProfile>("/v1/ai/memory", {
        method: "PATCH",
        body: patch,
      }),
    generateDailySummary: (request) =>
      apiRequest<JournalDailySummaryResponse>("/v1/ai/journal-summary", {
        method: "POST",
        body: request,
      }),
    generateRecommendations: (timezone = getUserTimeZone()) =>
      apiRequest<GenerateRecommendationsResponse>("/v1/ai/recommendations", {
        method: "POST",
        body: { timezone },
      }),
    respondToImprovement: (request) =>
      apiRequest<DailyImprovement[]>(
        `/v1/ai/recommendations/${request.improvementId}`,
        {
          method: "PATCH",
          body: { status: request.status },
        }
      ),
    analyzeEnergyObservation: (request) =>
      apiRequest("/v1/ai/energy-observation", {
        method: "POST",
        body: request,
      }),
  },

  insights: {
    getBundle: (params) =>
      apiRequest<InsightsBundleResponse>("/v1/insights", {
        query: {
          timezone: params.timezone,
          window: params.window,
        },
      }),
  },

  notifications: {
    list: () => apiRequest<ListNotificationsResponse>("/v1/notifications"),
    markAllRead: () =>
      apiRequest<{ unreadCount: number }>("/v1/notifications/read-all", {
        method: "POST",
      }),
  },

  workspace: {
    bootstrap: (params) =>
      apiRequest<BootstrapWorkspaceResponse>("/v1/workspace/bootstrap", {
        query: {
          timezone: params.timezone,
          dateKey: params.dateKey,
        },
      }),
    exportAll: () =>
      apiRequest<WorkspaceExportResponse>("/v1/workspace/export"),
    reset: () =>
      apiRequest<AtomicaState>("/v1/workspace/reset", {
        method: "POST",
      }),
  },
};
