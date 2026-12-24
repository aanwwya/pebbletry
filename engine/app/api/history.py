from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import EngineError
from app.core.security import get_current_account
from app.db.models import (
    Account,
    Card,
    Deck,
    PomodoroSession,
    RevisionEvent,
    RevisionSession,
)
from app.db.session import get_session
from app.schemas.api import (
    HistoryOut,
    HistoryPomodoroItem,
    HistoryRevisionItem,
    PomodoroIn,
    PomodoroOut,
)

router = APIRouter(prefix="/v1")


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


@router.get("/history", response_model=HistoryOut)
async def learning_history(
    limit: int = Query(default=100, ge=1, le=200),
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> HistoryOut:
    event_rows = (
        await session.execute(
            select(RevisionEvent, Card.question, Deck.title)
            .join(RevisionSession, RevisionEvent.session_id == RevisionSession.id)
            .join(Card, RevisionEvent.card_id == Card.id)
            .join(Deck, RevisionEvent.deck_id == Deck.id)
            .where(RevisionEvent.account_id == account.id)
            .order_by(RevisionEvent.created_at.desc())
            .limit(limit)
        )
    ).all()
    revision_items = [
        HistoryRevisionItem(
            id=event.id,
            session_id=event.session_id,
            deck_id=event.deck_id,
            deck_title=deck_title,
            card_id=event.card_id,
            question=question,
            rating=event.rating,
            occurred_at=event.created_at,
        )
        for event, question, deck_title in event_rows
    ]
    pomodoros = list(
        await session.scalars(
            select(PomodoroSession)
            .where(PomodoroSession.account_id == account.id)
            .order_by(PomodoroSession.completed_at.desc())
            .limit(limit)
        )
    )
    pomodoro_items = [
        HistoryPomodoroItem(
            id=item.id,
            started_at=item.started_at,
            completed_at=item.completed_at,
            focus_seconds=item.focus_seconds,
            break_seconds=item.break_seconds,
        )
        for item in pomodoros
    ]
    return HistoryOut(revision_events=revision_items, pomodoro_sessions=pomodoro_items)


@router.post("/pomodoro-sessions", response_model=PomodoroOut, status_code=201)
async def save_pomodoro_session(
    payload: PomodoroIn,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> PomodoroOut:
    existing = await session.scalar(
        select(PomodoroSession).where(
            PomodoroSession.account_id == account.id,
            PomodoroSession.client_session_id == payload.client_session_id,
        )
    )
    if existing is not None:
        return PomodoroOut(
            id=existing.id,
            client_session_id=existing.client_session_id,
            started_at=existing.started_at,
            completed_at=existing.completed_at,
            focus_seconds=existing.focus_seconds,
            break_seconds=existing.break_seconds,
        )
    started = _as_utc(payload.started_at)
    completed = _as_utc(payload.completed_at)
    if (
        payload.focus_seconds != 1500
        or payload.break_seconds != 300
        or completed <= started
        or (completed - started).total_seconds() < 1800
    ):
        raise EngineError(
            "pomodoro_incomplete",
            "A Pomodoro Session needs 25 minutes of focus and a 5 minute break.",
            422,
        )
    item = PomodoroSession(
        account_id=account.id,
        client_session_id=payload.client_session_id,
        started_at=started,
        completed_at=completed,
        focus_seconds=1500,
        break_seconds=300,
    )
    session.add(item)
    await session.commit()
    await session.refresh(item)
    return PomodoroOut(
        id=item.id,
        client_session_id=item.client_session_id,
        started_at=item.started_at,
        completed_at=item.completed_at,
        focus_seconds=item.focus_seconds,
        break_seconds=item.break_seconds,
    )
