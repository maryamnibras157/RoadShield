"""Downloadable PDF report and CSV export endpoints."""

import csv
from io import StringIO
from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response, StreamingResponse
from sqlalchemy import desc, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.accident import AccidentRecord, DatasetSource, HotspotZone
from app.db.models.ml_run import MlModelRun
from app.db.models.user import User
from app.schemas.blackspots import GeographicPrecision
from app.services.blackspot_report_pdf import build_blackspots_pdf
from app.services.blackspots_service import (
    fetch_blackspot_summary,
    fetch_blackspots,
)
from app.services.decision_engine import build_recommendations
from app.services.report_pdf import build_road_safety_pdf
from app.services.state_report_pdf import build_state_statistics_pdf
from app.services.statistics_service import (
    fetch_growth,
    fetch_insights,
    fetch_multi_year,
    fetch_overview,
    fetch_rankings,
    fetch_states,
    fetch_trends,
)

router = APIRouter(prefix="/reports", tags=["Reports"])

CsvDatasetKey = Literal[
    "accidents-summary",
    "severity-breakdown",
    "hotspots",
    "recommendations",
]
StateCsvDatasetKey = Literal[
    "state-annual",
    "growth",
    "multi-year",
    "insights",
]


def _csv_cell(value: object) -> object:
    """Preserve legitimate zeros verbatim and emit empty CSV cells for NULL values."""
    return "" if value is None else value

METHODOLOGY_NOTES = [
    "Incident-level records, district-level aggregates, and state-level aggregates are tracked separately using data_level to prevent double counting.",
    "Exact map coordinates are displayed only when geometry_precision='exact'; district-level records are aggregated without inventing coordinates.",
    "Hotspot detection uses documented Haversine DBSCAN clustering (EPSG:4326) when geocoded records are available.",
    "Predictive evaluation metrics are reported only after real Scikit-learn training runs pass missing-value, consistency, and leakage audits.",
]

LIMITATION_NOTES = [
    "Historical accident concentration describes past reported records and does not guarantee future collisions.",
    "Minor collisions may be under-reported, and exposure denominators (traffic volume, road length) may be absent.",
    "Suggested interventions require site-specific road safety audits before construction or policy changes.",
]


def _filtered_records(stmt, *, country: str | None, state: str | None, district: str | None, year: int | None):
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
    return stmt


