from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

AuthMode = Literal["local", "supabase"]
StorageMode = Literal["local", "supabase"]
LLMMode = Literal["auto", "local", "openai"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        env_prefix="PEBBLE_",
        extra="ignore",
    )

    env: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite+aiosqlite:///./.data/pebble.db"
    data_dir: Path = Path(".data")

    auth_mode: AuthMode = "local"
    local_jwt_secret: str = "pebble-local-development-secret-change-me"
    local_jwt_expire_days: int = 30
    supabase_url: str | None = None
    supabase_jwt_audience: str = "authenticated"
    supabase_service_key: str | None = None

    storage_mode: StorageMode = "local"
    supabase_storage_bucket: str = "pebble-materials"

    llm_mode: LLMMode = "auto"
    llm_base_url: str = "https://api.openai.com/v1"
    llm_api_key: str | None = None
    llm_model: str | None = None
    llm_timeout_seconds: float = 90.0

    max_pdf_bytes: int = 10 * 1024 * 1024
    max_pdf_pages: int = 40
    min_source_chars: int = 500
    max_source_chars: int = 50_000
    max_title_chars: int = 80

    cors_origins: str = "*"
    consent_policy_version: str = "public-beta-1"

    @property
    def resolved_llm_mode(self) -> Literal["local", "openai"]:
        if self.llm_mode == "auto":
            return "openai" if self.llm_api_key and self.llm_model else "local"
        return self.llm_mode

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    def validate_runtime(self) -> None:
        if self.env != "production":
            return
        if self.auth_mode == "local" and self.local_jwt_secret.startswith("pebble-local"):
            raise RuntimeError("Set PEBBLE_LOCAL_JWT_SECRET before running in production.")
        if self.auth_mode == "supabase" and not self.supabase_url:
            raise RuntimeError("PEBBLE_SUPABASE_URL is required for Supabase auth.")
        if self.storage_mode == "supabase" and (not self.supabase_url or not self.supabase_service_key):
            raise RuntimeError("Supabase URL and service key are required for Supabase storage.")
        if self.resolved_llm_mode == "local":
            raise RuntimeError("A real model provider is required in production.")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
