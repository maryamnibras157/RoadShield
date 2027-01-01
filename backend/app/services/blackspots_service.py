"""Read-only query helpers reading exclusively from official_blackspots and dataset_sources."""

from __future__ import annotations

import re
import uuid

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.models.accident import DatasetSource
from app.db.models.blackspot import OfficialBlackspot
from app.schemas.blackspots import (
    BlackspotBreakdownFilters,
    BlackspotBreakdownResponse,
    BlackspotDataQualitySummary,
    BlackspotDistrictBreakdownItem,
    BlackspotDistrictsResponse,
    BlackspotHighwayBreakdownItem,
    BlackspotItem,
    BlackspotListResponse,
    BlackspotPrecisionBreakdown,
    BlackspotSortField,
    BlackspotSortOrder,
    BlackspotSourceMeta,
    BlackspotStateBreakdownItem,
    BlackspotStatesResponse,
    BlackspotSummaryResponse,
    BlackspotTopFatalityItem,
    GeographicPrecision,
)

BREAKDOWN_METHODOLOGY_NOTE = (
    "Aggregations are computed directly in PostgreSQL from official_blackspots (2016–2018) "
    "using reported totals verbatim; NULL values are never fabricated into estimates. "
    "District groups use (state, district_traffic_unit). Highway groups use "
    "road_number_normalized falling back to trimmed road_number_raw; entries stored only "
    "as 'NH' without a route number are flagged as unspecified highway numbers, and distinct "
    "published notations (e.g., 'NH-44' vs. '44') are preserved without speculative merging. "
    "Record counts represent official blackspot reference entries, not individual accidents "
    "or calculated crash rates."
)

BLACKSPOT_DISCLAIMER = (
    "Official MoRTH top-ten highway blackspot reference dataset for 2016–2018 only. "
    "NOT individual accident records, NOT State/UT annual totals (2021–2024), and contains "
    "NO latitude, longitude, or PostGIS coordinates. Chainage values are preserved verbatim "
    "as text; has_chainage_format_note flags non-plain-numeric formatting (including valid "
    "conventional highway notations such as 114+750 and 508/8)."
)

UNREPORTED_STATES_NOTE = (
    "Per official MoRTH metadata, six States/UTs did not report blackspot information in "
    "this 2016–2018 resource: Andaman and Nicobar Islands, Dadra and Nagar Haveli, "
    "Daman and Diu, Lakshadweep, Puducherry, and Sikkim."
)

SORT_MAP = {
    "source_row_number": OfficialBlackspot.source_row_number,
    "state": OfficialBlackspot.state,
    "district_traffic_unit": OfficialBlackspot.district_traffic_unit,
    "accidents_total_reported": OfficialBlackspot.accidents_total_reported,
    "fatalities_total_reported": OfficialBlackspot.fatalities_total_reported,
}

_SHA256_RE = re.compile(r"SHA-256:\s*([0-9a-f]{64})", re.IGNORECASE)


def _get_verified_blackspot_dataset(db: Session) -> DatasetSource:
    dataset = db.execute(
        select(DatasetSource)
        .join(OfficialBlackspot, OfficialBlackspot.dataset_id == DatasetSource.id)
        .where(DatasetSource.is_verified.is_(True))
        .order_by(
            DatasetSource.publication_year.desc().nullslast(),
            DatasetSource.imported_at.desc().nullslast(),
            DatasetSource.id.asc(),
        )
        .limit(1)
    ).scalar_one_or_none()
    if dataset is None:
        raise NotFoundError(
            "No verified official blackspot reference dataset is currently loaded."
        )
    return dataset


def _extract_sha256(notes: str | None) -> str | None:
    if not notes:
        return None
    match = _SHA256_RE.search(notes)
    return match.group(1).lower() if match else None


def _build_source_meta(dataset: DatasetSource) -> BlackspotSourceMeta:
    return BlackspotSourceMeta(
        dataset_id=str(dataset.id),
        name=dataset.name,
        original_title=dataset.original_title,
        source_agency=dataset.source_agency,
        source_url=dataset.source_url,
        publication_year=dataset.publication_year,
        assessment_period="2016-2018",
        data_granularity="blackspot",
        sha256_checksum=_extract_sha256(dataset.notes),
        disclaimer=BLACKSPOT_DISCLAIMER,
    )