@router.get("/pdf", summary="Generate and download a comprehensive RoadShield PDF report")
def download_pdf_report(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    try:
        totals = db.execute(
            _filtered_records(
                select(
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                    func.min(AccidentRecord.year),
                    func.max(AccidentRecord.year),
                    func.min(AccidentRecord.latitude),
                    func.max(AccidentRecord.latitude),
                    func.min(AccidentRecord.longitude),
                    func.max(AccidentRecord.longitude),
                ),
                country=country,
                state=state,
                district=district,
                year=year,
            )
        ).one()

        total_acc = int(totals[0] or 0)
        total_fat = int(totals[1] or 0)
        total_inj = int(totals[2] or 0)
        min_year = int(totals[3]) if totals[3] is not None else None
        max_year = int(totals[4]) if totals[4] is not None else None

        map_bounds = None
        if None not in (totals[5], totals[6], totals[7], totals[8]):
            map_bounds = {
                "min_lat": float(totals[5]),
                "max_lat": float(totals[6]),
                "min_lng": float(totals[7]),
                "max_lng": float(totals[8]),
            }

        trend_rows = db.execute(
            _filtered_records(
                select(
                    AccidentRecord.year,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                country=country,
                state=state,
                district=district,
                year=year,
            )
            .group_by(AccidentRecord.year)
            .order_by(AccidentRecord.year.asc())
        ).all()

        sev_rows = db.execute(
            _filtered_records(
                select(
                    AccidentRecord.severity,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                ),
                country=country,
                state=state,
                district=district,
                year=year,
            )
            .group_by(AccidentRecord.severity)
            .order_by(func.sum(AccidentRecord.record_count).desc())
        ).all()

        hs_stmt = (
            select(
                HotspotZone.hotspot_code,
                HotspotZone.label,
                HotspotZone.state,
                HotspotZone.district,
                HotspotZone.accident_count,
                HotspotZone.analysis_period,
                HotspotZone.method,
            )
            .join(DatasetSource, HotspotZone.dataset_id == DatasetSource.id)
            .where(DatasetSource.is_verified.is_(True))
        )
        if country:
            hs_stmt = hs_stmt.where(HotspotZone.country == country)
        if state:
            hs_stmt = hs_stmt.where(HotspotZone.state == state)
        if district:
            hs_stmt = hs_stmt.where(HotspotZone.district == district)
        if year is not None:
            hs_stmt = hs_stmt.where(HotspotZone.year == year)
        hs_rows = db.execute(hs_stmt.order_by(HotspotZone.accident_count.desc()).limit(15)).all()

        src_rows = db.execute(
            _filtered_records(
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
            ).order_by(DatasetSource.name.asc())
        ).all()

        latest_ml = db.execute(
            select(MlModelRun).order_by(desc(MlModelRun.trained_at)).limit(1)
        ).scalar_one_or_none()

        _, rec_items = build_recommendations(
            db,
            country=country,
            state=state,
            district=district,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to generate reports."
        ) from exc

    region_label = ", ".join(p for p in [district, state, country] if p) or "All verified regions (India / Tamil Nadu focus)"
    if year is not None:
        analysis_period = str(year)
    elif min_year is not None and max_year is not None:
        analysis_period = f"{min_year}–{max_year}" if min_year != max_year else str(min_year)
    else:
        analysis_period = "No verified records loaded yet"

    context = {
        "region_label": region_label,
        "analysis_period": analysis_period,
        "data_available": total_acc > 0 or len(hs_rows) > 0,
        "map_bounds": map_bounds,
        "stats": {
            "total_accidents": total_acc,
            "total_fatalities": total_fat,
            "total_injuries": total_inj,
            "total_hotspots": len(hs_rows),
        },
        "trends": [
            {
                "year": int(r[0]),
                "accidents": int(r[1]),
                "fatalities": int(r[2]),
                "injuries": int(r[3]),
            }
            for r in trend_rows
        ],
        "severity_breakdown": [
            {
                "label": str(r[0]).replace("_", " ").title(),
                "count": int(r[1]),
                "percentage": round((int(r[1]) / total_acc) * 100.0, 1) if total_acc > 0 else 0.0,
            }
            for r in sev_rows
        ],
        "hotspots": [
            {
                "hotspot_code": str(r[0] or "HOTSPOT"),
                "label": str(r[1]),
                "state": str(r[2]),
                "district": r[3],
                "accident_count": int(r[4]),
                "analysis_period": r[5],
                "method": r[6],
            }
            for r in hs_rows
        ],
        "model_evaluation": (
            {
                "model_name": latest_ml.model_name,
                "task_type": latest_ml.task_type,
                "accuracy": latest_ml.accuracy,
                "precision_weighted": latest_ml.precision_weighted,
                "recall_weighted": latest_ml.recall_weighted,
                "f1_weighted": latest_ml.f1_weighted,
                "training_methodology": latest_ml.training_methodology,
                "testing_methodology": latest_ml.testing_methodology,
            }
            if latest_ml is not None
            else None
        ),
        "recommendations": [item.model_dump() for item in rec_items],
        "sources": [
            {
                "name": str(r[0]),
                "source_agency": str(r[1]),
                "region_scope": str(r[2]),
                "publication_year": int(r[3]) if r[3] is not None else None,
            }
            for r in src_rows
        ],
        "methodology": METHODOLOGY_NOTES,
        "limitations": LIMITATION_NOTES,
    }

    pdf_bytes = build_road_safety_pdf(context)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="roadshield-safety-report.pdf"'
        },
    )


