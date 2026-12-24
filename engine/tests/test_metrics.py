from datetime import UTC, datetime

from app.db.models import (
    Account,
    Card,
    CardFlag,
    CardStatus,
    Deck,
    GenerationAttempt,
    MaterialRequest,
    MaterialStatus,
    Rating,
    RevisionEvent,
    RevisionSession,
    SessionStatus,
)
from app.metrics import compute_metrics
from sqlalchemy.ext.asyncio import AsyncSession


def _card(deck_id: str, index: int, card_id: str) -> Card:
    return Card(
        id=card_id,
        deck_id=deck_id,
        order_index=index,
        question=f"Question {index}?",
        answer=f"Answer {index}",
        source_excerpt=f"Excerpt {index}",
        status=CardStatus.KNOWN.value,
        last_rated_at=datetime(2026, 1, 2, tzinfo=UTC),
    )


async def test_metrics_activate_return_and_guardrails(db_session: AsyncSession) -> None:
    db_session.add_all(
        [
            Account(id="acct-a", email="a@example.com", timezone="UTC"),
            Account(id="acct-b", email="b@example.com", timezone="UTC"),
            Account(id="acct-c", email="c@example.com", timezone="UTC"),
        ]
    )
    await db_session.flush()

    for account_id, suffix in (("acct-a", "a"), ("acct-b", "b")):
        db_session.add(
            MaterialRequest(
                id=f"mr-{suffix}",
                account_id=account_id,
                idempotency_key=f"key-{suffix}",
                title="Deck",
                source_text="source",
                status=MaterialStatus.COMPLETED.value,
            )
        )
        await db_session.flush()
        db_session.add(
            Deck(
                id=f"deck-{suffix}",
                account_id=account_id,
                material_request_id=f"mr-{suffix}",
                title="Deck",
                created_at=datetime(2026, 1, 1, 20, 0, tzinfo=UTC),
            )
        )
        await db_session.flush()
        for index in range(5):
            db_session.add(_card(f"deck-{suffix}", index, f"card-{suffix}-{index}"))
        db_session.add(
            RevisionSession(
                id=f"session-{suffix}",
                deck_id=f"deck-{suffix}",
                account_id=account_id,
                queue=[f"card-{suffix}-{index}" for index in range(5)],
                current_index=5,
                status=SessionStatus.COMPLETED.value,
                started_at=datetime(2026, 1, 1, 20, 0, tzinfo=UTC),
                completed_at=datetime(2026, 1, 2, 1, 0, tzinfo=UTC),
            )
        )
        await db_session.flush()

    for index in range(5):
        db_session.add(
            RevisionEvent(
                id=f"event-a-{index}",
                session_id="session-a",
                deck_id="deck-a",
                card_id=f"card-a-{index}",
                account_id="acct-a",
                rating=Rating.KNOWN.value,
                pass_number=1,
                client_event_id=f"client-a-{index}",
                created_at=datetime(2026, 1, 2, 1, 0, tzinfo=UTC),
            )
        )
    for index in range(4):
        db_session.add(
            RevisionEvent(
                id=f"event-b-{index}",
                session_id="session-b",
                deck_id="deck-b",
                card_id=f"card-b-{index}",
                account_id="acct-b",
                rating=Rating.KNOWN.value,
                pass_number=1,
                client_event_id=f"client-b-{index}",
                created_at=datetime(2026, 1, 2, 0, 30, tzinfo=UTC),
            )
        )
    db_session.add(
        RevisionEvent(
            id="event-b-late",
            session_id="session-b",
            deck_id="deck-b",
            card_id="card-b-4",
            account_id="acct-b",
            rating=Rating.AGAIN.value,
            pass_number=1,
            client_event_id="client-b-late",
            created_at=datetime(2026, 1, 3, 0, 30, tzinfo=UTC),
        )
    )
    db_session.add(
        CardFlag(
            card_id="card-a-0",
            account_id="acct-a",
            reason="answer_wrong",
            created_at=datetime(2026, 1, 2, 1, 5, tzinfo=UTC),
        )
    )
    db_session.add_all(
        [
            GenerationAttempt(
                account_id="acct-a",
                mode="local",
                status="success",
                latency_ms=10,
                cards_generated=5,
                created_at=datetime(2026, 1, 1, tzinfo=UTC),
            ),
            GenerationAttempt(
                account_id="acct-a",
                mode="local",
                status="success",
                latency_ms=10,
                cards_generated=5,
                created_at=datetime(2026, 1, 1, tzinfo=UTC),
            ),
            GenerationAttempt(
                account_id="acct-b",
                mode="local",
                status="failed",
                error_code="insufficient_grounded_cards",
                latency_ms=10,
                cards_generated=0,
                created_at=datetime(2026, 1, 1, tzinfo=UTC),
            ),
        ]
    )
    await db_session.commit()

    metrics = await compute_metrics(db_session)
    assert metrics["total_accounts"] == 3
    assert metrics["activated_learners"] == 2
    assert metrics["returned_learners"] == 1
    assert metrics["return_rate"] == 0.5
    assert metrics["return_target"] == 0.4
    assert metrics["generation_attempts"] == 3
    assert metrics["generation_successes"] == 2
    assert metrics["generation_success_rate"] == 0.6667
    assert metrics["first_revision_session_start_rate"] == 1.0
    assert metrics["cards_generated"] == 10
    assert metrics["flagged_cards"] == 1
    assert metrics["flagged_card_rate"] == 0.1
