"""Accident Analysis API endpoints enforcing strict data-level separation."""

from collections import defaultdict
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Select, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.accident import AccidentRecord, DatasetSource
from app.db.models.user import User
from app.schemas.analysis import (
    NO_ANALYSIS_DATA_MESSAGE,
    AnalysisFiltersResponse,
    AnalysisResponse,
    CompareType,
    ComparisonEntitySummary,
    ComparisonResponse,
    DataLevel,
    DataLevelOption,
    FactorGroup,
    FactorItem,
    GeoComparisonItem,
    GeographicAnalysisPayload,
    GeoTrendSeries,
    SeverityBucket,
    TemporalAnalysisPayload,
    TemporalPoint,
)

router = APIRouter(prefix="/analysis", tags=["Accident Analysis"])

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
TIME_BANDS = [
    ("Night (00–05)", range(0, 6)),
    ("Morning (06–11)", range(6, 12)),
    ("Afternoon (12–17)", range(12, 18)),
    ("Evening (18–23)", range(18, 24)),
]

FACTOR_DEFINITIONS = [
    (
        "road_condition",
        "Road Conditions",
        "Surface quality, wet or uneven pavement, potholes, or road layout factors reported at the scene.",
        AccidentRecord.road_condition,
    ),
    (
        "weather_condition",
        "Weather Conditions",
        "Rain, fog, visibility, or extreme weather conditions recorded with the accident.",
        AccidentRecord.weather_condition,
    ),
    (
        "vehicle_factor",
        "Vehicle-Related Factors",
        "Mechanical defects, lighting issues, tyre failure, or vehicle condition recorded by investigators.",
        AccidentRecord.vehicle_factor,
    ),
    (
        "human_factor",
        "Human-Related Factors",
        "Speeding, fatigue, distraction, or rule violations recorded in official reports.",
        AccidentRecord.human_factor,
    ),
    (
        "traffic_condition",
        "Traffic Conditions",
        "Congestion, signal status, pedestrian density, or traffic flow context where recorded.",
        AccidentRecord.traffic_condition,
    ),
]

LEVEL_METADATA: dict[DataLevel, tuple[str, str]] = {
    "incident": (
        "Incident-level records",
        "Individual verified accident reports (supports monthly, day-wise, and time-of-day patterns when timestamps exist).",
    ),
    "district": (
        "District-level aggregates",
        "Official district summary totals (never mixed with individual incident records).",
    ),
    "state": (
        "State-level aggregates",
        "Official state summary totals (never mixed with district or incident records).",
    ),
}


def classify_severity(raw: str) -> str:
    """Map raw severity strings into the four plain-language RoadShield buckets."""
    s = raw.lower().strip()
    if "fatal" in s or "death" in s or "killed" in s:
        return "fatal"
    if "serious" in s or "grievous" in s or "severe" in s:
        return "serious_injury"
    if "minor" in s or "simple" in s or "non_fatal" in s or "slight" in s or "injur" in s:
        return "minor_injury"
    return "other"