@router.get("/csv/{dataset}", summary="Export an analytical table as CSV")
def export_csv(
    dataset: CsvDatasetKey,
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    output = StringIO()
    writer = csv.writer(output)

    try:
        if dataset == "accidents-summary":
            writer.writerow(["year", "country", "state", "district", "data_level", "accidents", "fatalities", "injuries"])
            rows = db.execute(
                _filtered_records(
                    select(
                        AccidentRecord.year,
                        AccidentRecord.country,
                        AccidentRecord.state,
                        AccidentRecord.district,
                        AccidentRecord.data_level,
                        func.coalesce(func.sum(AccidentRecord.record_count), 0),
                        func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                        func.coalesce(func.sum(AccidentRecord.injuries), 0),
                    ),
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                )
                .group_by(
                    AccidentRecord.year,
                    AccidentRecord.country,
                    AccidentRecord.state,
                    AccidentRecord.district,
                    AccidentRecord.data_level,
                )
                .order_by(AccidentRecord.year.asc(), AccidentRecord.state.asc())
            ).all()
            for row in rows:
                writer.writerow(list(row))

        elif dataset == "severity-breakdown":
            writer.writerow(["severity", "data_level", "accidents"])
            rows = db.execute(
                _filtered_records(
                    select(
                        AccidentRecord.severity,
                        AccidentRecord.data_level,
                        func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    ),
                    country=country,
                    state=state,
                    district=district,
                    year=year,
                )
                .group_by(AccidentRecord.severity, AccidentRecord.data_level)
                .order_by(func.sum(AccidentRecord.record_count).desc())
            ).all()
            for row in rows:
                writer.writerow(list(row))

        elif dataset == "hotspots":
            writer.writerow(["hotspot_code", "label", "country", "state", "district", "accident_count", "center_lat", "center_lng", "analysis_period", "method"])
            hs_stmt = (
                select(
                    HotspotZone.hotspot_code,
                    HotspotZone.label,
                    HotspotZone.country,
                    HotspotZone.state,
                    HotspotZone.district,
                    HotspotZone.accident_count,
                    HotspotZone.center_lat,
                    HotspotZone.center_lng,
                    HotspotZone.analysis_period,
                    HotspotZone.method,
                )
                .join(DatasetSource, HotspotZone.dataset_id == DatasetSource.id)
                .where(DatasetSource.is_verified.is_(True))
            )
            if country:
                hs_stmt = hs_stmt.where(HotspotZone.country == country)
            if state:
                hs_stmt = hs_stmt.where(HotspotZone.state == state)
            if district:
                hs_stmt = hs_stmt.where(HotspotZone.district == district)
            if year is not None:
                hs_stmt = hs_stmt.where(HotspotZone.year == year)
            for row in db.execute(hs_stmt.order_by(HotspotZone.accident_count.desc())).all():
                writer.writerow(list(row))

        else:  # recommendations
            writer.writerow([
                "id",
                "category",
                "priority_level",
                "geographic_area",
                "identified_issue",
                "supporting_data",
                "suggested_intervention",
                "reason_for_recommendation",
                "data_limitations",
            ])
            _, rec_items = build_recommendations(
                db,
                country=country,
                state=state,
                district=district,
            )
            for item in rec_items:
                writer.writerow([
                    item.id,
                    item.category,
                    item.priority_level,
                    item.geographic_area,
                    item.identified_issue,
                    item.supporting_data,
                    item.suggested_intervention,
                    item.reason_for_recommendation,
                    item.data_limitations,
                ])
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to export CSV data."
        ) from exc

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="roadshield-{dataset}.csv"'
        },
    )


