"""Health endpoints reporting API and PostgreSQL/PostGIS status honestly."""

from datetime import datetime, timezone

from fastapi import APIRouter, Response, status

from app.core.config import get_settings
from app.db.session import check_database_connection
from app.schemas.health import DatabaseHealthResponse, HealthResponse

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", response_model=HealthResponse, summary="API liveness check")
def api_health() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        timestamp=datetime.now(timezone.utc),
    )


@router.get(
    "/db",
    response_model=DatabaseHealthResponse,
    summary="PostgreSQL and PostGIS connectivity check",
)
def database_health(response: Response) -> DatabaseHealthResponse:
    db_status = check_database_connection()
    if not db_status.connected:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return DatabaseHealthResponse(
        status="ok" if db_status.connected else "unavailable",
        connected=db_status.connected,
        postgis_available=db_status.postgis_available,
        postgis_version=db_status.postgis_version,
        message=db_status.message,
    )
