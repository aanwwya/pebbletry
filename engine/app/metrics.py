import asyncio
import json
from collections import defaultdict
from datetime import UTC, date, tzinfo
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    Account,
    Card,
    CardFlag,
    Deck,
    GenerationAttempt,
    RevisionEvent,
    RevisionSession,
)


def _zone(name: str) -> tzinfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return UTC


def _rate(numerator: int, denominator: int) -> float:
    if denominator == 0:
        return 0.0
    return round(numerator / denominator, 4)


async def compute_metrics(session: AsyncSession) -> dict[str, Any]:
    activated_ids = set(await session.scalars(select(Deck.account_id).distinct().where(Deck.account_id.is_not(None))))
    total_accounts = int(await session.scalar(select(func.count()).select_from(Account)) or 0)

    attempts = list(await session.scalars(select(GenerationAttempt)))
    successes = sum(1 for attempt in attempts if attempt.status == "success")

    total_cards = int(await session.scalar(select(func.count()).select_from(Card)) or 0)
    flagged_subquery = select(CardFlag.card_id).distinct().subquery()
    flagged_cards = int(await session.scalar(select(func.count()).select_from(flagged_subquery)) or 0)

    session_accounts: set[str] = set()
    if activated_ids:
        session_accounts = set(
            await session.scalars(
                select(RevisionSession.account_id).distinct().where(RevisionSession.account_id.in_(activated_ids))
            )
        )

    returned_accounts: set[str] = set()
    if activated_ids:
        accounts = list(await session.scalars(select(Account).where(Account.id.in_(activated_ids))))
        zones = {account.id: _zone(account.timezone) for account in accounts}
        deck_rows = list(await session.scalars(select(Deck).where(Deck.account_id.in_(activated_ids))))
        deck_info = {
            deck.id: (deck.account_id, deck.created_at.astimezone(zones[deck.account_id]).date()) for deck in deck_rows
        }
        event_rows = (
            await session.execute(
                select(
                    RevisionEvent.account_id,
                    RevisionEvent.deck_id,
                    RevisionEvent.card_id,
                    RevisionEvent.created_at,
                ).where(RevisionEvent.account_id.in_(activated_ids))
            )
        ).all()
        buckets: dict[tuple[str, str, date], set[str]] = defaultdict(set)
        for account_id, deck_id, card_id, created_at in event_rows:
            info = deck_info.get(deck_id)
            if info is None:
                continue
            deck_account_id, deck_local_date = info
            event_local_date = created_at.astimezone(zones[account_id]).date()
            delta_days = (event_local_date - deck_local_date).days
            if 0 < delta_days <= 7 and deck_account_id == account_id:
                buckets[(account_id, deck_id, event_local_date)].add(card_id)
        for (account_id, _deck_id, _local_date), card_ids in buckets.items():
            if len(card_ids) >= 5:
                returned_accounts.add(account_id)

    return {
        "total_accounts": total_accounts,
        "activated_learners": len(activated_ids),
        "returned_learners": len(returned_accounts),
        "return_rate": _rate(len(returned_accounts), len(activated_ids)),
        "return_target": 0.4,
        "generation_attempts": len(attempts),
        "generation_successes": successes,
        "generation_success_rate": _rate(successes, len(attempts)),
        "first_revision_session_start_rate": _rate(len(session_accounts & activated_ids), len(activated_ids)),
        "cards_generated": total_cards,
        "flagged_cards": flagged_cards,
        "flagged_card_rate": _rate(flagged_cards, total_cards),
    }


async def _main() -> None:
    from app.db.session import SessionLocal, init_db

    await init_db()
    async with SessionLocal() as session:
        metrics = await compute_metrics(session)
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    asyncio.run(_main())
