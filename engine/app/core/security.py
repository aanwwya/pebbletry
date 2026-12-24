from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import EngineError
from app.db.models import Account, new_id
from app.db.session import get_session

password_hash = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)

_jwks_client: PyJWKClient | None = None


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def create_local_token(account_id: str) -> str:
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": account_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=settings.local_jwt_expire_days)).timestamp()),
        "aud": "pebble-local",
    }
    return jwt.encode(payload, settings.local_jwt_secret, algorithm="HS256")


def _decode_local_token(token: str) -> str:
    try:
        payload = jwt.decode(
            token,
            settings.local_jwt_secret,
            algorithms=["HS256"],
            audience="pebble-local",
        )
    except jwt.PyJWTError as exc:
        raise EngineError("unauthorized", "Please sign in again to continue.", 401) from exc
    subject = payload.get("sub")
    if not isinstance(subject, str):
        raise EngineError("unauthorized", "Please sign in again to continue.", 401)
    return subject


def _decode_supabase_token(token: str) -> dict[str, Any]:
    global _jwks_client
    if not settings.supabase_url:
        raise EngineError("unauthorized", "Please sign in again to continue.", 401)
    try:
        if _jwks_client is None:
            jwks_url = settings.supabase_url.rstrip("/") + "/auth/v1/.well-known/jwks.json"
            _jwks_client = PyJWKClient(jwks_url, cache_keys=True)
        signing_key = _jwks_client.get_signing_key_from_jwt(token)
        payload: dict[str, Any] = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256", "ES256"],
            audience=settings.supabase_jwt_audience,
            options={"verify_aud": True},
        )
        return payload
    except Exception as exc:
        raise EngineError("unauthorized", "Please sign in again to continue.", 401) from exc


async def _account_from_supabase(session: AsyncSession, token: str) -> Account:
    payload = _decode_supabase_token(token)
    subject = payload.get("sub")
    email = payload.get("email")
    if not isinstance(subject, str) or not isinstance(email, str):
        raise EngineError("unauthorized", "Please sign in again to continue.", 401)
    normalized_email = email.strip().lower()
    account = await session.scalar(select(Account).where(Account.auth_subject == subject))
    if account is not None:
        return account
    existing_email = await session.scalar(select(Account).where(Account.email == normalized_email))
    if existing_email is not None:
        existing_email.auth_subject = subject
        await session.commit()
        return existing_email
    account = Account(
        id=new_id(),
        email=normalized_email,
        auth_subject=subject,
        timezone="UTC",
    )
    session.add(account)
    await session.commit()
    await session.refresh(account)
    return account


async def get_current_account(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_session),
) -> Account:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise EngineError("unauthorized", "Please sign in again to continue.", 401)
    token = credentials.credentials
    if settings.auth_mode == "supabase":
        return await _account_from_supabase(session, token)
    account_id = _decode_local_token(token)
    account = await session.get(Account, account_id)
    if account is None:
        raise EngineError("unauthorized", "Please sign in again to continue.", 401)
    return account
