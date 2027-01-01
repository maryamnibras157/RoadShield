"""Environment-driven application configuration using Pydantic Settings."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "RoadShield API"
    app_version: str = "0.1.0"
    environment: Literal["development", "staging", "production"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = (
        "postgresql+psycopg://roadshield_app:change_me_local_dev@localhost:5432/roadshield"
    )
    database_echo: bool = False
    database_connect_timeout: int = Field(default=3, ge=1, le=30)

    jwt_enabled: bool = True
    jwt_secret_key: str = "local-development-only-change-before-enabling-auth"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = Field(default=60, ge=5, le=10080)
    jwt_remember_me_expire_days: int = Field(default=7, ge=1, le=30)

    focus_country: str = "India"
    focus_state: str = "Tamil Nadu"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @field_validator("api_v1_prefix")
    @classmethod
    def ensure_leading_slash(cls, value: str) -> str:
        cleaned = value.strip().rstrip("/")
        return cleaned if cleaned.startswith("/") else f"/{cleaned}"


@lru_cache
def get_settings() -> Settings:
    return Settings()