def _to_item(row: OfficialBlackspot, source: BlackspotSourceMeta) -> BlackspotItem:
    return BlackspotItem(
        id=str(row.id),
        source_row_number=row.source_row_number,
        country=row.country,
        source_state=row.source_state,
        state=row.state,
        district_raw=row.district_raw,
        district_traffic_unit=row.district_traffic_unit,
        police_station_raw=row.police_station_raw,
        police_station=row.police_station,
        road_number_raw=row.road_number_raw,
        road_number_normalized=row.road_number_normalized,
        location_name_raw=row.location_name_raw,
        location_name=row.location_name,
        chainage_start_raw=row.chainage_start_raw,
        chainage_end_raw=row.chainage_end_raw,
        accidents_2016=row.accidents_2016,
        accidents_2017=row.accidents_2017,
        accidents_2018=row.accidents_2018,
        accidents_total_reported=row.accidents_total_reported,
        fatalities_2016=row.fatalities_2016,
        fatalities_2017=row.fatalities_2017,
        fatalities_2018=row.fatalities_2018,
        fatalities_total_reported=row.fatalities_total_reported,
        has_accident_sum_mismatch=row.has_accident_sum_mismatch,
        has_fatality_sum_mismatch=row.has_fatality_sum_mismatch,
        has_chainage_format_note=row.has_chainage_format_note,
        geographic_precision=row.geographic_precision,  # type: ignore[arg-type]
        assessment_period=row.assessment_period,
        source=source,
    )


def _build_blackspot_filters(
    dataset_id: uuid.UUID,
    *,
    state: str | None = None,
    district: str | None = None,
    road_number: str | None = None,
    search: str | None = None,
    has_accident_sum_mismatch: bool | None = None,
    has_fatality_sum_mismatch: bool | None = None,
    geographic_precision: GeographicPrecision | None = None,
) -> list:
    filters = [OfficialBlackspot.dataset_id == dataset_id]
    if state and state.strip():
        target = state.strip().lower()
        filters.append(
            or_(
                func.lower(OfficialBlackspot.state) == target,
                func.lower(func.trim(OfficialBlackspot.source_state)) == target,
            )
        )
    if district and district.strip():
        filters.append(
            func.lower(OfficialBlackspot.district_traffic_unit) == district.strip().lower()
        )
    if road_number and road_number.strip():
        rn = road_number.strip().lower()
        filters.append(
            or_(
                func.lower(OfficialBlackspot.road_number_normalized) == rn,
                func.lower(func.trim(OfficialBlackspot.road_number_raw)) == rn,
            )
        )
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                OfficialBlackspot.location_name.ilike(pattern),
                OfficialBlackspot.location_name_raw.ilike(pattern),
                OfficialBlackspot.police_station.ilike(pattern),
            )
        )
    if has_accident_sum_mismatch is not None:
        filters.append(
            OfficialBlackspot.has_accident_sum_mismatch.is_(has_accident_sum_mismatch)
        )
    if has_fatality_sum_mismatch is not None:
        filters.append(
            OfficialBlackspot.has_fatality_sum_mismatch.is_(has_fatality_sum_mismatch)
        )
    if geographic_precision is not None:
        filters.append(OfficialBlackspot.geographic_precision == geographic_precision)
    return filters


