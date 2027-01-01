"""Geographic map data endpoints backed strictly by verified records and PostGIS-ready queries."""

from collections import defaultdict
import json
import math
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Select, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.accident import AccidentRecord, DatasetSource, HotspotZone
from app.db.models.user import User
from app.schemas.map import (
    NO_VERIFIED_MAP_DATA_MESSAGE,
    AccidentMapPoint,
    DensityCell,
    DistrictAggregate,
    HotspotFeature,
    MapBounds,
    MapDataResponse,
    MapFilterOptionsResponse,
    StateChoroplethResponse,
)
from app.services.state_choropleth_service import fetch_state_choropleth

router = APIRouter(prefix="/map", tags=["Accident Map"])

DENSITY_GRID_DEG = 0.1  # ~11 km deterministic grid bin in EPSG:4326
MAX_RETURNED_POINTS = 2000


def _apply_record_filters(
    stmt: Select,
    *,
    country: str | None = None,
    state: str | None = None,
    district: str | None = None,
    year: int | None = None,
    severity: str | None = None,
    category: str | None = None,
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
    if category:
        stmt = stmt.where(AccidentRecord.category == category)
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


def _safe_parse_json_dict(raw: str | None) -> dict[str, Any] | None:
    if not raw:
        return None
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


def compute_density_cells(points: list[AccidentMapPoint], grid_deg: float = DENSITY_GRID_DEG) -> list[DensityCell]:
    """Aggregate exact verified coordinates into deterministic WGS 84 grid cells."""
    if not points:
        return []

    buckets: dict[tuple[int, int], dict[str, int]] = defaultdict(
        lambda: {"count": 0, "fatal_count": 0}
    )
    for point in points:
        lat_idx = math.floor(point.latitude / grid_deg)
        lng_idx = math.floor(point.longitude / grid_deg)
        bucket = buckets[(lat_idx, lng_idx)]
        bucket["count"] += 1
        if "fatal" in point.severity.lower():
            bucket["fatal_count"] += 1

    max_count = max(item["count"] for item in buckets.values())
    cells: list[DensityCell] = []
    for (lat_idx, lng_idx), stats in sorted(buckets.items()):
        lat_min = round(lat_idx * grid_deg, 6)
        lat_max = round((lat_idx + 1) * grid_deg, 6)
        lng_min = round(lng_idx * grid_deg, 6)
        lng_max = round((lng_idx + 1) * grid_deg, 6)
        cells.append(
            DensityCell(
                id=f"{lat_idx}:{lng_idx}",
                lat_min=lat_min,
                lat_max=lat_max,
                lng_min=lng_min,
                lng_max=lng_max,
                center_lat=round((lat_min + lat_max) / 2.0, 6),
                center_lng=round((lng_min + lng_max) / 2.0, 6),
                count=stats["count"],
                fatal_count=stats["fatal_count"],
                intensity=round(stats["count"] / max_count, 3) if max_count > 0 else 0.0,
            )
        )
    return cells


@router.get(
    "/filters",
    response_model=MapFilterOptionsResponse,
    summary="List map filter options supported strictly by verified data",
)
def get_map_filters(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MapFilterOptionsResponse:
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
        categories = [
            row[0]
            for row in db.execute(
                _apply_record_filters(
                    select(AccidentRecord.category).distinct(),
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
            "Database is unreachable. Start PostgreSQL / PostGIS to load map filters."
        ) from exc

    available = len(countries) > 0
    return MapFilterOptionsResponse(
        data_available=available,
        message=(
            "Filter options derived from verified records."
            if available
            else NO_VERIFIED_MAP_DATA_MESSAGE
        ),
        countries=countries,
        states=states,
        districts=districts,
        years=years,
        severities=severities,
        categories=categories,
    )


@router.get(
    "/data",
    response_model=MapDataResponse,
    summary="Fetch verified map markers, district aggregates, density grid, and hotspots",
)
def get_map_data(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    severity: str | None = Query(default=None),
    category: str | None = Query(default=None),
    min_lat: float | None = Query(default=None, ge=-90, le=90),
    min_lng: float | None = Query(default=None, ge=-180, le=180),
    max_lat: float | None = Query(default=None, ge=-90, le=90),
    max_lng: float | None = Query(default=None, ge=-180, le=180),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MapDataResponse:
    methodology_note = (
        "Exact coordinates are plotted only when geometry_precision='exact'. "
        "District-only records are aggregated without inventing coordinates. "
        f"Density cells use deterministic {DENSITY_GRID_DEG}° WGS 84 grid bins."
    )

    try:
        total_matching = int(
            db.execute(
                _apply_record_filters(
                    select(func.count(AccidentRecord.id)),
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                    category=category,
                )
            ).scalar_one()
            or 0
        )

        # Exact-coordinate points ONLY (never fabricate positions for district-only rows)
        exact_stmt = _apply_record_filters(
            select(
                AccidentRecord.id,
                AccidentRecord.latitude,
                AccidentRecord.longitude,
                AccidentRecord.location_label,
                AccidentRecord.country,
                AccidentRecord.state,
                AccidentRecord.district,
                AccidentRecord.year,
                AccidentRecord.occurred_at,
                AccidentRecord.severity,
                AccidentRecord.category,
                AccidentRecord.fatalities,
                AccidentRecord.injuries,
                AccidentRecord.contributing_factors,
                DatasetSource.name,
                DatasetSource.source_agency,
                DatasetSource.publication_year,
            ),
            country=country,
            state=state,
            district=district,
            year=year,
            severity=severity,
            category=category,
        ).where(
            AccidentRecord.geometry_precision == "exact",
            AccidentRecord.latitude.is_not(None),
            AccidentRecord.longitude.is_not(None),
        )

        if None not in (min_lat, min_lng, max_lat, max_lng):
            envelope = func.ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)
            exact_stmt = exact_stmt.where(
                AccidentRecord.geom.is_not(None),
                func.ST_Intersects(AccidentRecord.geom, envelope),
            )

        exact_count = int(
            db.execute(
                _apply_record_filters(
                    select(func.count(AccidentRecord.id)),
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                    severity=severity,
                    category=category,
                ).where(
                    AccidentRecord.geometry_precision == "exact",
                    AccidentRecord.latitude.is_not(None),
                    AccidentRecord.longitude.is_not(None),
                )
            ).scalar_one()
            or 0
        )

        exact_rows = db.execute(exact_stmt.limit(MAX_RETURNED_POINTS)).all()

        points = [
            AccidentMapPoint(
                id=str(row[0]),
                latitude=float(row[1]),
                longitude=float(row[2]),
                location_label=row[3],
                country=str(row[4]),
                state=str(row[5]),
                district=row[6],
                year=int(row[7]),
                occurred_at=row[8],
                severity=str(row[9]),
                category=row[10],
                fatalities=int(row[11]),
                injuries=int(row[12]),
                contributing_factors=row[13],
                source_name=str(row[14]),
                source_agency=str(row[15]),
                publication_year=int(row[16]) if row[16] is not None else None,
            )
            for row in exact_rows
        ]

        # District-level aggregation for records lacking exact coordinates
        district_rows = db.execute(
            _apply_record_filters(
                select(
                    AccidentRecord.country,
                    AccidentRecord.state,
                    AccidentRecord.district,
                    AccidentRecord.severity,
                    AccidentRecord.year,
                    func.count(AccidentRecord.id),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                    DatasetSource.name,
                ),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
                category=category,
            )
            .where(
                (AccidentRecord.geometry_precision != "exact")
                | AccidentRecord.latitude.is_(None)
                | AccidentRecord.longitude.is_(None)
            )
            .group_by(
                AccidentRecord.country,
                AccidentRecord.state,
                AccidentRecord.district,
                AccidentRecord.severity,
                AccidentRecord.year,
                DatasetSource.name,
            )
        ).all()

        agg_map: dict[tuple[str, str, str], dict[str, Any]] = {}
        district_only_count = 0
        for row in district_rows:
            c_val = str(row[0])
            s_val = str(row[1])
            d_val = str(row[2]) if row[2] else "District unspecified"
            sev_val = str(row[3])
            yr_val = int(row[4])
            cnt = int(row[5])
            fat = int(row[6])
            inj = int(row[7])
            src = str(row[8])
            district_only_count += cnt

            key = (c_val, s_val, d_val)
            entry = agg_map.setdefault(
                key,
                {
                    "country": c_val,
                    "state": s_val,
                    "district": d_val,
                    "record_count": 0,
                    "fatalities": 0,
                    "injuries": 0,
                    "severity_distribution": defaultdict(int),
                    "years": set(),
                    "sources": set(),
                },
            )
            entry["record_count"] += cnt
            entry["fatalities"] += fat
            entry["injuries"] += inj
            entry["severity_distribution"][sev_val] += cnt
            entry["years"].add(yr_val)
            entry["sources"].add(src)

        district_aggregates = [
            DistrictAggregate(
                country=item["country"],
                state=item["state"],
                district=item["district"],
                record_count=item["record_count"],
                fatalities=item["fatalities"],
                injuries=item["injuries"],
                severity_distribution=dict(item["severity_distribution"]),
                years=sorted(item["years"]),
                sources=sorted(item["sources"]),
            )
            for item in sorted(
                agg_map.values(),
                key=lambda x: x["record_count"],
                reverse=True,
            )
        ]

        # Verified hotspots with documented methodology
        hotspot_rows = db.execute(
            _apply_hotspot_filters(
                select(
                    HotspotZone.id,
                    HotspotZone.hotspot_code,
                    HotspotZone.label,
                    HotspotZone.country,
                    HotspotZone.state,
                    HotspotZone.district,
                    HotspotZone.year,
                    HotspotZone.severity,
                    HotspotZone.accident_count,
                    HotspotZone.center_lat,
                    HotspotZone.center_lng,
                    HotspotZone.boundary_geojson,
                    HotspotZone.severity_breakdown,
                    HotspotZone.analysis_period,
                    HotspotZone.method,
                    DatasetSource.name,
                    DatasetSource.source_agency,
                ),
                country=country,
                state=state,
                district=district,
                year=year,
                severity=severity,
            ).order_by(HotspotZone.accident_count.desc())
        ).all()

        hotspots: list[HotspotFeature] = []
        for row in hotspot_rows:
            raw_sev = _safe_parse_json_dict(row[12])
            sev_dist: dict[str, int] = {}
            if raw_sev:
                for k, v in raw_sev.items():
                    if isinstance(v, (int, float)):
                        sev_dist[str(k)] = int(v)
            hotspots.append(
                HotspotFeature(
                    id=str(row[0]),
                    hotspot_code=str(row[1]) if row[1] else str(row[0])[:8].upper(),
                    label=str(row[2]),
                    country=str(row[3]),
                    state=str(row[4]),
                    district=row[5],
                    year=int(row[6]) if row[6] is not None else None,
                    severity=row[7],
                    accident_count=int(row[8]),
                    center_lat=float(row[9]),
                    center_lng=float(row[10]),
                    boundary_geojson=_safe_parse_json_dict(row[11]),
                    severity_distribution=sev_dist,
                    analysis_period=row[13],
                    method=row[14],
                    source_name=str(row[15]),
                    source_agency=str(row[16]),
                )
            )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load map data."
        ) from exc

    density_cells = compute_density_cells(points)

    bounds: MapBounds | None = None
    coord_lats = [p.latitude for p in points] + [h.center_lat for h in hotspots]
    coord_lngs = [p.longitude for p in points] + [h.center_lng for h in hotspots]
    if coord_lats and coord_lngs:
        bounds = MapBounds(
            min_lat=min(coord_lats),
            min_lng=min(coord_lngs),
            max_lat=max(coord_lats),
            max_lng=max(coord_lngs),
        )

    if exact_count > 0 and district_only_count > 0:
        precision_mode = "mixed"
    elif exact_count > 0:
        precision_mode = "exact"
    elif district_only_count > 0:
        precision_mode = "district"
    else:
        precision_mode = "none"

    data_available = total_matching > 0 or len(hotspots) > 0
    return MapDataResponse(
        data_available=data_available,
        message=(
            "Verified geographic data loaded."
            if data_available
            else NO_VERIFIED_MAP_DATA_MESSAGE
        ),
        precision_mode=precision_mode,
        total_matching_records=total_matching,
        exact_coordinate_count=exact_count,
        district_only_count=district_only_count,
        points=points,
        points_truncated=exact_count > len(points),
        district_aggregates=district_aggregates,
        hotspots=hotspots,
        density_cells=density_cells,
        bounds=bounds,
        density_grid_degrees=DENSITY_GRID_DEG,
        methodology_note=methodology_note,
    )


@router.get(
    "/state-choropleth",
    response_model=StateChoroplethResponse,
    summary="State/UT annual accident statistics choropleth GeoJSON (aggregated 2021–2024 data)",
)
def get_state_choropleth(
    year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StateChoroplethResponse:
    try:
        return fetch_state_choropleth(db, year=year)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to load State/UT choropleth boundaries."
        ) from exc
