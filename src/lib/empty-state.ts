import type { AtomicaState } from "@/types/atomica";

/**
 * Blank initial workspace baseline used in API mode before authentication
 * and bootstrap complete, or after sign-out / 401 expiry, ensuring zero demo
 * fixture data ("Maya Lin") ever flashes on screen.
 */
export const EMPTY_ATOMICA_STATE: AtomicaState = {
  user: {
    id: "",
    firstName: "",
    fullName: "",
    email: "",
    gender: "unspecified",
    roleOrFocus: "",
    initials: "",
    streakDays: 0,
    compoundingScore: "+0.0%",
    companionName: "Aura",
    companionTone: "gentle",
    dailyReminderTime: "08:30",
    eveningCheckInTime: "21:00",
    quietHoursEnabled: true,
    weeklyDigestEnabled: true,
    habitNudgesEnabled: true,
  },
  memory: {
    goals: [],
    preferences: [],
    recurringPatterns: [],
    rememberHabits: true,
    rememberJournalThemes: true,
    rememberEnergyRhythm: true,
  },
  privacy: {
    localOnlyMode: false,
    blurJournalPreviews: false,
    analyticsOptIn: false,
  },
  energy: {
    score: 0,
    status: "Steady Flow",
    summary: "",
    peakWindow: "",
    aiObservation: "",
    hourly: [],
    contributors: [],
    phases: [],
    factors: [],
    historicalTrend: [],
  },
  habits: [],
  habitHistory: [],
  journalEntries: [],
  insight: {
    id: "",
    headline: "",
    observation: "",
    confidenceLabel: "",
    relatedPrompt: "",
  },
  improvements: [],
  weeklyOverview: [],
  monthlyConsistency: [],
  energyCorrelations: [],
  improvementHistory: [],
  patterns: [],
  chatMessages: [],
  notifications: [],
};