@router.get(
    "/state-statistics/pdf",
    summary="Generate and download a verified MoRTH State/UT annual statistics PDF report",
)
def download_state_statistics_pdf(
    year: int | None = Query(default=None, ge=1900, le=2100),
    from_year: int | None = Query(default=None, ge=1900, le=2100),
    to_year: int | None = Query(default=None, ge=1900, le=2100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    try:
        overview = fetch_overview(db)
        trends = fetch_trends(db)
        states = fetch_states(
            db,
            year=year,
            sort_by="total_accidents",
            sort_order="desc",
            limit=200,
            offset=0,
        )
        rankings = fetch_rankings(db, year=states.year)
        growth = fetch_growth(db, from_year=from_year, to_year=to_year)
        multi_year = fetch_multi_year(db, states_param=None)
        insights = fetch_insights(db, year=states.year)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to generate the State/UT PDF report."
        ) from exc

    pdf_bytes = build_state_statistics_pdf(
        overview=overview,
        trends=trends,
        states=states,
        rankings=rankings,
        growth=growth,
        multi_year=multi_year,
        insights=insights,
    )
    filename = f"roadshield-state-statistics-{states.year}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get(
    "/state-statistics/csv/{dataset}",
    summary="Export verified MoRTH State/UT annual aggregate analytics as UTF-8 CSV",
)
def export_state_statistics_csv(
    dataset: StateCsvDatasetKey,
    year: int | None = Query(default=None, ge=1900, le=2100),
    from_year: int | None = Query(default=None, ge=1900, le=2100),
    to_year: int | None = Query(default=None, ge=1900, le=2100),
    states: str | None = Query(
        default=None,
        description="Optional comma-separated State/UT names (multi-year export only).",
    ),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    output = StringIO()
    writer = csv.writer(output)
    filename_suffix = ""

    try:
        if dataset == "state-annual":
            st_res = fetch_states(
                db,
                year=year,
                sort_by="total_accidents",
                sort_order="desc",
                limit=200,
                offset=0,
            )
            rk_res = fetch_rankings(db, year=st_res.year)
            rank_map = {item.state: item.rank for item in rk_res.items}
            filename_suffix = f"-{st_res.year}"
            # State/UT rows only (national Total row excluded explicitly)
            writer.writerow(
                [
                    "source_sl_no",
                    "country",
                    "state",
                    "year",
                    "total_accidents",
                    "rank",
                    "official_national_rank",
                    "rank_basis",
                    "share_of_total_pct",
                    "accidents_per_lakh_population",
                    "accidents_per_10k_vehicles",
                    "accidents_per_10k_km_roads",
                    "roads_rate_is_provisional",
                    "data_granularity",
                    "source_name",
                    "source_agency",
                ]
            )
            for row in st_res.items:
                writer.writerow(
                    [
                        _csv_cell(row.source_sl_no),
                        row.country,
                        row.state,
                        row.year,
                        _csv_cell(row.total_accidents),
                        _csv_cell(rank_map.get(row.state)),
                        _csv_cell(row.national_rank),
                        rk_res.rank_basis,
                        _csv_cell(row.share_of_total_pct),
                        _csv_cell(row.accidents_per_lakh_population),
                        _csv_cell(row.accidents_per_10k_vehicles),
                        _csv_cell(row.accidents_per_10k_km_roads),
                        str(row.roads_rate_is_provisional).lower(),
                        st_res.source.data_granularity,
                        st_res.source.name,
                        st_res.source.source_agency,
                    ]
                )

        elif dataset == "growth":
            g_res = fetch_growth(db, from_year=from_year, to_year=to_year)
            filename_suffix = f"-{g_res.from_year}-{g_res.to_year}"
            writer.writerow(
                [
                    "state",
                    "from_year",
                    "to_year",
                    "previous_accidents",
                    "current_accidents",
                    "abs_change",
                    "pct_change",
                    "direction",
                    "data_granularity",
                    "source_name",
                    "source_agency",
                ]
            )
            for item in g_res.items:
                writer.writerow(
                    [
                        item.state,
                        item.from_year,
                        item.to_year,
                        _csv_cell(item.previous_accidents),
                        _csv_cell(item.current_accidents),
                        _csv_cell(item.abs_change),
                        _csv_cell(item.pct_change),
                        item.direction,
                        g_res.source.data_granularity,
                        g_res.source.name,
                        g_res.source.source_agency,
                    ]
                )

        elif dataset == "multi-year":
            my_res = fetch_multi_year(db, states_param=states)
            if len(my_res.years) >= 2:
                filename_suffix = f"-{my_res.years[0]}-{my_res.years[-1]}"
            yr_cols = [f"accidents_{y}" for y in my_res.years]
            writer.writerow(
                [
                    "state",
                    "country",
                    *yr_cols,
                    "baseline_year",
                    "latest_year",
                    "abs_change_span",
                    "pct_change_span",
                    "mean_accidents",
                    "mean_per_lakh_population",
                    "years_with_data",
                    "trajectory",
                    "data_granularity",
                    "source_name",
                    "source_agency",
                ]
            )
            for item in my_res.items:
                yr_vals = [_csv_cell(item.accidents_by_year.get(y)) for y in my_res.years]
                writer.writerow(
                    [
                        item.state,
                        item.country,
                        *yr_vals,
                        _csv_cell(item.baseline_year),
                        _csv_cell(item.latest_year),
                        _csv_cell(item.abs_change_span),
                        _csv_cell(item.pct_change_span),
                        _csv_cell(item.mean_accidents),
                        _csv_cell(item.mean_per_lakh_population),
                        item.years_with_data,
                        item.trajectory,
                        my_res.source.data_granularity,
                        my_res.source.name,
                        my_res.source.source_agency,
                    ]
                )

        else:  # insights
            ins_res = fetch_insights(db, year=year)
            filename_suffix = f"-{ins_res.year}"
            writer.writerow(
                [
                    "id",
                    "year",
                    "period",
                    "category",
                    "title",
                    "observation",
                    "supporting_metric",
                    "value",
                    "state",
                    "comparison_basis",
                    "rank_basis",
                    "limitation",
                    "data_granularity",
                    "source_name",
                    "source_agency",
                ]
            )
            for ins in ins_res.insights:
                writer.writerow(
                    [
                        ins.id,
                        ins_res.year,
                        ins.period,
                        ins.category,
                        ins.title,
                        ins.observation,
                        ins.supporting_metric,
                        _csv_cell(ins.value),
                        _csv_cell(ins.state),
                        ins.comparison_basis,
                        _csv_cell(ins.rank_basis),
                        ins.limitation,
                        ins_res.source.data_granularity,
                        ins_res.source.name,
                        ins_res.source.source_agency,
                    ]
                )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to export State/UT statistics CSV."
        ) from exc

    output.seek(0)
    filename = f"roadshield-{dataset}{filename_suffix}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _slug_suffix(value: str | None) -> str:
    if not value or not value.strip():
        return ""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in value.strip().lower())
    cleaned = "-".join(part for part in cleaned.split("-") if part)
    return f"-{cleaned}" if cleaned else ""


