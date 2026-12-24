import { INITIAL_ATOMICA_STATE } from "@/data/mock-data";
import { getLocalDateKey } from "@/lib/date-utils";
import {
  applyProfilePatch,
  buildSimulatedPreviewReply,
  computeUpdatedEnergyScore,
  createHabitRecord,
  createJournalEntryRecord,
  getActiveImprovement,
} from "@/services/adapters/mock-atomica-adapter";
import type { CreateHabitRequest } from "@/types/api-contracts";
import type {
  AtomicaState,
  ChatMessage,
  Habit,
  JournalEntry,
  MoodTag,
  ThemePreference,
} from "@/types/atomica";

const STATE_STORAGE_KEY = "atomica-app-state-v2";
const THEME_STORAGE_KEY = "atomica-theme";

/**
 * Legacy compatibility facade re-exporting pure domain utilities and storage helpers.
 * New backend integrations should use `atomicaBackendClient` from `@/services/atomica-client`.
 */
export const atomicaService = {
  loadState(): AtomicaState {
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
  },

  saveState(state: AtomicaState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore
    }
  },

  resetState(): AtomicaState {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STATE_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    return INITIAL_ATOMICA_STATE;
  },

  loadThemePreference(): ThemePreference {
    if (typeof window === "undefined") return "light";
    try {
      const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (raw === "light" || raw === "dark" || raw === "system") return raw;
    } catch {
      // Ignore
    }
    return "light";
  },

  saveThemePreference(theme: ThemePreference): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  },
};

export { getActiveImprovement };
export const updateProfilePatch = applyProfilePatch;
export const computeUpdatedEnergy = computeUpdatedEnergyScore;

export function generateCompanionReply(
  userText: string,
  state: AtomicaState
): ChatMessage {
  return buildSimulatedPreviewReply(userText, state);
}

export function buildJournalEntry(
  content: string,
  mood: MoodTag,
  energyAtTime: number,
  voiceCaptured = false,
  tags: string[] = []
): JournalEntry {
  return createJournalEntryRecord(
    {
      content,
      mood,
      tags,
      voiceCaptured,
      dateKey: getLocalDateKey(),
      timezone: "UTC",
    },
    energyAtTime
  );
}

export function buildHabit(input: CreateHabitRequest): Habit {
  return createHabitRecord(input);
}
