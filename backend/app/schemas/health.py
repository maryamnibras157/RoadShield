"""Health and platform metadata response schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    version: str
    environment: str
    timestamp: datetime


class DatabaseHealthResponse(BaseModel):
    status: Literal["ok", "unavailable"]
    connected: bool
    postgis_available: bool
    postgis_version: str | None = None
    message: str


class PlatformMetaResponse(BaseModel):
    name: str
    full_title: str
    version: str
    environment: str
    api_prefix: str
    focus_country: str
    focus_state: str
    jwt_enabled: bool
    data_status: Literal["not_loaded"]
    dataset_count: int
