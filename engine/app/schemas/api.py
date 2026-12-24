from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class AuthIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class AuthOut(BaseModel):
    token: str
    account: AccountOut


class TimezoneIn(BaseModel):
    timezone: str = Field(min_length=1, max_length=64)


class ConsentIn(BaseModel):
    age_18_plus: bool
    third_party_processing: bool
    data_storage: bool


class ConsentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    age_18_plus: bool
    third_party_processing: bool
    data_storage: bool
    policy_version: str
    accepted_at: datetime


class AccountOut(BaseModel):
    id: str
    email: str
    timezone: str
    created_at: datetime
    consent: ConsentOut | None = None
    activated: bool = False


class StatusCounts(BaseModel):
    new: int = 0
    known: int = 0
    needs_revision: int = 0


class CardOut(BaseModel):
    id: str
    order_index: int
    question: str
    answer: str
    source_excerpt: str
    status: Literal["new", "known", "needs_revision"]
    flagged: bool
    last_rated_at: datetime | None


class DeckSummary(BaseModel):
    id: str
    title: str
    created_at: datetime
    card_count: int
    status_counts: StatusCounts
    flagged_count: int
    active_session_id: str | None = None


class DeckDetail(DeckSummary):
    cards: list[CardOut]


class RevisionSummaryOut(BaseModel):
    unique_cards: int
    total_ratings: int
    first_pass_known: int
    first_pass_again: int
    cards_needing_revision: int
    duration_seconds: int
    companion_message: str


class RevisionSessionOut(BaseModel):
    id: str
    deck_id: str
    deck_title: str
    status: Literal["active", "completed"]
    queue_length: int
    answered_count: int
    current_step: int | None
    current_card: CardOut | None
    started_at: datetime
    completed_at: datetime | None
    summary: RevisionSummaryOut | None


class RatingIn(BaseModel):
    card_id: str
    rating: Literal["known", "again"]
    client_event_id: str = Field(min_length=8, max_length=64)


class FlagIn(BaseModel):
    reason: Literal["answer_wrong", "excerpt_unsupported"]


class FlagOut(BaseModel):
    card_id: str
    flagged: bool
    reason: str
    created_at: datetime


class HistoryRevisionItem(BaseModel):
    id: str
    session_id: str
    deck_id: str
    deck_title: str
    card_id: str
    question: str
    rating: Literal["known", "again"]
    occurred_at: datetime


class HistoryPomodoroItem(BaseModel):
    id: str
    started_at: datetime
    completed_at: datetime
    focus_seconds: int
    break_seconds: int


class HistoryOut(BaseModel):
    revision_events: list[HistoryRevisionItem]
    pomodoro_sessions: list[HistoryPomodoroItem]


class PomodoroIn(BaseModel):
    client_session_id: str = Field(min_length=8, max_length=64)
    started_at: datetime
    completed_at: datetime
    focus_seconds: int
    break_seconds: int


class PomodoroOut(BaseModel):
    id: str
    client_session_id: str
    started_at: datetime
    completed_at: datetime
    focus_seconds: int
    break_seconds: int


class DeleteAccountOut(BaseModel):
    deleted: bool
