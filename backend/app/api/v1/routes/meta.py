"""Platform metadata endpoint exposing configuration without secrets or fake stats."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.schemas.health import PlatformMetaResponse

router = APIRouter(prefix="/meta", tags=["Platform"])


@router.get("", response_model=PlatformMetaResponse, summary="Platform metadata")
def get_platform_meta() -> PlatformMetaResponse:
    settings = get_settings()
    return PlatformMetaResponse(
        name="RoadShield",
        full_title="Road Accident Hotspot Detection & Road Safety Intelligence Platform",
        version=settings.app_version,
        environment=settings.environment,
        api_prefix=settings.api_v1_prefix,
        focus_country=settings.focus_country,
        focus_state=settings.focus_state,
        jwt_enabled=settings.jwt_enabled,
        data_status="not_loaded",
        dataset_count=0,
    )
