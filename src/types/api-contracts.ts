import type {
  AtomicaState,
  BehavioralPattern,
  ChatMessage,
  CompanionInsight,
  DailyImprovement,
  EnergyContributor,
  EnergyCorrelationPoint,
  EnergyHistoryPoint,
  EnergySnapshot,
  Habit,
  HabitHistoryLog,
  ImprovementHistoryItem,
  JournalEntry,
  MonthlyConsistencyPoint,
  MoodTag,
  NotificationItem,
  PrivacyPreferences,
  ThemePreference,
  UserGender,
  UserMemoryProfile,
  UserProfile,
  WeeklyOverviewPoint,
} from "@/types/atomica";

// ============================================================================
// Standard API Envelope & Error Model
// ============================================================================

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT";

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  details?: Record<string, string>;
  requestId?: string;
  retryable?: boolean;
}

export interface ApiMeta {
  requestId?: string;
  timestamp: string;
  timezone?: string;
}

export interface ApiResponse<T> {
  ok: boolean;
  data: T | null;
  error: ApiErrorPayload | null;
  meta: ApiMeta;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  totalCount?: number;
}

// ============================================================================
// Authentication & Session Contracts
// ============================================================================

export interface AuthSession {
  userId: string;
  email: string;
  authenticated: boolean;
  expiresAt?: string;
}

export interface SignInRequest {
  email: string;
  password: string;
}

export interface SignUpRequest {
  firstName: string;
  fullName: string;
  email: string;
  password: string;
  timezone: string;
}

export interface AuthSessionResponse {
  session: AuthSession;
  user: UserProfile;
}

// ============================================================================
// Workspace Bootstrap & Portability Contracts
// ============================================================================

export interface BootstrapWorkspaceParams {
  timezone: string;
  dateKey: string;
}

export type BootstrapWorkspaceResponse = AtomicaState;

export interface WorkspaceExportResponse {
  exportedAt: string;
  schemaVersion: "1.0";
  workspace: AtomicaState;
}

// ============================================================================
// User Profile, Preferences & Privacy Contracts
// ============================================================================

export interface UpdateProfileRequest {
  firstName?: string;
  fullName?: string;
  gender?: UserGender;
  roleOrFocus?: string;
  companionName?: string;
  companionTone?: "gentle" | "structured";
  dailyReminderTime?: string;
  eveningCheckInTime?: string;
  quietHoursEnabled?: boolean;
  weeklyDigestEnabled?: boolean;
  habitNudgesEnabled?: boolean;
}

export type UpdatePrivacyRequest = Partial<PrivacyPreferences>;

export interface UpdateThemePreferenceRequest {
  theme: ThemePreference;
}

// ============================================================================
// Journal & Daily Activity Contracts
// ============================================================================

export interface ListJournalEntriesParams {
  dateKey?: string;
  mood?: MoodTag | "All";
  tag?: string;
  query?: string;
  cursor?: string;
  limit?: number;
}

export interface CreateJournalEntryRequest {
  content: string;
  mood: MoodTag;
  tags: string[];
  voiceCaptured?: boolean;
  /** Local client calendar date YYYY-MM-DD to preserve user timezone boundary */
  dateKey: string;
  timezone: string;
}

export interface CreateJournalEntryResponse {
  entry: JournalEntry;
  /** Optional updated summary produced asynchronously/synchronously by AI backend */
  updatedSummary?: JournalDailySummaryResponse;
}

export interface JournalDailySummaryRequest {
  dateKey?: string;
  timezone: string;
}

export interface JournalDailySummaryResponse {
  heading: string;
  body: string;
  mood: string;
  energyAtTime: number | null;
  tags: string[];
  entryCount: number;
  generatedAt: string;
}

// ============================================================================
// Habit Creation, Completion & History Contracts
// ============================================================================

export type CreateHabitRequest = Pick<
  Habit,
  | "title"
  | "cue"
  | "identityTag"
  | "kind"
  | "category"
  | "timeOfDay"
  | "frequency"
  | "targetLabel"
  | "targetMinutes"
>;

export type UpdateHabitSettingsRequest = Partial<
  Pick<Habit, "frequency" | "targetLabel" | "targetMinutes" | "cue">
>;

export interface ToggleHabitCompletionRequest {
  completed: boolean;
  dateKey: string;
  timezone: string;
  completedMinutes?: number;
}

export interface ToggleHabitCompletionResponse {
  habit: Habit;
  historyLog: HabitHistoryLog | null;
  updatedEnergy: Pick<EnergySnapshot, "score" | "status">;
  updatedWeeklyPoint: WeeklyOverviewPoint;
}

// ============================================================================
// Energy Intelligence Contracts
// ============================================================================

export interface GetEnergySnapshotParams {
  dateKey: string;
  timezone: string;
  trendRange?: "7d" | "14d" | "30d";
}

export interface UpdateEnergyContributorRequest {
  contributorId: EnergyContributor["id"];
  score: number;
  dateKey: string;
  timezone: string;
}

export interface UpdateEnergyContributorResponse {
  score: number;
  status: string;
  contributors: EnergyContributor[];
  isIllustrativeEstimate: boolean;
}

export interface GetEnergyHistoryParams {
  range: "7d" | "14d" | "30d";
  timezone: string;
}

export interface GetEnergyHistoryResponse {
  range: "7d" | "14d" | "30d";
  points: EnergyHistoryPoint[];
}

// ============================================================================
// AI Companion, Contextual Memory & Recommendation Contracts
// ============================================================================

export interface SendCompanionMessageRequest {
  text: string;
  timezone: string;
  dateKey: string;
  voiceCaptured?: boolean;
}

export interface SendCompanionMessageResponse {
  userMessage: ChatMessage;
  companionMessage: ChatMessage;
  memoryPatch?: Partial<UserMemoryProfile>;
}

export type UpdateUserMemoryRequest = Partial<UserMemoryProfile>;

export interface RespondToImprovementRequest {
  improvementId: string;
  status: "accepted" | "dismissed";
}

export interface GenerateRecommendationsResponse {
  insight: CompanionInsight;
  improvements: DailyImprovement[];
}

// ============================================================================
// Insights & Behavioural Analytics Contracts
// ============================================================================

export interface GetInsightsParams {
  timezone: string;
  window?: "4w" | "12w";
}

export interface InsightsBundleResponse {
  monthlyReflection: string;
  fourWeekLiftLabel: string;
  weeklyOverview: WeeklyOverviewPoint[];
  monthlyConsistency: MonthlyConsistencyPoint[];
  energyCorrelations: EnergyCorrelationPoint[];
  improvementHistory: ImprovementHistoryItem[];
  patterns: BehavioralPattern[];
}

// ============================================================================
// Notifications Contracts
// ============================================================================

export interface ListNotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
}