def _apply_filters(
    stmt: Select,
    *,
    data_level: DataLevel,
    country: str | None = None,
    state: str | None = None,
    district: str | None = None,
    year: int | None = None,
    severity: str | None = None,
    category: str | None = None,
) -> Select:
    stmt = (
        stmt.join(DatasetSource, AccidentRecord.dataset_id == DatasetSource.id)
        .where(
            DatasetSource.is_verified.is_(True),
            AccidentRecord.data_level == data_level,
        )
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
    if category:
        stmt = stmt.where(AccidentRecord.category == category)
    return stmt


def _format_label(raw: str) -> str:
    return raw.replace("_", " ").strip().title()


@router.get(
    "/filters",
    response_model=AnalysisFiltersResponse,
    summary="List available data levels and filter options without mixing incompatible granularities",
)
def get_analysis_filters(
    data_level: DataLevel = Query(default="incident"),
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisFiltersResponse:
    try:
        level_rows = db.execute(
            select(
                AccidentRecord.data_level,
                func.count(AccidentRecord.id),
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
            )
            .join(DatasetSource, AccidentRecord.dataset_id == DatasetSource.id)
            .where(DatasetSource.is_verified.is_(True))
            .group_by(AccidentRecord.data_level)
        ).all()
        counts_by_level = {
            str(r[0]): (int(r[1]), int(r[2])) for r in level_rows
        }

        available_levels = [
            DataLevelOption(
                key=level_key,
                label=LEVEL_METADATA[level_key][0],
                description=LEVEL_METADATA[level_key][1],
                record_rows=counts_by_level.get(level_key, (0, 0))[0],
                total_accidents=counts_by_level.get(level_key, (0, 0))[1],
            )
            for level_key in ("incident", "district", "state")
        ]

        countries = [
            row[0]
            for row in db.execute(
                _apply_filters(
                    select(AccidentRecord.country).distinct(),
                    data_level=data_level,
                ).order_by(AccidentRecord.country.asc())
            ).all()
            if row[0]
        ]
        states = [
            row[0]
            for row in db.execute(
                _apply_filters(
                    select(AccidentRecord.state).distinct(),
                    data_level=data_level,
                    country=country,
                ).order_by(AccidentRecord.state.asc())
            ).all()
            if row[0]
        ]
        districts = [
            row[0]
            for row in db.execute(
                _apply_filters(
                    select(AccidentRecord.district).distinct(),
                    data_level=data_level,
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
                _apply_filters(
                    select(AccidentRecord.year).distinct(),
                    data_level=data_level,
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
                _apply_filters(
                    select(AccidentRecord.severity).distinct(),
                    data_level=data_level,
                    country=country,
                    state=state,
                    district=district,
                ).order_by(AccidentRecord.severity.asc())
            ).all()
            if row[0]
        ]
        categories = [
            row[0]
            for row in db.execute(
                _apply_filters(
                    select(AccidentRecord.category).distinct(),
                    data_level=data_level,
                    country=country,
                    state=state,
                    district=district,
                )
                .where(AccidentRecord.category.is_not(None))
                .order_by(AccidentRecord.category.asc())
            ).all()
            if row[0]
        ]
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load analysis filters."
        ) from exc

    data_available = counts_by_level.get(data_level, (0, 0))[0] > 0
    return AnalysisFiltersResponse(
        data_level=data_level,
        data_available=data_available,
        message=(
            "Filter options derived strictly from verified records at this data level."
            if data_available
            else NO_ANALYSIS_DATA_MESSAGE
        ),
        available_levels=available_levels,
        countries=countries,
        states=states,
        districts=districts,
        years=years,
        severities=severities,
        categories=categories,
    )


@router.get(
    "",
    response_model=AnalysisResponse,
    summary="Compute temporal, severity, contributing factor, and geographic analysis",
)
def get_analysis_data(
    data_level: DataLevel = Query(default="incident"),
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    severity: str | None = Query(default=None),
    category: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisResponse:
    empty_temporal = TemporalAnalysisPayload(
        yearly=[],
        monthly=[],
        day_of_week=[],
        time_of_day=[],
        timestamp_supported=False,
        timestamp_note=(
            "Monthly, day-wise, and time-of-day patterns are shown only when "
            "verified incident-level records include timestamps."
        ),
    )

    try:
        totals = db.execute(
            _apply_filters(
                select(
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                data_level=data_level,
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
                category=category,
            )
        ).one()

        total_accidents = int(totals[0] or 0)
        total_fatalities = int(totals[1] or 0)
        total_injuries = int(totals[2] or 0)

        if total_accidents == 0:
            return AnalysisResponse(
                data_level=data_level,
                data_available=False,
                message=NO_ANALYSIS_DATA_MESSAGE,
                total_accidents=0,
                total_fatalities=0,
                total_injuries=0,
                temporal=empty_temporal,
                severity_buckets=[],
                severity_raw=[],
                contributing_factors=[],
                unavailable_factors=[label for _, label, _, _ in FACTOR_DEFINITIONS],
                geography=GeographicAnalysisPayload(
                    state_comparisons=[],
                    district_comparisons=[],
                    concentration_note=None,
                    trends=[],
                ),
            )

        # 1. Temporal Analysis — yearly always supported when records exist
        yearly_rows = db.execute(
            _apply_filters(
                select(
                    AccidentRecord.year,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                data_level=data_level,
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
                category=category,
            )
            .group_by(AccidentRecord.year)
            .order_by(AccidentRecord.year.asc())
        ).all()

        yearly_points = [
            TemporalPoint(
                label=str(int(r[0])),
                accidents=int(r[1]),
                fatalities=int(r[2]),
                injuries=int(r[3]),
            )
            for r in yearly_rows
        ]

        # Monthly, Day-of-week, and Time-of-day only on incident-level timestamped records
        monthly_points: list[TemporalPoint] = []
        dow_points: list[TemporalPoint] = []
        tod_points: list[TemporalPoint] = []
        timestamp_supported = False
        timestamp_note = (
            "Monthly, day-wise, and time-of-day distributions are only available for "
            "incident-level records that include timestamps."
        )

        if data_level == "incident":
            ts_rows = db.execute(
                _apply_filters(
                    select(
                        AccidentRecord.occurred_at,
                        AccidentRecord.record_count,
                        AccidentRecord.fatalities,
                        AccidentRecord.injuries,
                    ),
                    data_level="incident",
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                    category=category,
                ).where(AccidentRecord.occurred_at.is_not(None))
            ).all()

            if ts_rows:
                timestamp_supported = True
                timestamp_note = (
                    f"Derived from {len(ts_rows):,} incident-level records with recorded timestamps."
                )
                m_agg: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0])
                d_agg: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0])
                t_agg: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0])

                for row in ts_rows:
                    dt: datetime = row[0]
                    cnt = int(row[1])
                    fat = int(row[2])
                    inj = int(row[3])
                    m_agg[dt.month][0] += cnt
                    m_agg[dt.month][1] += fat
                    m_agg[dt.month][2] += inj
                    d_agg[dt.weekday()][0] += cnt
                    d_agg[dt.weekday()][1] += fat
                    d_agg[dt.weekday()][2] += inj
                    for band_label, hrs in TIME_BANDS:
                        if dt.hour in hrs:
                            t_agg[band_label][0] += cnt
                            t_agg[band_label][1] += fat
                            t_agg[band_label][2] += inj
                            break

                monthly_points = [
                    TemporalPoint(
                        label=MONTH_NAMES[m - 1],
                        accidents=m_agg[m][0],
                        fatalities=m_agg[m][1],
                        injuries=m_agg[m][2],
                    )
                    for m in range(1, 13)
                    if m in m_agg
                ]
                dow_points = [
                    TemporalPoint(
                        label=DAY_NAMES[d],
                        accidents=d_agg[d][0],
                        fatalities=d_agg[d][1],
                        injuries=d_agg[d][2],
                    )
                    for d in range(7)
                    if d in d_agg
                ]
                tod_points = [
                    TemporalPoint(
                        label=band_label,
                        accidents=t_agg[band_label][0],
                        fatalities=t_agg[band_label][1],
                        injuries=t_agg[band_label][2],
                    )
                    for band_label, _ in TIME_BANDS
                    if band_label in t_agg
                ]

        # 2. Severity Analysis
        sev_rows = db.execute(
            _apply_filters(
                select(
                    AccidentRecord.severity,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                ),
                data_level=data_level,
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
                category=category,
            )
            .group_by(AccidentRecord.severity)
            .order_by(func.sum(AccidentRecord.record_count).desc())
        ).all()

        severity_raw = [
            FactorItem(
                value=_format_label(str(r[0])),
                count=int(r[1]),
                percentage=round((int(r[1]) / total_accidents) * 100.0, 1),
            )
            for r in sev_rows
        ]

        bucket_totals: dict[str, int] = {
            "fatal": 0,
            "serious_injury": 0,
            "minor_injury": 0,
            "other": 0,
        }
        for r in sev_rows:
            bucket_totals[classify_severity(str(r[0]))] += int(r[1])

        bucket_specs = [
            ("fatal", "Fatal accidents", "Collisions resulting in one or more recorded fatalities."),
            ("serious_injury", "Serious injury accidents", "Grievous or severe injury collisions without recorded fatality."),
            ("minor_injury", "Minor injury accidents", "Slight or simple injury collisions recorded in the dataset."),
            ("other", "Other recorded categories", "Property damage or other classifications reported by the source."),
        ]
        severity_buckets = [
            SeverityBucket(
                key=key,  # type: ignore[arg-type]
                label=label,
                count=bucket_totals[key],
                percentage=round((bucket_totals[key] / total_accidents) * 100.0, 1),
                explanation=explanation,
            )
            for key, label, explanation in bucket_specs
            if bucket_totals[key] > 0
        ]

        # 3. Contributing Factor Analysis — only populated dimensions
        contributing_factors: list[FactorGroup] = []
        unavailable_factors: list[str] = []

        for key, label, explanation, col in FACTOR_DEFINITIONS:
            f_rows = db.execute(
                _apply_filters(
                    select(col, func.coalesce(func.sum(AccidentRecord.record_count), 0)),
                    data_level=data_level,
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                    category=category,
                )
                .where(col.is_not(None))
                .group_by(col)
                .order_by(func.sum(AccidentRecord.record_count).desc())
                .limit(10)
            ).all()

            labeled_total = sum(int(r[1]) for r in f_rows)
            if labeled_total == 0:
                unavailable_factors.append(label)
            else:
                contributing_factors.append(
                    FactorGroup(
                        key=key,  # type: ignore[arg-type]
                        label=label,
                        explanation=explanation,
                        total_labeled=labeled_total,
                        items=[
                            FactorItem(
                                value=str(r[0]),
                                count=int(r[1]),
                                percentage=round((int(r[1]) / labeled_total) * 100.0, 1),
                            )
                            for r in f_rows
                        ],
                    )
                )

        # 4. Geographic Analysis — strictly within the selected data_level
        state_rows = db.execute(
            _apply_filters(
                select(
                    AccidentRecord.state,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                data_level=data_level,
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
                category=category,
            )
            .group_by(AccidentRecord.state)
            .order_by(func.sum(AccidentRecord.record_count).desc())
            .limit(15)
        ).all()

        state_comparisons = [
            GeoComparisonItem(
                name=str(r[0]),
                level="state",
                accidents=int(r[1]),
                fatalities=int(r[2]),
                injuries=int(r[3]),
                share_percentage=round((int(r[1]) / total_accidents) * 100.0, 1),
            )
            for r in state_rows
        ]

        district_comparisons: list[GeoComparisonItem] = []
        if data_level in ("incident", "district"):
            dist_rows = db.execute(
                _apply_filters(
                    select(
                        AccidentRecord.district,
                        func.coalesce(func.sum(AccidentRecord.record_count), 0),
                        func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                        func.coalesce(func.sum(AccidentRecord.injuries), 0),
                    ),
                    data_level=data_level,
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                    category=category,
                )
                .where(AccidentRecord.district.is_not(None))
                .group_by(AccidentRecord.district)
                .order_by(func.sum(AccidentRecord.record_count).desc())
                .limit(15)
            ).all()

            district_comparisons = [
                GeoComparisonItem(
                    name=str(r[0]),
                    level="district",
                    accidents=int(r[1]),
                    fatalities=int(r[2]),
                    injuries=int(r[3]),
                    share_percentage=round((int(r[1]) / total_accidents) * 100.0, 1),
                )
                for r in dist_rows
            ]

        concentration_note: str | None = None
        top_list = district_comparisons if (state and district_comparisons) else state_comparisons
        if len(top_list) >= 2:
            lead = top_list[0]
            concentration_note = (
                f"{lead.name} accounts for {lead.share_percentage:.1f}% of recorded "
                f"accidents ({lead.accidents:,} of {total_accidents:,}) within the "
                f"current {LEVEL_METADATA[data_level][0].lower()} view."
            )

        # Top-3 location year trends
        trends: list[GeoTrendSeries] = []
        target_col = AccidentRecord.district if (state and district_comparisons) else AccidentRecord.state
        top_names = [item.name for item in top_list[:3]]
        if top_names and len(yearly_points) >= 2:
            tr_rows = db.execute(
                _apply_filters(
                    select(
                        target_col,
                        AccidentRecord.year,
                        func.coalesce(func.sum(AccidentRecord.record_count), 0),
                        func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                        func.coalesce(func.sum(AccidentRecord.injuries), 0),
                    ),
                    data_level=data_level,
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                    category=category,
                )
                .where(target_col.in_(top_names))
                .group_by(target_col, AccidentRecord.year)
                .order_by(AccidentRecord.year.asc())
            ).all()

            grouped_trends: dict[str, list[TemporalPoint]] = defaultdict(list)
            for row in tr_rows:
                grouped_trends[str(row[0])].append(
                    TemporalPoint(
                        label=str(int(row[1])),
                        accidents=int(row[2]),
                        fatalities=int(row[3]),
                        injuries=int(row[4]),
                    )
                )
            trends = [
                GeoTrendSeries(location=name, yearly=grouped_trends[name])
                for name in top_names
                if grouped_trends[name]
            ]
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load analysis data."
        ) from exc

    return AnalysisResponse(
        data_level=data_level,
        data_available=True,
        message=f"Analysis computed strictly from verified {LEVEL_METADATA[data_level][0].lower()}.",
        total_accidents=total_accidents,
        total_fatalities=total_fatalities,
        total_injuries=total_injuries,
        temporal=TemporalAnalysisPayload(
            yearly=yearly_points,
            monthly=monthly_points,
            day_of_week=dow_points,
            time_of_day=tod_points,
            timestamp_supported=timestamp_supported,
            timestamp_note=timestamp_note,
        ),
        severity_buckets=severity_buckets,
        severity_raw=severity_raw,
        contributing_factors=contributing_factors,
        unavailable_factors=unavailable_factors,
        geography=GeographicAnalysisPayload(
            state_comparisons=state_comparisons,
            district_comparisons=district_comparisons,
            concentration_note=concentration_note,
            trends=trends,
        ),
    )


