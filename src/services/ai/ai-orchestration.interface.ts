import type {
  ApiResponse,
  AuthSession,
  CreateJournalEntryRequest,
  GenerateRecommendationsResponse,
  JournalDailySummaryRequest,
  JournalDailySummaryResponse,
  RespondToImprovementRequest,
  SendCompanionMessageRequest,
  SendCompanionMessageResponse,
  UpdateUserMemoryRequest,
} from "@/types/api-contracts";
import type {
  ChatMessage,
  DailyImprovement,
  EnergySnapshot,
  Habit,
  JournalEntry,
  UserMemoryProfile,
} from "@/types/atomica";

export interface AiCompanionTurnContext {
  auth?: AuthSession | null;
  firstName: string;
  companionName: string;
  companionTone: "gentle" | "structured";
  energyScore: number;
  energyObservation: string;
  sleepMetric: string;
  habits: Pick<Habit, "id" | "title" | "completed" | "targetLabel" | "kind">[];
  latestJournalMood?: JournalEntry["mood"];
  memory: UserMemoryProfile;
  improvements: DailyImprovement[];
  recentMessages: ChatMessage[];
}

export interface EnergyObservationRequest {
  energy: EnergySnapshot;
  timezone: string;
}

export interface EnergyObservationResponse {
  observation: string;
  generatedAt: string;
}

/**
 * Decoupled AI Orchestration port.
 * Frontend components never prompt models, call LLM SDKs, or store model keys directly;
 * all AI synthesis, memory updates, and coaching pass through this contract.
 */
export interface AiOrchestrationService {
  sendMessage(
    request: SendCompanionMessageRequest
  ): Promise<ApiResponse<SendCompanionMessageResponse>>;

  listMessages(): Promise<ApiResponse<ChatMessage[]>>;

  clearMessages(): Promise<ApiResponse<{ messages: ChatMessage[] }>>;

  getMemory(): Promise<ApiResponse<UserMemoryProfile>>;

  updateMemory(
    patch: UpdateUserMemoryRequest
  ): Promise<ApiResponse<UserMemoryProfile>>;

  generateDailySummary(
    request: JournalDailySummaryRequest
  ): Promise<ApiResponse<JournalDailySummaryResponse>>;

  generateRecommendations(timezone: string): Promise<
    ApiResponse<GenerateRecommendationsResponse>
  >;

  respondToImprovement(
    request: RespondToImprovementRequest
  ): Promise<ApiResponse<DailyImprovement[]>>;

  analyzeEnergyObservation(
    request: EnergyObservationRequest
  ): Promise<ApiResponse<EnergyObservationResponse>>;
}

export type JournalAiReflectionInput = Pick<
  CreateJournalEntryRequest,
  "content" | "mood" | "tags" | "voiceCaptured"
>;