def _build_blackspot_filter_desc(
    *,
    state: str | None,
    district: str | None,
    road_number: str | None,
    search: str | None,
    has_accident_sum_mismatch: bool | None,
    has_fatality_sum_mismatch: bool | None,
    geographic_precision: GeographicPrecision | None,
) -> str | None:
    parts: list[str] = []
    if state and state.strip():
        parts.append(f"state={state.strip()}")
    if district and district.strip():
        parts.append(f"district={district.strip()}")
    if road_number and road_number.strip():
        parts.append(f"highway={road_number.strip()}")
    if search and search.strip():
        parts.append(f"search={search.strip()}")
    if has_accident_sum_mismatch is not None:
        parts.append(f"acc_mismatch={str(has_accident_sum_mismatch).lower()}")
    if has_fatality_sum_mismatch is not None:
        parts.append(f"fat_mismatch={str(has_fatality_sum_mismatch).lower()}")
    if geographic_precision is not None:
        parts.append(f"precision={geographic_precision}")
    return ", ".join(parts) if parts else None


@router.get(
    "/blackspots/csv",
    summary="Export official MoRTH blackspot reference records (2016–2018) as UTF-8 CSV",
)
def export_blackspots_csv(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    road_number: str | None = Query(default=None),
    search: str | None = Query(default=None),
    has_accident_sum_mismatch: bool | None = Query(default=None),
    has_fatality_sum_mismatch: bool | None = Query(default=None),
    geographic_precision: GeographicPrecision | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    try:
        bs_res = fetch_blackspots(
            db,
            state=state,
            district=district,
            road_number=road_number,
            search=search,
            has_accident_sum_mismatch=has_accident_sum_mismatch,
            has_fatality_sum_mismatch=has_fatality_sum_mismatch,
            geographic_precision=geographic_precision,
            sort_by="source_row_number",
            sort_order="asc",
            limit=10000,
            offset=0,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to export official blackspots CSV."
        ) from exc

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "source_row_number",
            "country",
            "source_state",
            "state",
            "district_raw",
            "district_traffic_unit",
            "police_station_raw",
            "police_station",
            "road_number_raw",
            "road_number_normalized",
            "location_name_raw",
            "location_name",
            "chainage_start_raw",
            "chainage_end_raw",
            "accidents_2016",
            "accidents_2017",
            "accidents_2018",
            "accidents_total_reported",
            "fatalities_2016",
            "fatalities_2017",
            "fatalities_2018",
            "fatalities_total_reported",
            "has_accident_sum_mismatch",
            "has_fatality_sum_mismatch",
            "has_chainage_format_note",
            "geographic_precision",
            "assessment_period",
            "source_name",
            "source_agency",
            "source_url",
            "sha256_checksum",
        ]
    )
    for item in bs_res.items:
        writer.writerow(
            [
                item.source_row_number,
                item.country,
                item.source_state,
                item.state,
                item.district_raw,
                item.district_traffic_unit,
                _csv_cell(item.police_station_raw),
                _csv_cell(item.police_station),
                item.road_number_raw,
                _csv_cell(item.road_number_normalized),
                item.location_name_raw,
                item.location_name,
                _csv_cell(item.chainage_start_raw),
                _csv_cell(item.chainage_end_raw),
                _csv_cell(item.accidents_2016),
                _csv_cell(item.accidents_2017),
                _csv_cell(item.accidents_2018),
                _csv_cell(item.accidents_total_reported),
                _csv_cell(item.fatalities_2016),
                _csv_cell(item.fatalities_2017),
                _csv_cell(item.fatalities_2018),
                _csv_cell(item.fatalities_total_reported),
                str(item.has_accident_sum_mismatch).lower(),
                str(item.has_fatality_sum_mismatch).lower(),
                str(item.has_chainage_format_note).lower(),
                item.geographic_precision,
                item.assessment_period,
                bs_res.source.name,
                bs_res.source.source_agency,
                _csv_cell(bs_res.source.source_url),
                _csv_cell(bs_res.source.sha256_checksum),
            ]
        )

    output.seek(0)
    filename = f"roadshield-official-blackspots-2016-2018{_slug_suffix(state)}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get(
    "/blackspots/pdf",
    summary="Generate and download official MoRTH blackspot reference PDF report (2016–2018)",
)
def download_blackspots_pdf(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    road_number: str | None = Query(default=None),
    search: str | None = Query(default=None),
    has_accident_sum_mismatch: bool | None = Query(default=None),
    has_fatality_sum_mismatch: bool | None = Query(default=None),
    geographic_precision: GeographicPrecision | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    try:
        summary = fetch_blackspot_summary(db)
        bs_res = fetch_blackspots(
            db,
            state=state,
            district=district,
            road_number=road_number,
            search=search,
            has_accident_sum_mismatch=has_accident_sum_mismatch,
            has_fatality_sum_mismatch=has_fatality_sum_mismatch,
            geographic_precision=geographic_precision,
            sort_by="source_row_number",
            sort_order="asc",
            limit=10000,
            offset=0,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Unable to generate official blackspots PDF."
        ) from exc

    filter_desc = _build_blackspot_filter_desc(
        state=state,
        district=district,
        road_number=road_number,
        search=search,
        has_accident_sum_mismatch=has_accident_sum_mismatch,
        has_fatality_sum_mismatch=has_fatality_sum_mismatch,
        geographic_precision=geographic_precision,
    )
    pdf_bytes = build_blackspots_pdf(
        summary=summary,
        items=bs_res.items,
        filter_description=filter_desc,
    )
    filename = f"roadshield-official-blackspots-2016-2018{_slug_suffix(state)}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
