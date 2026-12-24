from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    Account,
    Card,
    CardFlag,
    CardStatus,
    Consent,
    Deck,
    RevisionSession,
    SessionStatus,
)
from app.schemas.api import (
    AccountOut,
    CardOut,
    ConsentOut,
    DeckDetail,
    DeckSummary,
    StatusCounts,
)


async def latest_consent(session: AsyncSession, account_id: str) -> Consent | None:
    return await session.scalar(
        select(Consent).where(Consent.account_id == account_id).order_by(Consent.accepted_at.desc()).limit(1)
    )


async def account_out(session: AsyncSession, account: Account) -> AccountOut:
    consent = await latest_consent(session, account.id)
    activated = bool(await session.scalar(select(exists().where(Deck.account_id == account.id))))
    return AccountOut(
        id=account.id,
        email=account.email,
        timezone=account.timezone,
        created_at=account.created_at,
        consent=ConsentOut.model_validate(consent) if consent is not None else None,
        activated=activated,
    )


async def cards_for_deck(session: AsyncSession, deck_id: str) -> list[Card]:
    result = await session.scalars(select(Card).where(Card.deck_id == deck_id).order_by(Card.order_index))
    return list(result)


async def flagged_card_ids(session: AsyncSession, account_id: str, card_ids: list[str]) -> set[str]:
    if not card_ids:
        return set()
    result = await session.scalars(
        select(CardFlag.card_id).where(CardFlag.account_id == account_id, CardFlag.card_id.in_(card_ids))
    )
    return set(result)


def card_out(card: Card, flagged: bool) -> CardOut:
    return CardOut(
        id=card.id,
        order_index=card.order_index,
        question=card.question,
        answer=card.answer,
        source_excerpt=card.source_excerpt,
        status=card.status,
        flagged=flagged,
        last_rated_at=card.last_rated_at,
    )


def count_statuses(cards: list[Card]) -> StatusCounts:
    counts = StatusCounts()
    for card in cards:
        if card.status == CardStatus.KNOWN.value:
            counts.known += 1
        elif card.status == CardStatus.NEEDS_REVISION.value:
            counts.needs_revision += 1
        else:
            counts.new += 1
    return counts


async def active_session_for_deck(session: AsyncSession, deck_id: str, account_id: str) -> RevisionSession | None:
    return await session.scalar(
        select(RevisionSession)
        .where(
            RevisionSession.deck_id == deck_id,
            RevisionSession.account_id == account_id,
            RevisionSession.status == SessionStatus.ACTIVE.value,
        )
        .order_by(RevisionSession.started_at.desc())
        .limit(1)
    )


async def deck_detail(session: AsyncSession, deck: Deck) -> DeckDetail:
    cards = await cards_for_deck(session, deck.id)
    flagged = await flagged_card_ids(session, deck.account_id, [card.id for card in cards])
    active = await active_session_for_deck(session, deck.id, deck.account_id)
    return DeckDetail(
        id=deck.id,
        title=deck.title,
        created_at=deck.created_at,
        card_count=len(cards),
        status_counts=count_statuses(cards),
        flagged_count=len(flagged),
        active_session_id=active.id if active else None,
        cards=[card_out(card, card.id in flagged) for card in cards],
    )


async def deck_summary(session: AsyncSession, deck: Deck) -> DeckSummary:
    detail = await deck_detail(session, deck)
    return DeckSummary.model_validate(detail.model_dump(exclude={"cards"}))
