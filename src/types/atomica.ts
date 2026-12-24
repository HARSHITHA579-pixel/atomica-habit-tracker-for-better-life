export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";
export type UserGender = "female" | "male" | "unspecified";

export type TimeOfDayBucket = "morning" | "afternoon" | "evening" | "anytime";

export type MoodTag = "Calm" | "Focused" | "Energized" | "Stretched" | "Grateful" | "Restless";

export type HabitKind = "positive" | "reduce";
export type HabitFrequency = "Daily" | "Weekdays" | "5x / week" | "3x / week";

export interface UserMemoryProfile {
  goals: string[];
  preferences: string[];
  recurringPatterns: string[];
  rememberHabits: boolean;
  rememberJournalThemes: boolean;
  rememberEnergyRhythm: boolean;
}

export interface PrivacyPreferences {
  localOnlyMode: boolean;
  blurJournalPreviews: boolean;
  analyticsOptIn: boolean;
}

export interface UserProfile {
  id: string;
  firstName: string;
  fullName: string;
  email: string;
  gender?: UserGender;
  roleOrFocus: string;
  initials: string;
  streakDays: number;
  compoundingScore: string;
  companionName: string;
  companionTone: "gentle" | "structured";
  dailyReminderTime: string;
  eveningCheckInTime: string;
  quietHoursEnabled: boolean;
  weeklyDigestEnabled: boolean;
  habitNudgesEnabled: boolean;
}

export interface EnergyContributor {
  id: "sleep" | "work" | "exercise" | "rest";
  label: string;
  metric: string;
  detail: string;
  score: number; // 0-100 illustrative estimate contribution
  impactDelta: string;
  polarity: "positive" | "neutral" | "drain";
}

export interface EnergyFactorItem {
  id: string;
  label: string;
  detail: string;
  impact: string;
  kind: "positive" | "negative";
  category: "Sleep" | "Workload" | "Activity" | "Recovery";
}

export interface EnergyPhaseBreakdown {
  phase: "Morning" | "Afternoon" | "Evening";
  window: string;
  score: number;
  status: string;
  note: string;
}

export interface EnergyHistoryPoint {
  date: string;
  score: number;
  sleepHours: number;
  recovery: number;
}

export interface EnergyHourlyPoint {
  time: string;
  energy: number;
  baseline: number;
  note?: string;
}

export interface EnergySnapshot {
  score: number;
  status: string;
  summary: string;
  peakWindow: string;
  aiObservation: string;
  hourly: EnergyHourlyPoint[];
  contributors: EnergyContributor[];
  phases: EnergyPhaseBreakdown[];
  factors: EnergyFactorItem[];
  historicalTrend: EnergyHistoryPoint[];
}

export interface Habit {
  id: string;
  title: string;
  cue: string; // Atomic Habits cue or friction note
  identityTag: string;
  kind: HabitKind;
  category: "vitality" | "focus" | "mindfulness" | "recovery";
  timeOfDay: TimeOfDayBucket;
  frequency: HabitFrequency;
  targetLabel: string; // e.g., "10 min" or "Max 15 min"
  targetMinutes: number;
  completedMinutes: number;
  completed: boolean;
  streak: number;
  bestStreak: number;
  weeklyHistory: boolean[]; // 7 days (Mon -> Sun)
}

export interface HabitHistoryLog {
  id: string;
  habitTitle: string;
  kind: HabitKind;
  dateLabel: string;
  status: "Completed" | "Avoided" | "Partial" | "Skipped";
  note: string;
}

export interface JournalEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD for calendar filtering
  createdAt: string; // ISO string
  displayTime: string;
  content: string;
  mood: MoodTag;
  tags: string[];
  energyAtTime: number;
  voiceCaptured?: boolean;
  aiReflection?: string;
}

export interface CompanionInsight {
  id: string;
  headline: string;
  observation: string;
  confidenceLabel: string;
  relatedPrompt: string;
}

export interface DailyImprovement {
  id: string;
  title: string;
  whyItMatters: string;
  estimatedTime: string;
  cue: string;
  expectedLift: string;
  twoMinuteVersion: string;
  status: "pending" | "accepted" | "dismissed";
}

export interface WeeklyOverviewPoint {
  day: string;
  energy: number;
  habitsPct: number;
  completedHabits: number;
  totalHabits: number;
  focusHours: number;
}

export interface MonthlyConsistencyPoint {
  week: string;
  consistencyPct: number;
  avgEnergy: number;
  calmDays: number;
}

export interface EnergyCorrelationPoint {
  label: string;
  sleepEnergy: number;
  movementEnergy: number;
  lateScreenEnergy: number;
}

export interface ImprovementHistoryItem {
  id: string;
  date: string;
  change: string;
  outcome: string;
  status: "Sustained" | "Experimenting" | "Adjusted";
}

export interface BehavioralPattern {
  id: string;
  title: string;
  correlation: string;
  description: string;
  impact: "positive" | "attention";
  category: "Sleep" | "Focus" | "Movement" | "Recovery";
  cadence: string;
}

export interface StructuredChatInsight {
  title: string;
  badge: string;
  summary: string;
  metrics: { label: string; value: string }[];
  actionLabel?: string;
  actionHref?: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "companion";
  text: string;
  timestamp: string;
  suggestedFollowUp?: string;
  structuredCard?: StructuredChatInsight;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timeAgo: string;
  unread: boolean;
  kind: "insight" | "habit" | "energy";
}

export interface AtomicaState {
  user: UserProfile;
  memory: UserMemoryProfile;
  privacy: PrivacyPreferences;
  energy: EnergySnapshot;
  habits: Habit[];
  habitHistory: HabitHistoryLog[];
  journalEntries: JournalEntry[];
  insight: CompanionInsight;
  improvements: DailyImprovement[];
  weeklyOverview: WeeklyOverviewPoint[];
  monthlyConsistency: MonthlyConsistencyPoint[];
  energyCorrelations: EnergyCorrelationPoint[];
  improvementHistory: ImprovementHistoryItem[];
  patterns: BehavioralPattern[];
  chatMessages: ChatMessage[];
  notifications: NotificationItem[];
}
