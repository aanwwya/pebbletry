from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import EngineError
from app.core.security import (
    create_local_token,
    get_current_account,
    hash_password,
    verify_password,
)
from app.db.models import Account, Consent, MaterialRequest, new_id
from app.db.session import get_session
from app.db.types import utcnow
from app.schemas.api import (
    AccountOut,
    AuthIn,
    AuthOut,
    ConsentIn,
    DeleteAccountOut,
    TimezoneIn,
)
from app.services import storage as storage_module
from app.services.views import account_out, latest_consent

router = APIRouter(prefix="/v1")


def _require_local_auth() -> None:
    if settings.auth_mode != "local":
        raise EngineError("not_found", "We could not find that.", 404)


@router.post("/auth/sign-up", response_model=AuthOut, status_code=201)
async def sign_up(payload: AuthIn, session: AsyncSession = Depends(get_session)) -> AuthOut:
    _require_local_auth()
    email = payload.email.strip().lower()
    if len(payload.password) < 8:
        raise EngineError("weak_password", "Use at least 8 characters for your password.", 422)
    existing = await session.scalar(select(Account).where(Account.email == email))
    if existing is not None:
        raise EngineError("email_taken", "An Account with that email already exists.", 409)
    account = Account(
        id=new_id(),
        email=email,
        auth_subject=f"local:{new_id()}",
        password_hash=hash_password(payload.password),
        timezone="UTC",
    )
    session.add(account)
    await session.commit()
    await session.refresh(account)
    token = create_local_token(account.id)
    return AuthOut(token=token, account=await account_out(session, account))


@router.post("/auth/sign-in", response_model=AuthOut)
async def sign_in(payload: AuthIn, session: AsyncSession = Depends(get_session)) -> AuthOut:
    _require_local_auth()
    email = payload.email.strip().lower()
    account = await session.scalar(select(Account).where(Account.email == email))
    if account is None or not account.password_hash or not verify_password(payload.password, account.password_hash):
        raise EngineError("invalid_credentials", "That email and password do not match.", 401)
    token = create_local_token(account.id)
    return AuthOut(token=token, account=await account_out(session, account))


@router.get("/me", response_model=AccountOut)
async def me(
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    return await account_out(session, account)


@router.patch("/me", response_model=AccountOut)
async def update_me(
    payload: TimezoneIn,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    try:
        ZoneInfo(payload.timezone)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise EngineError("invalid_request", "Please check the details and try again.", 422) from exc
    account = await session.merge(account)
    account.timezone = payload.timezone
    await session.commit()
    await session.refresh(account)
    return await account_out(session, account)


@router.post("/consents", response_model=AccountOut)
async def give_consent(
    payload: ConsentIn,
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> AccountOut:
    if not (payload.age_18_plus and payload.third_party_processing and payload.data_storage):
        raise EngineError("consent_incomplete", "Please agree to all three statements to continue.", 422)
    session.add(
        Consent(
            account_id=account.id,
            age_18_plus=True,
            third_party_processing=True,
            data_storage=True,
            policy_version=settings.consent_policy_version,
            accepted_at=utcnow(),
        )
    )
    await session.commit()
    return await account_out(session, account)


@router.delete("/account", response_model=DeleteAccountOut)
async def delete_account(
    account: Account = Depends(get_current_account),
    session: AsyncSession = Depends(get_session),
) -> DeleteAccountOut:
    keys = list(
        await session.scalars(
            select(MaterialRequest.document_storage_key).where(
                MaterialRequest.account_id == account.id,
                MaterialRequest.document_storage_key.is_not(None),
            )
        )
    )
    for key in keys:
        if key:
            await storage_module.storage.delete(key)
    merged = await session.merge(account)
    await session.delete(merged)
    await session.commit()
    return DeleteAccountOut(deleted=True)


async def has_current_consent(session: AsyncSession, account_id: str) -> bool:
    consent = await latest_consent(session, account_id)
    return bool(
        consent
        and consent.age_18_plus
        and consent.third_party_processing
        and consent.data_storage
        and consent.policy_version == settings.consent_policy_version
    )
