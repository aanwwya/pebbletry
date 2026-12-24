from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import EngineError
from app.core.security import get_current_account
from app.db.models import Account, Deck, MaterialRequest
from app.db.session import get_session
from app.schemas.api import DeckDetail, DeckSummary
from app.services.storage import storage
from app.services.views import deck_detail, deck_summary

router = APIRouter(prefix="/v1")


async def _owned_deck(session: AsyncSession, account: Account, deck_id: str) -> Deck:
    deck = await session.scalar(select(Deck).where(Deck.id == deck_id, Deck.account_id == account.id))
    if deck is None:
        raise EngineError("deck_not_found", "That Deck could not be found.", 404)
    return deck


@router.get("/decks", response_model=list[DeckSummary])
async def list_decks(
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> list[DeckSummary]:
    decks = list(
        await session.scalars(select(Deck).where(Deck.account_id == account.id).order_by(Deck.created_at.desc()))
    )
    return [await deck_summary(session, deck) for deck in decks]


@router.get("/decks/{deck_id}", response_model=DeckDetail)
async def get_deck(
    deck_id: str,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> DeckDetail:
    deck = await _owned_deck(session, account, deck_id)
    return await deck_detail(session, deck)


@router.delete("/decks/{deck_id}", status_code=204)
async def delete_deck(
    deck_id: str,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> Response:
    deck = await _owned_deck(session, account, deck_id)
    material = await session.get(MaterialRequest, deck.material_request_id)
    if material is not None and material.document_storage_key:
        await storage.delete(material.document_storage_key)
    await session.delete(deck)
    if material is not None:
        await session.delete(material)
    await session.commit()
    return Response(status_code=204)