def _query_entity_summary(
    db: Session,
    *,
    data_level: DataLevel,
    compare_type: CompareType,
    value: str,
    country: str | None,
    state: str | None,
) -> ComparisonEntitySummary | None:
    kwargs: dict[str, Any] = {
        "data_level": data_level,
        "country": country,
        "state": state,
    }
    if compare_type == "year":
        kwargs["year"] = int(value)
    elif compare_type == "district":
        kwargs["district"] = value
    else:
        kwargs["category"] = value

    totals = db.execute(
        _apply_filters(
            select(
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
                func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                func.coalesce(func.sum(AccidentRecord.injuries), 0),
            ),
            **kwargs,
        )
    ).one()
    acc = int(totals[0] or 0)
    if acc == 0:
        return None

    sev_rows = db.execute(
        _apply_filters(
            select(
                AccidentRecord.severity,
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
            ),
            **kwargs,
        )
        .group_by(AccidentRecord.severity)
        .order_by(func.sum(AccidentRecord.record_count).desc())
    ).all()

    return ComparisonEntitySummary(
        label=_format_label(value) if compare_type == "category" else value,
        accidents=acc,
        fatalities=int(totals[1] or 0),
        injuries=int(totals[2] or 0),
        severity_breakdown=[
            FactorItem(
                value=_format_label(str(r[0])),
                count=int(r[1]),
                percentage=round((int(r[1]) / acc) * 100.0, 1),
            )
            for r in sev_rows
        ],
    )


