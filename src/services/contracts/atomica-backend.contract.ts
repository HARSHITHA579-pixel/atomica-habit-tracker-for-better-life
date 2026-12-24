import type { AiOrchestrationService } from "@/services/ai/ai-orchestration.interface";
import type {
  ApiResponse,
  AuthSession,
  AuthSessionResponse,
  BootstrapWorkspaceParams,
  BootstrapWorkspaceResponse,
  CreateHabitRequest,
  CreateJournalEntryRequest,
  CreateJournalEntryResponse,
  GetEnergyHistoryParams,
  GetEnergyHistoryResponse,
  GetEnergySnapshotParams,
  GetInsightsParams,
  InsightsBundleResponse,
  ListJournalEntriesParams,
  ListNotificationsResponse,
  PaginatedResult,
  SignInRequest,
  SignUpRequest,
  ToggleHabitCompletionRequest,
  ToggleHabitCompletionResponse,
  UpdateEnergyContributorRequest,
  UpdateEnergyContributorResponse,
  UpdateHabitSettingsRequest,
  UpdatePrivacyRequest,
  UpdateProfileRequest,
  UpdateThemePreferenceRequest,
  WorkspaceExportResponse,
} from "@/types/api-contracts";
import type {
  AtomicaState,
  EnergySnapshot,
  Habit,
  HabitHistoryLog,
  JournalEntry,
  PrivacyPreferences,
  ThemePreference,
  UserProfile,
} from "@/types/atomica";

export interface AuthServiceContract {
  getSession(): Promise<ApiResponse<AuthSession | null>>;
  signIn(request: SignInRequest): Promise<ApiResponse<AuthSessionResponse>>;
  signUp(request: SignUpRequest): Promise<ApiResponse<AuthSessionResponse>>;
  signOut(): Promise<ApiResponse<{ signedOut: boolean }>>;
  deleteAccount(): Promise<ApiResponse<{ deleted: boolean }>>;
}

export interface ProfileServiceContract {
  getProfile(): Promise<ApiResponse<UserProfile>>;
  updateProfile(patch: UpdateProfileRequest): Promise<ApiResponse<UserProfile>>;
  updatePrivacy(
    patch: UpdatePrivacyRequest
  ): Promise<ApiResponse<PrivacyPreferences>>;
  getThemePreference(): ThemePreference;
  saveThemePreference(request: UpdateThemePreferenceRequest): Promise<void>;
}

export interface JournalServiceContract {
  listEntries(
    params?: ListJournalEntriesParams
  ): Promise<ApiResponse<PaginatedResult<JournalEntry>>>;
  createEntry(
    request: CreateJournalEntryRequest
  ): Promise<ApiResponse<CreateJournalEntryResponse>>;
  deleteEntry(entryId: string): Promise<ApiResponse<{ deletedId: string }>>;
}

export interface HabitsServiceContract {
  listHabits(): Promise<ApiResponse<Habit[]>>;
  createHabit(request: CreateHabitRequest): Promise<ApiResponse<Habit>>;
  updateSettings(
    habitId: string,
    patch: UpdateHabitSettingsRequest
  ): Promise<ApiResponse<Habit>>;
  toggleCompletion(
    habitId: string,
    request: ToggleHabitCompletionRequest
  ): Promise<ApiResponse<ToggleHabitCompletionResponse>>;
  listHistory(): Promise<ApiResponse<HabitHistoryLog[]>>;
}

export interface EnergyServiceContract {
  getSnapshot(
    params: GetEnergySnapshotParams
  ): Promise<ApiResponse<EnergySnapshot>>;
  updateContributor(
    request: UpdateEnergyContributorRequest
  ): Promise<ApiResponse<UpdateEnergyContributorResponse>>;
  getHistoricalTrend(
    params: GetEnergyHistoryParams
  ): Promise<ApiResponse<GetEnergyHistoryResponse>>;
}

export interface InsightsServiceContract {
  getBundle(
    params: GetInsightsParams
  ): Promise<ApiResponse<InsightsBundleResponse>>;
}

export interface NotificationsServiceContract {
  list(): Promise<ApiResponse<ListNotificationsResponse>>;
  markAllRead(): Promise<ApiResponse<{ unreadCount: number }>>;
}

export interface WorkspaceServiceContract {
  bootstrap(
    params: BootstrapWorkspaceParams
  ): Promise<ApiResponse<BootstrapWorkspaceResponse>>;
  exportAll(): Promise<ApiResponse<WorkspaceExportResponse>>;
  reset(): Promise<ApiResponse<AtomicaState>>;
}

/**
 * Unified backend client boundary shared by both MockAtomicaAdapter and HttpAtomicaAdapter.
 * UI components depend exclusively on AtomicaContext and these contracts, remaining
 * completely agnostic to underlying transport, storage, or cloud infrastructure.
 */
export interface AtomicaBackendClient {
  readonly mode: "mock" | "api";
  readonly auth: AuthServiceContract;
  readonly profile: ProfileServiceContract;
  readonly journal: JournalServiceContract;
  readonly habits: HabitsServiceContract;
  readonly energy: EnergyServiceContract;
  readonly ai: AiOrchestrationService;
  readonly insights: InsightsServiceContract;
  readonly notifications: NotificationsServiceContract;
  readonly workspace: WorkspaceServiceContract;
}
