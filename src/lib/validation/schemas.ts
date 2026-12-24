import { isValidDateKey } from "@/lib/date-utils";
import type {
  CreateHabitRequest,
  CreateJournalEntryRequest,
  SendCompanionMessageRequest,
  UpdateHabitSettingsRequest,
  UpdateProfileRequest,
} from "@/types/api-contracts";
import type { MoodTag } from "@/types/atomica";

const VALID_MOODS: ReadonlySet<MoodTag> = new Set([
  "Calm",
  "Focused",
  "Energized",
  "Stretched",
  "Grateful",
  "Restless",
]);

const VALID_GENDERS = new Set(["female", "male", "unspecified"]);
const VALID_TONES = new Set(["gentle", "structured"]);
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export class ContractValidationError extends Error {
  readonly details: Record<string, string>;

  constructor(message: string, details: Record<string, string> = {}) {
    super(message);
    this.name = "ContractValidationError";
    this.details = details;
  }
}

export function validateCreateJournalEntry(
  input: CreateJournalEntryRequest
): CreateJournalEntryRequest {
  const details: Record<string, string> = {};
  const trimmed = input.content.trim();
  if (!trimmed) {
    details.content = "Journal entry content cannot be empty.";
  } else if (trimmed.length > 5000) {
    details.content = "Journal entry cannot exceed 5,000 characters.";
  }

  if (!VALID_MOODS.has(input.mood)) {
    details.mood = "Unsupported mood value.";
  }

  if (!isValidDateKey(input.dateKey)) {
    details.dateKey = "Expected dateKey in YYYY-MM-DD format.";
  }

  if (Object.keys(details).length > 0) {
    throw new ContractValidationError("Invalid journal entry payload.", details);
  }

  const sanitizedTags = Array.from(
    new Set(
      input.tags
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && t.length <= 32)
    )
  ).slice(0, 8);

  return {
    ...input,
    content: trimmed,
    tags: sanitizedTags,
  };
}

export function validateCreateHabit(
  input: CreateHabitRequest
): CreateHabitRequest {
  const details: Record<string, string> = {};
  const title = input.title.trim();
  const cue = input.cue.trim();

  if (title.length < 2 || title.length > 80) {
    details.title = "Habit title must be between 2 and 80 characters.";
  }
  if (cue.length < 2 || cue.length > 140) {
    details.cue = "Habit cue must be between 2 and 140 characters.";
  }
  if (!Number.isFinite(input.targetMinutes) || input.targetMinutes < 1 || input.targetMinutes > 480) {
    details.targetMinutes = "Target minutes must be between 1 and 480.";
  }

  if (Object.keys(details).length > 0) {
    throw new ContractValidationError("Invalid habit payload.", details);
  }

  return {
    ...input,
    title,
    cue,
    identityTag: input.identityTag.trim() || "Consistent Mover",
    targetLabel: input.targetLabel.trim() || `${input.targetMinutes} min`,
  };
}

export function validateUpdateHabitSettings(
  patch: UpdateHabitSettingsRequest
): UpdateHabitSettingsRequest {
  const details: Record<string, string> = {};
  if (patch.cue !== undefined && patch.cue.trim().length < 2) {
    details.cue = "Cue must be at least 2 characters.";
  }
  if (
    patch.targetMinutes !== undefined &&
    (!Number.isFinite(patch.targetMinutes) ||
      patch.targetMinutes < 1 ||
      patch.targetMinutes > 480)
  ) {
    details.targetMinutes = "Target minutes must be between 1 and 480.";
  }
  if (Object.keys(details).length > 0) {
    throw new ContractValidationError("Invalid habit settings update.", details);
  }
  return {
    ...patch,
    ...(patch.cue !== undefined ? { cue: patch.cue.trim() } : {}),
    ...(patch.targetLabel !== undefined
      ? { targetLabel: patch.targetLabel.trim() }
      : {}),
  };
}

export function validateUpdateProfile(
  patch: UpdateProfileRequest
): UpdateProfileRequest {
  const details: Record<string, string> = {};

  if (patch.firstName !== undefined && !patch.firstName.trim()) {
    details.firstName = "First name cannot be blank.";
  }
  if (patch.fullName !== undefined && !patch.fullName.trim()) {
    details.fullName = "Full name cannot be blank.";
  }
  if (patch.gender !== undefined && !VALID_GENDERS.has(patch.gender)) {
    details.gender = "Invalid gender preference.";
  }
  if (patch.companionTone !== undefined && !VALID_TONES.has(patch.companionTone)) {
    details.companionTone = "Invalid companion communication tone.";
  }
  if (
    patch.dailyReminderTime !== undefined &&
    !TIME_24H_REGEX.test(patch.dailyReminderTime)
  ) {
    details.dailyReminderTime = "Expected HH:MM 24-hour time.";
  }
  if (
    patch.eveningCheckInTime !== undefined &&
    !TIME_24H_REGEX.test(patch.eveningCheckInTime)
  ) {
    details.eveningCheckInTime = "Expected HH:MM 24-hour time.";
  }

  if (Object.keys(details).length > 0) {
    throw new ContractValidationError("Invalid profile update.", details);
  }

  return patch;
}

export function validateContributorScore(score: number): number {
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new ContractValidationError("Energy contributor score must be 0–100.", {
      score: "Must be between 0 and 100.",
    });
  }
  return Math.round(score);
}

export function validateCompanionMessage(
  input: SendCompanionMessageRequest
): SendCompanionMessageRequest {
  const text = input.text.trim();
  if (!text) {
    throw new ContractValidationError("Message cannot be empty.", {
      text: "Please enter a message.",
    });
  }
  if (text.length > 2000) {
    throw new ContractValidationError("Message exceeds maximum length.", {
      text: "Messages are limited to 2,000 characters.",
    });
  }
  return {
    ...input,
    text,
  };
}
