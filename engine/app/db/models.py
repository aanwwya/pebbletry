from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import UTCDateTime, utcnow


def new_id() -> str:
    return str(uuid.uuid4())


class CardStatus(StrEnum):
    NEW = "new"
    KNOWN = "known"
    NEEDS_REVISION = "needs_revision"


class Rating(StrEnum):
    KNOWN = "known"
    AGAIN = "again"


class SessionStatus(StrEnum):
    ACTIVE = "active"
    COMPLETED = "completed"


class MaterialStatus(StrEnum):
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class FlagReason(StrEnum):
    ANSWER_WRONG = "answer_wrong"
    EXCERPT_UNSUPPORTED = "excerpt_unsupported"


class Account(Base):
    __tablename__ = "accounts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    auth_subject: Mapped[str | None] = mapped_column(String(191), unique=True, nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC")
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    consents: Mapped[list[Consent]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    decks: Mapped[list[Deck]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    material_requests: Mapped[list[MaterialRequest]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    revision_sessions: Mapped[list[RevisionSession]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    revision_events: Mapped[list[RevisionEvent]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    flags: Mapped[list[CardFlag]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    pomodoro_sessions: Mapped[list[PomodoroSession]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )
    generation_attempts: Mapped[list[GenerationAttempt]] = relationship(
        back_populates="account", cascade="all, delete-orphan", passive_deletes=True
    )


class Consent(Base):
    __tablename__ = "consents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    age_18_plus: Mapped[bool] = mapped_column(Boolean)
    third_party_processing: Mapped[bool] = mapped_column(Boolean)
    data_storage: Mapped[bool] = mapped_column(Boolean)
    policy_version: Mapped[str] = mapped_column(String(32))
    accepted_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    account: Mapped[Account] = relationship(back_populates="consents")


class MaterialRequest(Base):
    __tablename__ = "material_requests"
    __table_args__ = (UniqueConstraint("account_id", "idempotency_key", name="uq_material_account_key"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    idempotency_key: Mapped[str] = mapped_column(String(100))
    title: Mapped[str] = mapped_column(String(120))
    pasted_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    document_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    document_storage_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    document_content_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    document_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_text: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default=MaterialStatus.PROCESSING.value)
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    account: Mapped[Account] = relationship(back_populates="material_requests")
    deck: Mapped[Deck | None] = relationship(
        back_populates="material_request", cascade="all, delete-orphan", passive_deletes=True
    )


class Deck(Base):
    __tablename__ = "decks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    material_request_id: Mapped[str] = mapped_column(
        ForeignKey("material_requests.id", ondelete="CASCADE"), unique=True
    )
    title: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    account: Mapped[Account] = relationship(back_populates="decks")
    material_request: Mapped[MaterialRequest] = relationship(back_populates="deck")
    cards: Mapped[list[Card]] = relationship(
        back_populates="deck",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="Card.order_index",
    )
    revision_sessions: Mapped[list[RevisionSession]] = relationship(
        back_populates="deck", cascade="all, delete-orphan", passive_deletes=True
    )


class Card(Base):
    __tablename__ = "cards"
    __table_args__ = (UniqueConstraint("deck_id", "order_index", name="uq_card_deck_order"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    deck_id: Mapped[str] = mapped_column(ForeignKey("decks.id", ondelete="CASCADE"), index=True)
    order_index: Mapped[int] = mapped_column(Integer)
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
    source_excerpt: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(24), default=CardStatus.NEW.value)
    last_rated_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    deck: Mapped[Deck] = relationship(back_populates="cards")
    flags: Mapped[list[CardFlag]] = relationship(
        back_populates="card", cascade="all, delete-orphan", passive_deletes=True
    )
    revision_events: Mapped[list[RevisionEvent]] = relationship(
        back_populates="card", cascade="all, delete-orphan", passive_deletes=True
    )


class CardFlag(Base):
    __tablename__ = "card_flags"
    __table_args__ = (UniqueConstraint("card_id", "account_id", name="uq_flag_card_account"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    card_id: Mapped[str] = mapped_column(ForeignKey("cards.id", ondelete="CASCADE"), index=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    reason: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    card: Mapped[Card] = relationship(back_populates="flags")
    account: Mapped[Account] = relationship(back_populates="flags")


class RevisionSession(Base):
    __tablename__ = "revision_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    deck_id: Mapped[str] = mapped_column(ForeignKey("decks.id", ondelete="CASCADE"), index=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    queue: Mapped[list[str]] = mapped_column(JSON)
    current_index: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default=SessionStatus.ACTIVE.value)
    started_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    deck: Mapped[Deck] = relationship(back_populates="revision_sessions")
    account: Mapped[Account] = relationship(back_populates="revision_sessions")
    events: Mapped[list[RevisionEvent]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="RevisionEvent.created_at",
    )


class RevisionEvent(Base):
    __tablename__ = "revision_events"
    __table_args__ = (UniqueConstraint("session_id", "client_event_id", name="uq_event_session_client"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    session_id: Mapped[str] = mapped_column(ForeignKey("revision_sessions.id", ondelete="CASCADE"), index=True)
    deck_id: Mapped[str] = mapped_column(ForeignKey("decks.id", ondelete="CASCADE"), index=True)
    card_id: Mapped[str] = mapped_column(ForeignKey("cards.id", ondelete="CASCADE"), index=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    rating: Mapped[str] = mapped_column(String(16))
    pass_number: Mapped[int] = mapped_column(Integer)
    client_event_id: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    session: Mapped[RevisionSession] = relationship(back_populates="events")
    card: Mapped[Card] = relationship(back_populates="revision_events")
    account: Mapped[Account] = relationship(back_populates="revision_events")


class PomodoroSession(Base):
    __tablename__ = "pomodoro_sessions"
    __table_args__ = (UniqueConstraint("account_id", "client_session_id", name="uq_pomodoro_account_client"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    client_session_id: Mapped[str] = mapped_column(String(64))
    started_at: Mapped[datetime] = mapped_column(UTCDateTime)
    completed_at: Mapped[datetime] = mapped_column(UTCDateTime)
    focus_seconds: Mapped[int] = mapped_column(Integer, default=1500)
    break_seconds: Mapped[int] = mapped_column(Integer, default=300)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    account: Mapped[Account] = relationship(back_populates="pomodoro_sessions")


class GenerationAttempt(Base):
    __tablename__ = "generation_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    material_request_id: Mapped[str | None] = mapped_column(
        ForeignKey("material_requests.id", ondelete="SET NULL"), nullable=True, index=True
    )
    mode: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20))
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    cards_generated: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    account: Mapped[Account] = relationship(back_populates="generation_attempts")
