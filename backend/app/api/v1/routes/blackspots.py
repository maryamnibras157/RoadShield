"""JWT-protected read-only endpoints for official MoRTH highway blackspot references."""

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.user import User
from app.schemas.blackspots import (
    BlackspotBreakdownResponse,
    BlackspotDistrictsResponse,
    BlackspotItem,
    BlackspotListResponse,
    BlackspotSortField,
    BlackspotSortOrder,
    BlackspotStatesResponse,
    BlackspotSummaryResponse,
    GeographicPrecision,
)
from app.services.blackspots_service import (
    fetch_blackspot_breakdown,
    fetch_blackspot_by_id,
    fetch_blackspot_districts,
    fetch_blackspot_states,
    fetch_blackspot_summary,
    fetch_blackspots,
)

router = APIRouter(prefix="/blackspots", tags=["Official Blackspots"])


# Static routes MUST be declared before /{blackspot_id} to prevent UUID path collisions.
@router.get(
    "/summary",
    response_model=BlackspotSummaryResponse,
    summary="Summary metrics, data-quality flags, and provenance for official blackspots (2016–2018)",
)
def get_blackspot_summary(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BlackspotSummaryResponse:
    try:
        return fetch_blackspot_summary(db)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load official blackspot summary."
        ) from exc


@router.get(
    "/states",
    response_model=BlackspotStatesResponse,
    summary="List distinct normalized states represented in official_blackspots",
)
def get_blackspot_states(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BlackspotStatesResponse:
    try:
        return fetch_blackspot_states(db)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load blackspot state filters."
        ) from exc


@router.get(
    "/districts",
    response_model=BlackspotDistrictsResponse,
    summary="List distinct traffic-unit districts represented in official_blackspots",
)
def get_blackspot_districts(
    state: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BlackspotDistrictsResponse:
    try:
        return fetch_blackspot_districts(db, state=state)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load blackspot district filters."
        ) from exc


@router.get(
    "/breakdown",
    response_model=BlackspotBreakdownResponse,
    summary="State, district, highway, fatality, and data-quality aggregations for official blackspots",
)
def get_blackspot_breakdown(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    road_number: str | None = Query(default=None),
    top_limit: int = Query(default=15, ge=1, le=50),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BlackspotBreakdownResponse:
    try:
        return fetch_blackspot_breakdown(
            db,
            state=state,
            district=district,
            road_number=road_number,
            top_limit=top_limit,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load official blackspot breakdown."
        ) from exc


@router.get(
    "",
    response_model=BlackspotListResponse,
    summary="List official MoRTH highway blackspot reference records (2016–2018)",
)
def list_blackspots(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    road_number: str | None = Query(default=None),
    search: str | None = Query(default=None, description="Case-insensitive search on location/police station."),
    has_accident_sum_mismatch: bool | None = Query(default=None),
    has_fatality_sum_mismatch: bool | None = Query(default=None),
    geographic_precision: GeographicPrecision | None = Query(default=None),
    sort_by: BlackspotSortField = Query(default="source_row_number"),
    order: BlackspotSortOrder = Query(default="asc"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BlackspotListResponse:
    try:
        return fetch_blackspots(
            db,
            state=state,
            district=district,
            road_number=road_number,
            search=search,
            has_accident_sum_mismatch=has_accident_sum_mismatch,
            has_fatality_sum_mismatch=has_fatality_sum_mismatch,
            geographic_precision=geographic_precision,
            sort_by=sort_by,
            sort_order=order,
            limit=limit,
            offset=offset,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load official blackspot records."
        ) from exc


@router.get(
    "/{blackspot_id}",
    response_model=BlackspotItem,
    summary="Retrieve a single official MoRTH blackspot record by UUID",
)
def get_blackspot_detail(
    blackspot_id: uuid.UUID,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BlackspotItem:
    try:
        return fetch_blackspot_by_id(db, blackspot_id)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load the requested blackspot record."
        ) from exc
