import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.defaults import DEFAULT_MEMORY, DEFAULT_PRIVACY


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("usr"))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(256))
    first_name: Mapped[str] = mapped_column(String(80))
    full_name: Mapped[str] = mapped_column(String(160))
    gender: Mapped[str] = mapped_column(String(16), default="unspecified")
    role_or_focus: Mapped[str] = mapped_column(String(160), default="Building small, steady habits")
    companion_name: Mapped[str] = mapped_column(String(40), default="Aura")
    companion_tone: Mapped[str] = mapped_column(String(16), default="gentle")
    daily_reminder_time: Mapped[str] = mapped_column(String(5), default="08:30")
    evening_checkin_time: Mapped[str] = mapped_column(String(5), default="21:00")
    quiet_hours: Mapped[bool] = mapped_column(Boolean, default=True)
    weekly_digest: Mapped[bool] = mapped_column(Boolean, default=True)
    habit_nudges: Mapped[bool] = mapped_column(Boolean, default=True)
    theme: Mapped[str] = mapped_column(String(8), default="light")
    timezone: Mapped[str] = mapped_column(String(64), default="UTC")
    privacy: Mapped[dict] = mapped_column(JSON, default=lambda: dict(DEFAULT_PRIVACY))
    memory: Mapped[dict] = mapped_column(JSON, default=lambda: {k: (list(v) if isinstance(v, list) else v) for k, v in DEFAULT_MEMORY.items()})
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Habit(Base):
    __tablename__ = "habits"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("hab"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(80))
    cue: Mapped[str] = mapped_column(String(140))
    identity_tag: Mapped[str] = mapped_column(String(60))
    kind: Mapped[str] = mapped_column(String(10))
    category: Mapped[str] = mapped_column(String(16))
    time_of_day: Mapped[str] = mapped_column(String(10))
    frequency: Mapped[str] = mapped_column(String(12))
    target_label: Mapped[str] = mapped_column(String(40))
    target_minutes: Mapped[int] = mapped_column(Integer)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class HabitLog(Base):
    __tablename__ = "habit_logs"
    __table_args__ = (
        UniqueConstraint("habit_id", "date_key", name="uq_habit_day"),
        Index("ix_habitlog_user_date", "user_id", "date_key"),
    )
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("hh"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    habit_id: Mapped[str] = mapped_column(ForeignKey("habits.id", ondelete="CASCADE"))
    date_key: Mapped[str] = mapped_column(String(10))
    completed_minutes: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(12), default="Completed")
    note: Mapped[str] = mapped_column(String(200), default="")
    logged_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class JournalEntry(Base):
    __tablename__ = "journal_entries"
    __table_args__ = (Index("ix_journal_user_date", "user_id", "date_key"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("jrn"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    date_key: Mapped[str] = mapped_column(String(10))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    content: Mapped[str] = mapped_column(Text)
    mood: Mapped[str] = mapped_column(String(16))
    tags: Mapped[list] = mapped_column(JSON, default=list)
    energy_at_time: Mapped[int] = mapped_column(Integer, default=0)
    voice_captured: Mapped[bool] = mapped_column(Boolean, default=False)
    ai_reflection: Mapped[str] = mapped_column(Text, default="")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("msg"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    sender: Mapped[str] = mapped_column(String(10))
    text: Mapped[str] = mapped_column(Text)
    suggested_follow_up: Mapped[str | None] = mapped_column(String(200), nullable=True)
    card: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class Improvement(Base):
    __tablename__ = "improvements"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("imp"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    date_key: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(160))
    why_it_matters: Mapped[str] = mapped_column(Text)
    estimated_time: Mapped[str] = mapped_column(String(40))
    cue: Mapped[str] = mapped_column(String(160))
    expected_lift: Mapped[str] = mapped_column(String(80))
    two_minute_version: Mapped[str] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(10), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("not"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    read: Mapped[bool] = mapped_column(Boolean, default=False)


class EnergyOverride(Base):
    """Slider values the user set for a given day (contributor id -> 0..100)."""

    __tablename__ = "energy_overrides"
    __table_args__ = (UniqueConstraint("user_id", "date_key", name="uq_energy_user_day"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: new_id("eng"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    date_key: Mapped[str] = mapped_column(String(10))
    scores: Mapped[dict] = mapped_column(JSON, default=dict)
