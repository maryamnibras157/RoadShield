"""JWT-protected FastAPI endpoints for state-level annual road accident statistics."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.user import User
from app.schemas.statistics import (
    AvailableYearsResponse,
    RoadCategory,
    RoadCategoryStatsResponse,
    SortField,
    SortOrder,
    StateCasualtiesResponse,
    StateDetailResponse,
    StateListResponse,
    StatisticsGrowthResponse,
    StatisticsInsightsResponse,
    StatisticsMultiYearResponse,
    StatisticsOverviewResponse,
    StatisticsRankingsResponse,
    StatisticsTrendsResponse,
    UrbanRuralAreaType,
    UrbanRuralStatsResponse,
)
from app.services.statistics_companion_service import (
    fetch_casualties,
    fetch_road_category_stats,
    fetch_urban_rural_stats,
)
from app.services.statistics_service import (
    fetch_available_years,
    fetch_growth,
    fetch_insights,
    fetch_multi_year,
    fetch_overview,
    fetch_rankings,
    fetch_state_detail,
    fetch_states,
    fetch_trends,
)

router = APIRouter(prefix="/statistics", tags=["State Statistics"])


@router.get(
    "/overview",
    response_model=StatisticsOverviewResponse,
    summary="Latest-year national total, state count, highest and lowest states",
)
def get_statistics_overview(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatisticsOverviewResponse:
    try:
        return fetch_overview(db)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load state statistics overview."
        ) from exc


@router.get(
    "/states",
    response_model=StateListResponse,
    summary="List State/UT annual accident statistics (defaults to latest available year)",
)
def list_state_statistics(
    year: int | None = Query(default=None, ge=1900, le=2100),
    sort_by: SortField = Query(default="total_accidents"),
    order: SortOrder = Query(default="desc"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StateListResponse:
    try:
        return fetch_states(
            db,
            year=year,
            sort_by=sort_by,
            sort_order=order,
            limit=limit,
            offset=offset,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load state statistics."
        ) from exc


@router.get(
    "/states/{state}",
    response_model=StateDetailResponse,
    summary="Retrieve all annual statistics for a specific State/UT",
)
def get_state_statistics(
    state: str,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StateDetailResponse:
    try:
        return fetch_state_detail(db, state)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load statistics for the requested state."
        ) from exc


@router.get(
    "/years",
    response_model=AvailableYearsResponse,
    summary="List available reporting years in state_annual_statistics",
)
def get_statistics_years(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AvailableYearsResponse:
    try:
        return fetch_available_years(db)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load available years."
        ) from exc


@router.get(
    "/trends",
    response_model=StatisticsTrendsResponse,
    summary="Annual national accident totals and year-over-year changes",
)
def get_statistics_trends(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatisticsTrendsResponse:
    try:
        return fetch_trends(db)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load annual statistics trends."
        ) from exc


@router.get(
    "/rankings",
    response_model=StatisticsRankingsResponse,
    summary="State/UT rankings for a selected year (official MoRTH or derived)",
)
def get_statistics_rankings(
    year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatisticsRankingsResponse:
    try:
        return fetch_rankings(db, year=year)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load state rankings."
        ) from exc


@router.get(
    "/growth",
    response_model=StatisticsGrowthResponse,
    summary="Year-over-year or span accident count growth by State/UT with national benchmark",
)
def get_statistics_growth(
    from_year: int | None = Query(default=None, ge=1900, le=2100),
    to_year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatisticsGrowthResponse:
    try:
        return fetch_growth(db, from_year=from_year, to_year=to_year)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to calculate state growth statistics."
        ) from exc


@router.get(
    "/multi-year",
    response_model=StatisticsMultiYearResponse,
    summary="Multi-year State/UT accident trends and deterministic trajectory classifications",
)
def get_statistics_multi_year(
    states: str | None = Query(
        default=None,
        description="Optional comma-separated State/UT names. Omit to return all States/UTs.",
    ),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatisticsMultiYearResponse:
    try:
        return fetch_multi_year(db, states_param=states)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load multi-year state trends."
        ) from exc


@router.get(
    "/insights",
    response_model=StatisticsInsightsResponse,
    summary="Deterministic, evidence-based analytical insights from verified State/UT statistics",
)
def get_statistics_insights(
    year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatisticsInsightsResponse:
    try:
        return fetch_insights(db, year=year)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to generate analytical insights."
        ) from exc


@router.get(
    "/casualties",
    response_model=StateCasualtiesResponse,
    summary="State/UT annual persons killed, injured, and severity index (MoRTH Annexures 3, 4, 6)",
)
def list_state_casualties(
    state: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    edition_year: int | None = Query(default=None, ge=1900, le=2100),
    include_national_total: bool = Query(default=True),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StateCasualtiesResponse:
    try:
        return fetch_casualties(
            db,
            state=state,
            year=year,
            edition_year=edition_year,
            include_national_total=include_national_total,
            limit=limit,
            offset=offset,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load state casualty statistics."
        ) from exc


@router.get(
    "/road-categories",
    response_model=RoadCategoryStatsResponse,
    summary="State/UT annual statistics by road category (MoRTH Annexures 10, 15, 19)",
)
def list_state_road_categories(
    state: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    road_category: RoadCategory | None = Query(default=None),
    include_national_total: bool = Query(default=True),
    limit: int = Query(default=500, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadCategoryStatsResponse:
    try:
        return fetch_road_category_stats(
            db,
            state=state,
            year=year,
            road_category=road_category,
            include_national_total=include_national_total,
            limit=limit,
            offset=offset,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load road-category statistics."
        ) from exc


@router.get(
    "/urban-rural",
    response_model=UrbanRuralStatsResponse,
    summary="State/UT Urban, Rural, and Total accident statistics (MoRTH Annexure 39)",
)
def list_state_urban_rural(
    state: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    area_type: UrbanRuralAreaType | None = Query(default=None),
    include_national_total: bool = Query(default=True),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UrbanRuralStatsResponse:
    try:
        return fetch_urban_rural_stats(
            db,
            state=state,
            year=year,
            area_type=area_type,
            include_national_total=include_national_total,
            limit=limit,
            offset=offset,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load urban/rural statistics."
        ) from exc
