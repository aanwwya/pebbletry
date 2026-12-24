from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.copy import COMPANION_MESSAGES
from app.core.errors import EngineError
from app.db.models import (
    Account,
    Card,
    CardStatus,
    Deck,
    Rating,
    RevisionEvent,
    RevisionSession,
    SessionStatus,
)
from app.db.types import utcnow
from app.schemas.api import RatingIn, RevisionSessionOut, RevisionSummaryOut
from app.services.views import card_out, cards_for_deck, flagged_card_ids


async def _summary(
    session: AsyncSession, revision_session: RevisionSession, queue: list[str], cards: list[Card]
) -> RevisionSummaryOut:
    events = list(
        await session.scalars(
            select(RevisionEvent)
            .where(RevisionEvent.session_id == revision_session.id)
            .order_by(RevisionEvent.created_at)
        )
    )
    first_pass = [event for event in events if event.pass_number == 1]
    first_pass_known = sum(1 for event in first_pass if event.rating == Rating.KNOWN.value)
    first_pass_again = sum(1 for event in first_pass if event.rating == Rating.AGAIN.value)
    if first_pass_again == 0:
        message = COMPANION_MESSAGES["revision_complete_all_known"]
    elif first_pass_known == 0:
        message = COMPANION_MESSAGES["revision_complete_some_again"]
    else:
        message = COMPANION_MESSAGES["revision_complete_mixed"]
    end = revision_session.completed_at or utcnow()
    duration = max(0, int((end - revision_session.started_at).total_seconds()))
    return RevisionSummaryOut(
        unique_cards=len(set(queue)),
        total_ratings=len(events),
        first_pass_known=first_pass_known,
        first_pass_again=first_pass_again,
        cards_needing_revision=sum(1 for card in cards if card.status == CardStatus.NEEDS_REVISION.value),
        duration_seconds=duration,
        companion_message=message,
    )


async def session_out(session: AsyncSession, revision_session: RevisionSession) -> RevisionSessionOut:
    deck = await session.get(Deck, revision_session.deck_id)
    if deck is None:
        raise EngineError("deck_not_found", "That Deck could not be found.", 404)
    cards = await cards_for_deck(session, deck.id)
    card_map = {card.id: card for card in cards}
    flagged = await flagged_card_ids(session, revision_session.account_id, list(card_map))
    queue = list(revision_session.queue)
    current = None
    current_step = None
    if revision_session.status == SessionStatus.ACTIVE.value and revision_session.current_index < len(queue):
        card = card_map.get(queue[revision_session.current_index])
        if card is not None:
            current = card_out(card, card.id in flagged)
            current_step = revision_session.current_index + 1
    summary = None
    if revision_session.status == SessionStatus.COMPLETED.value:
        summary = await _summary(session, revision_session, queue, cards)
    return RevisionSessionOut(
        id=revision_session.id,
        deck_id=deck.id,
        deck_title=deck.title,
        status=revision_session.status,
        queue_length=len(queue),
        answered_count=min(revision_session.current_index, len(queue)),
        current_step=current_step,
        current_card=current,
        started_at=revision_session.started_at,
        completed_at=revision_session.completed_at,
        summary=summary,
    )


async def create_or_resume_session(session: AsyncSession, account: Account, deck: Deck) -> RevisionSessionOut:
    existing = await session.scalar(
        select(RevisionSession)
        .where(
            RevisionSession.deck_id == deck.id,
            RevisionSession.account_id == account.id,
            RevisionSession.status == SessionStatus.ACTIVE.value,
        )
        .order_by(RevisionSession.started_at.desc())
        .limit(1)
    )
    if existing is not None:
        return await session_out(session, existing)
    cards = await cards_for_deck(session, deck.id)
    if not cards:
        raise EngineError("deck_not_found", "That Deck could not be found.", 404)
    revision_session = RevisionSession(
        deck_id=deck.id,
        account_id=account.id,
        queue=[card.id for card in cards],
        current_index=0,
        status=SessionStatus.ACTIVE.value,
        started_at=utcnow(),
    )
    session.add(revision_session)
    await session.commit()
    await session.refresh(revision_session)
    return await session_out(session, revision_session)


async def rate_card(
    session: AsyncSession,
    account: Account,
    session_id: str,
    payload: RatingIn,
) -> RevisionSessionOut:
    revision_session = await session.scalar(
        select(RevisionSession)
        .where(RevisionSession.id == session_id, RevisionSession.account_id == account.id)
        .with_for_update()
    )
    if revision_session is None:
        raise EngineError("session_not_found", "That Revision Session could not be found.", 404)

    existing_event = await session.scalar(
        select(RevisionEvent).where(
            RevisionEvent.session_id == revision_session.id,
            RevisionEvent.client_event_id == payload.client_event_id,
        )
    )
    if existing_event is not None:
        return await session_out(session, revision_session)

    if revision_session.status == SessionStatus.COMPLETED.value:
        raise EngineError("session_completed", "This Revision Session is already complete.", 409)

    queue = list(revision_session.queue)
    if revision_session.current_index >= len(queue):
        raise EngineError("session_completed", "This Revision Session is already complete.", 409)
    expected_card_id = queue[revision_session.current_index]
    if payload.card_id != expected_card_id:
        raise EngineError("unexpected_card", "That Card is not next in this Revision Session.", 409)
    card = await session.get(Card, expected_card_id)
    if card is None or card.deck_id != revision_session.deck_id:
        raise EngineError("card_not_found", "That Card could not be found.", 404)

    prior_passes = await session.scalar(
        select(func.count())
        .select_from(RevisionEvent)
        .where(
            RevisionEvent.session_id == revision_session.id,
            RevisionEvent.card_id == card.id,
        )
    )
    pass_number = int(prior_passes or 0) + 1
    now = utcnow()
    session.add(
        RevisionEvent(
            session_id=revision_session.id,
            deck_id=revision_session.deck_id,
            card_id=card.id,
            account_id=account.id,
            rating=payload.rating,
            pass_number=pass_number,
            client_event_id=payload.client_event_id,
            created_at=now,
        )
    )
    card.status = CardStatus.KNOWN.value if payload.rating == Rating.KNOWN.value else CardStatus.NEEDS_REVISION.value
    card.last_rated_at = now

    if payload.rating == Rating.AGAIN.value and pass_number == 1:
        queue.append(card.id)
        revision_session.queue = queue
    revision_session.current_index += 1
    if revision_session.current_index >= len(queue):
        revision_session.status = SessionStatus.COMPLETED.value
        revision_session.completed_at = now

    await session.commit()
    await session.refresh(revision_session)
    return await session_out(session, revision_session)