@router.get(
    "/compare",
    response_model=ComparisonResponse,
    summary="Compare two years, districts, or accident categories within the same data level",
)
def compare_entities(
    data_level: DataLevel = Query(default="incident"),
    compare_type: CompareType = Query(default="year"),
    value_a: str = Query(..., min_length=1),
    value_b: str = Query(..., min_length=1),
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComparisonResponse:
    try:
        entity_a = _query_entity_summary(
            db,
            data_level=data_level,
            compare_type=compare_type,
            value=value_a,
            country=country,
            state=state,
        )
        entity_b = _query_entity_summary(
            db,
            data_level=data_level,
            compare_type=compare_type,
            value=value_b,
            country=country,
            state=state,
        )
    except ValueError:
        return ComparisonResponse(
            data_level=data_level,
            compare_type=compare_type,
            data_available=False,
            message="Please select two valid years to compare.",
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to compare records."
        ) from exc

    if not entity_a or not entity_b:
        return ComparisonResponse(
            data_level=data_level,
            compare_type=compare_type,
            data_available=False,
            message=NO_ANALYSIS_DATA_MESSAGE,
            entity_a=entity_a,
            entity_b=entity_b,
        )

    diff = entity_b.accidents - entity_a.accidents
    diff_pct = round((diff / entity_a.accidents) * 100.0, 1) if entity_a.accidents > 0 else None
    direction = "higher" if diff > 0 else "lower" if diff < 0 else "equal to"
    summary_text = (
        f"{entity_b.label} has {entity_b.accidents:,} recorded accidents, which is "
        f"{direction} {entity_a.label} ({entity_a.accidents:,})"
        + (f" ({abs(diff_pct):.1f}% difference)." if diff_pct is not None and diff != 0 else ".")
    )

    return ComparisonResponse(
        data_level=data_level,
        compare_type=compare_type,
        data_available=True,
        message="Comparison generated from verified records at the same data level.",
        entity_a=entity_a,
        entity_b=entity_b,
        accident_diff=diff,
        accident_diff_pct=diff_pct,
        summary_text=summary_text,
    )
