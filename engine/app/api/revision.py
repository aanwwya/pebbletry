from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import EngineError
from app.core.security import get_current_account
from app.db.models import Account, Card, CardFlag, Deck, RevisionSession
from app.db.session import get_session
from app.schemas.api import FlagIn, FlagOut, RatingIn, RevisionSessionOut
from app.services.revision import create_or_resume_session, rate_card, session_out

router = APIRouter(prefix="/v1")


@router.post("/decks/{deck_id}/revision-sessions", response_model=RevisionSessionOut)
async def start_revision_session(
    deck_id: str,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> RevisionSessionOut:
    deck = await session.scalar(select(Deck).where(Deck.id == deck_id, Deck.account_id == account.id))
    if deck is None:
        raise EngineError("deck_not_found", "That Deck could not be found.", 404)
    return await create_or_resume_session(session, account, deck)


@router.get("/revision-sessions/{session_id}", response_model=RevisionSessionOut)
async def get_revision_session(
    session_id: str,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> RevisionSessionOut:
    revision_session = await session.scalar(
        select(RevisionSession).where(RevisionSession.id == session_id, RevisionSession.account_id == account.id)
    )
    if revision_session is None:
        raise EngineError("session_not_found", "That Revision Session could not be found.", 404)
    return await session_out(session, revision_session)


@router.post("/revision-sessions/{session_id}/ratings", response_model=RevisionSessionOut)
async def submit_rating(
    session_id: str,
    payload: RatingIn,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> RevisionSessionOut:
    return await rate_card(session, account, session_id, payload)


@router.post("/cards/{card_id}/flags", response_model=FlagOut, status_code=201)
async def flag_card(
    card_id: str,
    payload: FlagIn,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> FlagOut:
    card = await session.scalar(
        select(Card).join(Deck, Card.deck_id == Deck.id).where(Card.id == card_id, Deck.account_id == account.id)
    )
    if card is None:
        raise EngineError("card_not_found", "That Card could not be found.", 404)
    existing = await session.scalar(
        select(CardFlag).where(CardFlag.card_id == card.id, CardFlag.account_id == account.id)
    )
    if existing is not None:
        return FlagOut(
            card_id=card.id,
            flagged=True,
            reason=existing.reason,
            created_at=existing.created_at,
        )
    flag = CardFlag(card_id=card.id, account_id=account.id, reason=payload.reason)
    session.add(flag)
    await session.commit()
    await session.refresh(flag)
    return FlagOut(card_id=card.id, flagged=True, reason=flag.reason, created_at=flag.created_at)