def fetch_blackspots(
    db: Session,
    *,
    state: str | None = None,
    district: str | None = None,
    road_number: str | None = None,
    search: str | None = None,
    has_accident_sum_mismatch: bool | None = None,
    has_fatality_sum_mismatch: bool | None = None,
    geographic_precision: GeographicPrecision | None = None,
    sort_by: BlackspotSortField = "source_row_number",
    sort_order: BlackspotSortOrder = "asc",
    limit: int = 50,
    offset: int = 0,
) -> BlackspotListResponse:
    dataset = _get_verified_blackspot_dataset(db)
    source = _build_source_meta(dataset)

    filters = _build_blackspot_filters(
        dataset.id,
        state=state,
        district=district,
        road_number=road_number,
        search=search,
        has_accident_sum_mismatch=has_accident_sum_mismatch,
        has_fatality_sum_mismatch=has_fatality_sum_mismatch,
        geographic_precision=geographic_precision,
    )

    total_count = int(
        db.execute(select(func.count(OfficialBlackspot.id)).where(*filters)).scalar_one()
    )

    col = SORT_MAP[sort_by]
    order_expr = col.asc().nullslast() if sort_order == "asc" else col.desc().nullslast()

    rows = db.execute(
        select(OfficialBlackspot)
        .where(*filters)
        .order_by(order_expr, OfficialBlackspot.source_row_number.asc())
        .limit(limit)
        .offset(offset)
    ).scalars().all()

    return BlackspotListResponse(
        total_count=total_count,
        limit=limit,
        offset=offset,
        sort_by=sort_by,
        sort_order=sort_order,
        items=[_to_item(r, source) for r in rows],
        source=source,
    )


def fetch_blackspot_by_id(db: Session, blackspot_id: uuid.UUID) -> BlackspotItem:
    dataset = _get_verified_blackspot_dataset(db)
    source = _build_source_meta(dataset)

    row = db.execute(
        select(OfficialBlackspot).where(
            OfficialBlackspot.dataset_id == dataset.id,
            OfficialBlackspot.id == blackspot_id,
        )
    ).scalar_one_or_none()
    if row is None:
        raise NotFoundError(f"Official blackspot record '{blackspot_id}' was not found.")
    return _to_item(row, source)


def fetch_blackspot_states(db: Session) -> BlackspotStatesResponse:
    dataset = _get_verified_blackspot_dataset(db)
    source = _build_source_meta(dataset)
    states = [
        r[0]
        for r in db.execute(
            select(OfficialBlackspot.state)
            .where(OfficialBlackspot.dataset_id == dataset.id)
            .distinct()
            .order_by(OfficialBlackspot.state.asc())
        ).all()
    ]
    return BlackspotStatesResponse(
        total_count=len(states),
        states=states,
        source=source,
    )


def fetch_blackspot_districts(
    db: Session,
    *,
    state: str | None = None,
) -> BlackspotDistrictsResponse:
    dataset = _get_verified_blackspot_dataset(db)
    source = _build_source_meta(dataset)
    filters = [OfficialBlackspot.dataset_id == dataset.id]
    state_filter = state.strip() if state and state.strip() else None
    if state_filter:
        filters.append(func.lower(OfficialBlackspot.state) == state_filter.lower())
    districts = [
        r[0]
        for r in db.execute(
            select(OfficialBlackspot.district_traffic_unit)
            .where(*filters)
            .distinct()
            .order_by(OfficialBlackspot.district_traffic_unit.asc())
        ).all()
    ]
    return BlackspotDistrictsResponse(
        state_filter=state_filter,
        total_count=len(districts),
        districts=districts,
        source=source,
    )


def fetch_blackspot_summary(db: Session) -> BlackspotSummaryResponse:
    dataset = _get_verified_blackspot_dataset(db)
    source = _build_source_meta(dataset)

    agg = db.execute(
        select(
            func.count(OfficialBlackspot.id),
            func.count(func.distinct(OfficialBlackspot.source_state)),
            func.count(func.distinct(OfficialBlackspot.state)),
            func.coalesce(func.sum(OfficialBlackspot.accidents_total_reported), 0),
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0),
            func.count(case((OfficialBlackspot.has_accident_sum_mismatch.is_(True), 1))),
            func.count(case((OfficialBlackspot.has_fatality_sum_mismatch.is_(True), 1))),
            func.count(case((OfficialBlackspot.has_chainage_format_note.is_(True), 1))),
            func.count(case((OfficialBlackspot.geographic_precision == "chainage", 1))),
            func.count(case((OfficialBlackspot.geographic_precision == "location_name", 1))),
        ).where(OfficialBlackspot.dataset_id == dataset.id)
    ).one()

    return BlackspotSummaryResponse(
        total_records=int(agg[0] or 0),
        distinct_source_states=int(agg[1] or 0),
        distinct_canonical_states=int(agg[2] or 0),
        assessment_period="2016-2018",
        total_reported_accidents=int(agg[3] or 0),
        total_reported_fatalities=int(agg[4] or 0),
        accident_sum_mismatch_count=int(agg[5] or 0),
        fatality_sum_mismatch_count=int(agg[6] or 0),
        chainage_format_note_count=int(agg[7] or 0),
        geographic_precision_breakdown=BlackspotPrecisionBreakdown(
            chainage=int(agg[8] or 0),
            location_name=int(agg[9] or 0),
        ),
        unreported_states_note=UNREPORTED_STATES_NOTE,
        source=source,
    )


