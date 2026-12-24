import re
import time
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, Header, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.account import has_current_consent
from app.core.config import settings
from app.core.errors import EngineError
from app.core.security import get_current_account
from app.db.models import (
    Account,
    Card,
    Deck,
    GenerationAttempt,
    MaterialRequest,
    MaterialStatus,
    new_id,
)
from app.db.session import get_session
from app.db.types import utcnow
from app.schemas.api import DeckDetail
from app.services.generation import build_generator
from app.services.grounded import generate_grounded_cards
from app.services.pdf import extract_pdf_text
from app.services.storage import storage
from app.services.views import deck_detail

router = APIRouter(prefix="/v1")

STALE_PROCESSING_SECONDS = 300


def _derive_title(title: str | None, filename: str | None, source_text: str) -> str:
    candidate = (title or "").strip()
    if not candidate and filename:
        candidate = re.sub(r"[_\-]+", " ", Path(filename).stem).strip()
    if not candidate:
        for line in source_text.splitlines():
            cleaned = line.strip().lstrip("#").strip()
            if cleaned:
                candidate = cleaned
                break
    if not candidate:
        candidate = f"Material from {utcnow().strftime('%d %b %Y')}"
    if len(candidate) > settings.max_title_chars:
        candidate = candidate[: settings.max_title_chars].rstrip()
    return candidate


def _normalize_source(pasted: str | None, pdf_text: str | None) -> str:
    parts: list[str] = []
    if pasted:
        normalized = pasted.replace("\r\n", "\n").replace("\r", "\n").strip()
        if normalized:
            parts.append(normalized)
    if pdf_text:
        normalized = pdf_text.replace("\r\n", "\n").replace("\r", "\n").strip()
        if normalized:
            parts.append(normalized)
    return "\n\n".join(parts).strip()


async def _mark_failed(
    session: AsyncSession,
    account_id: str,
    row_id: str,
    mode: str,
    code: str,
    latency_ms: int,
) -> None:
    await session.rollback()
    row = await session.get(MaterialRequest, row_id)
    if row is not None:
        row.status = MaterialStatus.FAILED.value
        row.error_code = code
    session.add(
        GenerationAttempt(
            account_id=account_id,
            material_request_id=row_id,
            mode=mode,
            status="failed",
            error_code=code,
            latency_ms=latency_ms,
            cards_generated=0,
        )
    )
    await session.commit()


