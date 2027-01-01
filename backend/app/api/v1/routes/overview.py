"""Overview dashboard endpoints backed strictly by verified PostgreSQL records."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Select, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.accident import AccidentRecord, DatasetSource, HotspotZone
from app.db.models.user import User
from app.schemas.overview import (
    NO_VERIFIED_DATA_MESSAGE,
    DatasetAttribution,
    DistributionItem,
    MapPoint,
    OverviewFilterOptionsResponse,
    OverviewFiltersApplied,
    OverviewResponse,
    OverviewSummary,
    TimeSeriesPoint,
)
from app.services.overview_insights import build_overview_insights

router = APIRouter(prefix="/overview", tags=["Overview"])


def _apply_record_filters(
    stmt: Select,
    *,
    country: str | None = None,
    state: str | None = None,
    district: str | None = None,
    year: int | None = None,
    severity: str | None = None,
) -> Select:
    stmt = stmt.select_from(AccidentRecord).join(
        DatasetSource, AccidentRecord.dataset_id == DatasetSource.id
    ).where(
        DatasetSource.is_verified.is_(True)
    )
    if country:
        stmt = stmt.where(AccidentRecord.country == country)
    if state:
        stmt = stmt.where(AccidentRecord.state == state)
    if district:
        stmt = stmt.where(AccidentRecord.district == district)
    if year is not None:
        stmt = stmt.where(AccidentRecord.year == year)
    if severity:
        stmt = stmt.where(AccidentRecord.severity == severity)
    return stmt


def _apply_hotspot_filters(
    stmt: Select,
    *,
    country: str | None = None,
    state: str | None = None,
    district: str | None = None,
    year: int | None = None,
    severity: str | None = None,
) -> Select:
    stmt = stmt.join(DatasetSource, HotspotZone.dataset_id == DatasetSource.id).where(
        DatasetSource.is_verified.is_(True)
    )
    if country:
        stmt = stmt.where(HotspotZone.country == country)
    if state:
        stmt = stmt.where(HotspotZone.state == state)
    if district:
        stmt = stmt.where(HotspotZone.district == district)
    if year is not None:
        stmt = stmt.where(HotspotZone.year == year)
    if severity:
        stmt = stmt.where(HotspotZone.severity == severity)
    return stmt


def _format_label(raw: str) -> str:
    return raw.replace("_", " ").strip().title()


@router.get(
    "/filters",
    response_model=OverviewFilterOptionsResponse,
    summary="List available filter options supported by verified data",
)
def get_overview_filters(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OverviewFilterOptionsResponse:
    try:
        countries = [
            row[0]
            for row in db.execute(
                _apply_record_filters(select(AccidentRecord.country).distinct())
                .order_by(AccidentRecord.country.asc())
            ).all()
            if row[0]
        ]

        states = [
            row[0]
            for row in db.execute(
                _apply_record_filters(
                    select(AccidentRecord.state).distinct(),
                    country=country,
                ).order_by(AccidentRecord.state.asc())
            ).all()
            if row[0]
        ]

        districts = [
            row[0]
            for row in db.execute(
                _apply_record_filters(
                    select(AccidentRecord.district).distinct(),
                    country=country,
                    state=state,
                )
                .where(AccidentRecord.district.is_not(None))
                .order_by(AccidentRecord.district.asc())
            ).all()
            if row[0]
        ]

        years = [
            int(row[0])
            for row in db.execute(
                _apply_record_filters(
                    select(AccidentRecord.year).distinct(),
                    country=country,
                    state=state,
                    district=district,
                ).order_by(AccidentRecord.year.asc())
            ).all()
            if row[0] is not None
        ]

        severities = [
            row[0]
            for row in db.execute(
                _apply_record_filters(
                    select(AccidentRecord.severity).distinct(),
                    country=country,
                    state=state,
                    district=district,
                ).order_by(AccidentRecord.severity.asc())
            ).all()
            if row[0]
        ]
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load filter options."
        ) from exc

    data_available = len(countries) > 0
    return OverviewFilterOptionsResponse(
        data_available=data_available,
        message=(
            "Filter options derived from verified datasets."
            if data_available
            else NO_VERIFIED_DATA_MESSAGE
        ),
        countries=countries,
        states=states,
        districts=districts,
        years=years,
        severities=severities,
    )


@router.get(
    "",
    response_model=OverviewResponse,
    summary="Get Road Safety Overview metrics, trends, map points, and insights",
)
def get_overview_dashboard(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    severity: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OverviewResponse:
    applied = OverviewFiltersApplied(
        country=country,
        state=state,
        district=district,
        year=year,
        severity=severity,
    )

    try:
        totals_row = db.execute(
            _apply_record_filters(
                select(
                    func.count(AccidentRecord.id),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            )
        ).one()
        total_accidents = int(totals_row[0] or 0)
        total_fatalities = int(totals_row[1] or 0)
        total_injuries = int(totals_row[2] or 0)

        total_hotspots = int(
            db.execute(
                _apply_hotspot_filters(
                    select(func.count(HotspotZone.id)),
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                )
            ).scalar_one()
            or 0
        )

        if total_accidents == 0:
            return OverviewResponse(
                data_available=False,
                message=NO_VERIFIED_DATA_MESSAGE,
                filters_applied=applied,
                summary=OverviewSummary(),
                accidents_over_time=[],
                fatalities_over_time=[],
                severity_distribution=[],
                category_distribution=[],
                map_points=[],
                insights=[],
                sources=[],
            )

        trend_rows = db.execute(
            _apply_record_filters(
                select(
                    AccidentRecord.year,
                    func.count(AccidentRecord.id),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            )
            .group_by(AccidentRecord.year)
            .order_by(AccidentRecord.year.asc())
        ).all()

        series = [
            TimeSeriesPoint(
                year=int(row[0]),
                accidents=int(row[1]),
                fatalities=int(row[2]),
                injuries=int(row[3]),
            )
            for row in trend_rows
        ]

        severity_rows = db.execute(
            _apply_record_filters(
                select(AccidentRecord.severity, func.count(AccidentRecord.id)),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            )
            .group_by(AccidentRecord.severity)
            .order_by(func.count(AccidentRecord.id).desc())
        ).all()

        severity_distribution = [
            DistributionItem(
                key=str(row[0]),
                label=_format_label(str(row[0])),
                count=int(row[1]),
                percentage=round((int(row[1]) / total_accidents) * 100.0, 1),
            )
            for row in severity_rows
        ]

        category_rows = db.execute(
            _apply_record_filters(
                select(AccidentRecord.category, func.count(AccidentRecord.id)),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            )
            .where(AccidentRecord.category.is_not(None))
            .group_by(AccidentRecord.category)
            .order_by(func.count(AccidentRecord.id).desc())
            .limit(8)
        ).all()

        categorized_total = sum(int(row[1]) for row in category_rows)
        category_distribution = [
            DistributionItem(
                key=str(row[0]),
                label=_format_label(str(row[0])),
                count=int(row[1]),
                percentage=round((int(row[1]) / categorized_total) * 100.0, 1)
                if categorized_total > 0
                else 0.0,
            )
            for row in category_rows
        ]

        location_col = AccidentRecord.district if state else AccidentRecord.state
        location_rows = db.execute(
            _apply_record_filters(
                select(location_col, func.count(AccidentRecord.id)),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            )
            .where(location_col.is_not(None))
            .group_by(location_col)
            .order_by(func.count(AccidentRecord.id).desc())
        ).all()
        location_breakdown = [(str(row[0]), int(row[1])) for row in location_rows]

        map_rows = db.execute(
            _apply_record_filters(
                select(
                    AccidentRecord.id,
                    AccidentRecord.latitude,
                    AccidentRecord.longitude,
                    AccidentRecord.severity,
                    AccidentRecord.location_label,
                    AccidentRecord.district,
                    AccidentRecord.state,
                    AccidentRecord.year,
                    AccidentRecord.fatalities,
                    AccidentRecord.injuries,
                ),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            )
            .where(
                AccidentRecord.latitude.is_not(None),
                AccidentRecord.longitude.is_not(None),
            )
            .limit(500)
        ).all()

        map_points = [
            MapPoint(
                id=str(row[0]),
                latitude=float(row[1]),
                longitude=float(row[2]),
                severity=str(row[3]),
                label=row[4],
                district=row[5],
                state=str(row[6]),
                year=int(row[7]),
                fatalities=int(row[8]),
                injuries=int(row[9]),
            )
            for row in map_rows
        ]

        source_rows = db.execute(
            _apply_record_filters(
                select(
                    DatasetSource.name,
                    DatasetSource.source_agency,
                    DatasetSource.region_scope,
                    DatasetSource.publication_year,
                ).distinct(),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            ).order_by(DatasetSource.name.asc())
        ).all()

        sources = [
            DatasetAttribution(
                name=str(row[0]),
                source_agency=str(row[1]),
                region_scope=str(row[2]),
                publication_year=int(row[3]) if row[3] is not None else None,
            )
            for row in source_rows
        ]
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load overview data."
        ) from exc

    insights = build_overview_insights(
        total_accidents=total_accidents,
        time_series=series,
        severity_distribution=severity_distribution,
        category_distribution=category_distribution,
        location_breakdown=location_breakdown,
    )

    return OverviewResponse(
        data_available=True,
        message="Overview metrics compiled from verified records.",
        filters_applied=applied,
        summary=OverviewSummary(
            total_accidents=total_accidents,
            total_fatalities=total_fatalities,
            total_injuries=total_injuries,
            total_hotspots=total_hotspots,
        ),
        accidents_over_time=series,
        fatalities_over_time=series,
        severity_distribution=severity_distribution,
        category_distribution=category_distribution,
        map_points=map_points,
        insights=insights,
        sources=sources,
    )