def fetch_blackspot_breakdown(
    db: Session,
    *,
    state: str | None = None,
    district: str | None = None,
    road_number: str | None = None,
    top_limit: int = 15,
) -> BlackspotBreakdownResponse:
    """Compute SQL-side State, District, Highway, Fatality, and Data-Quality breakdowns."""
    dataset = _get_verified_blackspot_dataset(db)
    source = _build_source_meta(dataset)

    clean_state = state.strip() if state and state.strip() else None
    clean_district = district.strip() if district and district.strip() else None
    clean_road = road_number.strip() if road_number and road_number.strip() else None

    filters = _build_blackspot_filters(
        dataset.id,
        state=clean_state,
        district=clean_district,
        road_number=clean_road,
    )

    highway_expr = func.coalesce(
        func.nullif(func.btrim(OfficialBlackspot.road_number_normalized), ""),
        func.nullif(func.btrim(OfficialBlackspot.road_number_raw), ""),
        "Unspecified",
    )
    is_unspecified_expr = or_(
        OfficialBlackspot.road_number_normalized.is_(None),
        func.btrim(OfficialBlackspot.road_number_normalized) == "",
    )

    dq_row = db.execute(
        select(
            func.count(OfficialBlackspot.id),
            func.count(func.distinct(OfficialBlackspot.state)),
            func.count(
                func.distinct(
                    OfficialBlackspot.state + "|" + OfficialBlackspot.district_traffic_unit
                )
            ),
            func.count(func.distinct(highway_expr)),
            func.coalesce(func.sum(OfficialBlackspot.accidents_total_reported), 0),
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0),
            func.count(case((OfficialBlackspot.has_accident_sum_mismatch.is_(True), 1))),
            func.count(case((OfficialBlackspot.has_fatality_sum_mismatch.is_(True), 1))),
            func.count(case((OfficialBlackspot.has_chainage_format_note.is_(True), 1))),
            func.count(case((is_unspecified_expr, 1))),
            func.count(case((OfficialBlackspot.geographic_precision == "chainage", 1))),
            func.count(
                case((OfficialBlackspot.geographic_precision == "location_name", 1))
            ),
        ).where(*filters)
    ).one()

    state_rows = db.execute(
        select(
            OfficialBlackspot.state,
            func.count(OfficialBlackspot.id),
            func.coalesce(func.sum(OfficialBlackspot.accidents_total_reported), 0),
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0),
            func.count(case((OfficialBlackspot.has_accident_sum_mismatch.is_(True), 1))),
            func.count(case((OfficialBlackspot.has_fatality_sum_mismatch.is_(True), 1))),
        )
        .where(*filters)
        .group_by(OfficialBlackspot.state)
        .order_by(
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0).desc(),
            func.count(OfficialBlackspot.id).desc(),
            OfficialBlackspot.state.asc(),
        )
    ).all()

    district_rows = db.execute(
        select(
            OfficialBlackspot.state,
            OfficialBlackspot.district_traffic_unit,
            func.count(OfficialBlackspot.id),
            func.coalesce(func.sum(OfficialBlackspot.accidents_total_reported), 0),
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0),
        )
        .where(*filters)
        .group_by(OfficialBlackspot.state, OfficialBlackspot.district_traffic_unit)
        .order_by(
            func.count(OfficialBlackspot.id).desc(),
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0).desc(),
            OfficialBlackspot.state.asc(),
            OfficialBlackspot.district_traffic_unit.asc(),
        )
    ).all()

    highway_rows = db.execute(
        select(
            highway_expr.label("highway_label"),
            func.count(OfficialBlackspot.id),
            func.coalesce(func.sum(OfficialBlackspot.accidents_total_reported), 0),
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0),
            func.bool_and(is_unspecified_expr),
        )
        .where(*filters)
        .group_by(highway_expr)
        .order_by(
            func.coalesce(func.sum(OfficialBlackspot.fatalities_total_reported), 0).desc(),
            func.count(OfficialBlackspot.id).desc(),
            highway_expr.asc(),
        )
    ).all()

    top_rows = db.execute(
        select(OfficialBlackspot)
        .where(*filters)
        .order_by(
            OfficialBlackspot.fatalities_total_reported.desc().nullslast(),
            OfficialBlackspot.accidents_total_reported.desc().nullslast(),
            OfficialBlackspot.source_row_number.asc(),
        )
        .limit(top_limit)
    ).scalars().all()

    return BlackspotBreakdownResponse(
        assessment_period="2016-2018",
        filters=BlackspotBreakdownFilters(
            state=clean_state,
            district=clean_district,
            road_number=clean_road,
        ),
        data_quality=BlackspotDataQualitySummary(
            total_records=int(dq_row[0] or 0),
            distinct_states=int(dq_row[1] or 0),
            distinct_districts=int(dq_row[2] or 0),
            distinct_highways=int(dq_row[3] or 0),
            total_reported_accidents=int(dq_row[4] or 0),
            total_reported_fatalities=int(dq_row[5] or 0),
            accident_sum_mismatch_count=int(dq_row[6] or 0),
            fatality_sum_mismatch_count=int(dq_row[7] or 0),
            chainage_format_note_count=int(dq_row[8] or 0),
            unspecified_highway_count=int(dq_row[9] or 0),
            geographic_precision_breakdown=BlackspotPrecisionBreakdown(
                chainage=int(dq_row[10] or 0),
                location_name=int(dq_row[11] or 0),
            ),
        ),
        state_breakdown=[
            BlackspotStateBreakdownItem(
                state=str(r[0]),
                record_count=int(r[1] or 0),
                total_reported_accidents=int(r[2] or 0),
                total_reported_fatalities=int(r[3] or 0),
                accident_sum_mismatch_count=int(r[4] or 0),
                fatality_sum_mismatch_count=int(r[5] or 0),
            )
            for r in state_rows
        ],
        district_breakdown=[
            BlackspotDistrictBreakdownItem(
                state=str(r[0]),
                district_traffic_unit=str(r[1]),
                record_count=int(r[2] or 0),
                total_reported_accidents=int(r[3] or 0),
                total_reported_fatalities=int(r[4] or 0),
            )
            for r in district_rows
        ],
        highway_breakdown=[
            BlackspotHighwayBreakdownItem(
                highway_label=str(r[0]),
                is_unspecified_number=bool(r[4]),
                record_count=int(r[1] or 0),
                total_reported_accidents=int(r[2] or 0),
                total_reported_fatalities=int(r[3] or 0),
            )
            for r in highway_rows
        ],
        highest_fatality_records=[
            BlackspotTopFatalityItem(
                id=str(r.id),
                source_row_number=r.source_row_number,
                state=r.state,
                district_traffic_unit=r.district_traffic_unit,
                road_number_raw=r.road_number_raw,
                road_number_normalized=r.road_number_normalized,
                location_name=r.location_name,
                chainage_start_raw=r.chainage_start_raw,
                chainage_end_raw=r.chainage_end_raw,
                accidents_total_reported=r.accidents_total_reported,
                fatalities_total_reported=r.fatalities_total_reported,
                geographic_precision=r.geographic_precision,  # type: ignore[arg-type]
                has_accident_sum_mismatch=r.has_accident_sum_mismatch,
                has_fatality_sum_mismatch=r.has_fatality_sum_mismatch,
                has_chainage_format_note=r.has_chainage_format_note,
            )
            for r in top_rows
        ],
        methodology_note=BREAKDOWN_METHODOLOGY_NOTE,
        source=source,
    )