@router.post("/material-requests", response_model=DeckDetail, status_code=201)
async def create_material_request(
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    pasted_text: str | None = Form(default=None),
    title: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> DeckDetail:
    if not await has_current_consent(session, account.id):
        raise EngineError("consent_required", "Please give Consent before building your first Deck.", 403)

    key = (idempotency_key or new_id()).strip()[:100]
    existing = await session.scalar(
        select(MaterialRequest).where(
            MaterialRequest.account_id == account.id,
            MaterialRequest.idempotency_key == key,
        )
    )
    if existing is not None and existing.status == MaterialStatus.COMPLETED.value:
        deck = await session.scalar(select(Deck).where(Deck.material_request_id == existing.id))
        if deck is not None:
            return await deck_detail(session, deck)
    if existing is not None and existing.status == MaterialStatus.PROCESSING.value:
        age = (utcnow() - existing.created_at).total_seconds()
        if age < STALE_PROCESSING_SECONDS:
            raise EngineError(
                "material_in_progress",
                "This material is already being turned into a Deck. Give it a moment.",
                409,
            )

    pdf_text: str | None = None
    pdf_data: bytes | None = None
    pdf_name: str | None = None
    pdf_type: str | None = None
    if file is not None and file.filename:
        if not file.filename.lower().endswith(".pdf"):
            raise EngineError(
                "document_unsupported",
                "Only text-based PDFs are supported in the Public Beta.",
                415,
            )
        if file.content_type and file.content_type.startswith("image/"):
            raise EngineError(
                "document_unsupported",
                "Only text-based PDFs are supported in the Public Beta.",
                415,
            )
        pdf_data = await file.read(settings.max_pdf_bytes + 1)
        if len(pdf_data) > settings.max_pdf_bytes:
            raise EngineError("document_too_large", "This PDF is larger than 10 MB.", 413)
        if not pdf_data:
            raise EngineError(
                "document_unsupported",
                "Only text-based PDFs are supported in the Public Beta.",
                415,
            )
        pdf_text = extract_pdf_text(pdf_data)
        pdf_name = Path(file.filename).name[:255]
        pdf_type = file.content_type or "application/pdf"

    source_text = _normalize_source(pasted_text, pdf_text)
    if not source_text:
        raise EngineError("material_required", "Add pasted text, a PDF, or both.", 422)
    if len(source_text) < settings.min_source_chars:
        raise EngineError(
            "material_too_short",
            "Add a little more material so Pebble can build 10 to 15 Cards.",
            422,
        )
    if len(source_text) > settings.max_source_chars:
        raise EngineError(
            "material_too_long",
            "This material is longer than the Public Beta limit. Try a shorter excerpt.",
            422,
        )

    derived_title = _derive_title(title, pdf_name, source_text)
    stored_pasted = (
        pasted_text.replace("\r\n", "\n").replace("\r", "\n").strip() if pasted_text and pasted_text.strip() else None
    )

    if existing is not None:
        row = existing
        row.title = derived_title
        row.pasted_text = stored_pasted
        row.document_filename = pdf_name
        row.document_content_type = pdf_type
        row.document_size_bytes = len(pdf_data) if pdf_data else None
        row.document_storage_key = row.document_storage_key or f"{account.id}/{row.id}.pdf" if pdf_data else None
        row.source_text = source_text
        row.status = MaterialStatus.PROCESSING.value
        row.error_code = None
        row.created_at = utcnow()
        row.completed_at = None
    else:
        row_id = new_id()
        row = MaterialRequest(
            id=row_id,
            account_id=account.id,
            idempotency_key=key,
            title=derived_title,
            pasted_text=stored_pasted,
            document_filename=pdf_name,
            document_content_type=pdf_type,
            document_size_bytes=len(pdf_data) if pdf_data else None,
            document_storage_key=f"{account.id}/{row_id}.pdf" if pdf_data else None,
            source_text=source_text,
            status=MaterialStatus.PROCESSING.value,
            created_at=utcnow(),
        )
        session.add(row)

    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        existing = await session.scalar(
            select(MaterialRequest).where(
                MaterialRequest.account_id == account.id,
                MaterialRequest.idempotency_key == key,
            )
        )
        if existing is not None and existing.status == MaterialStatus.COMPLETED.value:
            deck = await session.scalar(select(Deck).where(Deck.material_request_id == existing.id))
            if deck is not None:
                return await deck_detail(session, deck)
        raise EngineError(
            "material_in_progress",
            "This material is already being turned into a Deck. Give it a moment.",
            409,
        ) from None

    row_id = row.id
    mode = settings.resolved_llm_mode
    started = time.perf_counter()
    saved_key: str | None = None
    try:
        generator = build_generator()
        cards = await generate_grounded_cards(source_text, generator)
        if pdf_data and row.document_storage_key:
            await storage.save(row.document_storage_key, pdf_data, pdf_type or "application/pdf")
            saved_key = row.document_storage_key
        now = utcnow()
        deck = Deck(
            id=new_id(),
            account_id=account.id,
            material_request_id=row_id,
            title=derived_title,
            created_at=now,
        )
        session.add(deck)
        await session.flush()
        for index, candidate in enumerate(cards):
            session.add(
                Card(
                    deck_id=deck.id,
                    order_index=index,
                    question=candidate.question,
                    answer=candidate.answer,
                    source_excerpt=candidate.source_excerpt,
                )
            )
        row_obj = await session.get(MaterialRequest, row_id)
        if row_obj is not None:
            row_obj.status = MaterialStatus.COMPLETED.value
            row_obj.completed_at = now
            row_obj.error_code = None
        latency_ms = int((time.perf_counter() - started) * 1000)
        session.add(
            GenerationAttempt(
                account_id=account.id,
                material_request_id=row_id,
                mode=mode,
                status="success",
                error_code=None,
                latency_ms=latency_ms,
                cards_generated=len(cards),
            )
        )
        await session.commit()
        await session.refresh(deck)
        return await deck_detail(session, deck)
    except EngineError as exc:
        if saved_key:
            await storage.delete(saved_key)
        await _mark_failed(session, account.id, row_id, mode, exc.code, int((time.perf_counter() - started) * 1000))
        raise
    except Exception as exc:
        if saved_key:
            await storage.delete(saved_key)
        await _mark_failed(
            session,
            account.id,
            row_id,
            mode,
            "generation_failed",
            int((time.perf_counter() - started) * 1000),
        )
        raise EngineError(
            "generation_failed",
            "Pebble could not build this Deck right now. Please try again.",
            502,
        ) from exc
