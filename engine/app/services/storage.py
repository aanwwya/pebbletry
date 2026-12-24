from pathlib import Path
from typing import Protocol

import httpx

from app.core.config import settings
from app.core.errors import EngineError


class Storage(Protocol):
    async def save(self, key: str, data: bytes, content_type: str) -> None: ...

    async def delete(self, key: str) -> None: ...


class LocalStorage:
    def __init__(self, base_dir: Path) -> None:
        self.base_dir = base_dir / "uploads"

    async def save(self, key: str, data: bytes, content_type: str) -> None:
        path = self.base_dir / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    async def delete(self, key: str) -> None:
        path = self.base_dir / key
        if path.exists():
            path.unlink()


class SupabaseStorage:
    def __init__(self, base_url: str, service_key: str, bucket: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.service_key = service_key
        self.bucket = bucket

    def _headers(self, content_type: str | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.service_key}",
            "apikey": self.service_key,
        }
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    async def save(self, key: str, data: bytes, content_type: str) -> None:
        url = f"{self.base_url}/storage/v1/object/{self.bucket}/{key}"
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                url,
                content=data,
                headers={**self._headers(content_type), "x-upsert": "true"},
            )
        if response.status_code >= 300:
            raise EngineError("storage_failed", "Pebble could not store that PDF. Please try again.", 502)

    async def delete(self, key: str) -> None:
        url = f"{self.base_url}/storage/v1/object/{self.bucket}/{key}"
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.delete(url, headers=self._headers())
        if response.status_code not in (200, 204, 404):
            raise EngineError("storage_failed", "Pebble could not remove that PDF. Please try again.", 502)


def build_storage() -> Storage:
    if settings.storage_mode == "supabase":
        if not settings.supabase_url or not settings.supabase_service_key:
            raise RuntimeError("Supabase storage is selected but not configured.")
        return SupabaseStorage(settings.supabase_url, settings.supabase_service_key, settings.supabase_storage_bucket)
    return LocalStorage(settings.data_dir)


storage = build_storage()
