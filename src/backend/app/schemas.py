"""Request bodies. camelCase on the wire (matches the TypeScript client), snake_case in Python."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

DATE_KEY = r"^\d{4}-\d{2}-\d{2}$"
TIME_24H = r"^([01]\d|2[0-3]):[0-5]\d$"
Mood = Literal["Calm", "Focused", "Energized", "Stretched", "Grateful", "Restless"]


class In(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore", str_strip_whitespace=True)


class SignUpIn(In):
    first_name: str = Field(min_length=1, max_length=80)
    full_name: str = Field(min_length=1, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    timezone: str = Field(default="UTC", max_length=64)


class SignInIn(In):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class UpdateProfileIn(In):
    first_name: str | None = Field(default=None, min_length=1, max_length=80)
    full_name: str | None = Field(default=None, min_length=1, max_length=160)
    gender: Literal["female", "male", "unspecified"] | None = None
    role_or_focus: str | None = Field(default=None, max_length=160)
    companion_name: str | None = Field(default=None, min_length=1, max_length=40)
    companion_tone: Literal["gentle", "structured"] | None = None
    daily_reminder_time: str | None = Field(default=None, pattern=TIME_24H)
    evening_check_in_time: str | None = Field(default=None, pattern=TIME_24H)
    quiet_hours_enabled: bool | None = None
    weekly_digest_enabled: bool | None = None
    habit_nudges_enabled: bool | None = None


class PrivacyIn(In):
    local_only_mode: bool | None = None
    blur_journal_previews: bool | None = None
    analytics_opt_in: bool | None = None


class ThemeIn(In):
    theme: Literal["dark", "light", "system"]


class CreateJournalIn(In):
    content: str = Field(min_length=1, max_length=5000)
    mood: Mood
    tags: list[str] = Field(default_factory=list, max_length=20)
    voice_captured: bool = False
    date_key: str = Field(pattern=DATE_KEY)
    timezone: str = Field(default="UTC", max_length=64)


class CreateHabitIn(In):
    title: str = Field(min_length=2, max_length=80)
    cue: str = Field(min_length=2, max_length=140)
    identity_tag: str = Field(default="Consistent Mover", max_length=60)
    kind: Literal["positive", "reduce"]
    category: Literal["vitality", "focus", "mindfulness", "recovery"]
    time_of_day: Literal["morning", "afternoon", "evening", "anytime"]
    frequency: Literal["Daily", "Weekdays", "5x / week", "3x / week"]
    target_label: str = Field(default="", max_length=40)
    target_minutes: int = Field(ge=1, le=480)


class UpdateHabitIn(In):
    frequency: Literal["Daily", "Weekdays", "5x / week", "3x / week"] | None = None
    target_label: str | None = Field(default=None, max_length=40)
    target_minutes: int | None = Field(default=None, ge=1, le=480)
    cue: str | None = Field(default=None, min_length=2, max_length=140)


class ToggleIn(In):
    completed: bool
    date_key: str = Field(pattern=DATE_KEY)
    timezone: str = Field(default="UTC", max_length=64)
    completed_minutes: int | None = Field(default=None, ge=0, le=1440)


class ContributorIn(In):
    score: float = Field(ge=0, le=100)
    date_key: str = Field(pattern=DATE_KEY)
    timezone: str = Field(default="UTC", max_length=64)


class CompanionIn(In):
    text: str = Field(min_length=1, max_length=2000)
    timezone: str = Field(default="UTC", max_length=64)
    date_key: str = Field(pattern=DATE_KEY)
    voice_captured: bool = False


class MemoryPatchIn(In):
    goals: list[str] | None = Field(default=None, max_length=20)
    preferences: list[str] | None = Field(default=None, max_length=20)
    recurring_patterns: list[str] | None = Field(default=None, max_length=20)
    remember_habits: bool | None = None
    remember_journal_themes: bool | None = None
    remember_energy_rhythm: bool | None = None


class ImprovementStatusIn(In):
    status: Literal["accepted", "dismissed"]


class JournalSummaryIn(In):
    date_key: str | None = Field(default=None, pattern=DATE_KEY)
    timezone: str = Field(default="UTC", max_length=64)


class TimezoneIn(In):
    timezone: str = Field(default="UTC", max_length=64)
