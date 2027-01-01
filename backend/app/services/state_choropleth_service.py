"""Read-only PostGIS + MoRTH State/UT choropleth builder (strictly separate from incident records)."""

from __future__ import annotations

import json

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.models.state_boundary import StateBoundary
from app.db.models.state_stats import StateAnnualStatistic
from app.schemas.map import (
    StateChoroplethFeature,
    StateChoroplethProperties,
    StateChoroplethResponse,
)
from app.schemas.statistics import RankBasis
from app.services.statistics_service import (
    _build_source_meta,
    _get_available_years_for_dataset,
    _get_verified_dataset,
    fetch_rankings,
)

CHOROPLETH_LABEL = "State/UT Annual Accident Statistics — Aggregated Data (2021–2024)"
CHOROPLETH_DISCLAIMER = (
    "Aggregated State/UT annual accident counts only (MoRTH Annexure 2). "
    "NOT individual accident locations, NOT fatalities/injuries, and NOT hotspot coordinates. "
    "Administrative boundary polygons are a simplified non-authoritative visualization layer "
    "and do not represent legal borders."
)


def _compute_breaks(values: list[int]) -> list[int]:
    """Compute clean sequential quantile-based upper thresholds from actual values."""
    if not values:
        return []
    ordered = sorted(values)
    n = len(ordered)
    if n < 5:
        return sorted(set(ordered))
    # 5-class breaks: 20th, 40th, 60th, 80th, max (strictly derived from selected year)
    raw = [
        ordered[int(round((n - 1) * q))]
        for q in (0.2, 0.4, 0.6, 0.8, 1.0)
    ]
    return sorted(set(int(v) for v in raw))


def fetch_state_choropleth(
    db: Session,
    *,
    year: int | None = None,
) -> StateChoroplethResponse:
    dataset = _get_verified_dataset(db)
    source = _build_source_meta(dataset)
    available_years = _get_available_years_for_dataset(db, dataset.id)
    if not available_years:
        raise NotFoundError("No verified State/UT annual statistics years are available.")

    target_year = available_years[-1] if year is None else year
    if target_year not in available_years:
        raise NotFoundError(
            f"Year {target_year} is not available in the verified State/UT dataset "
            f"(available: {', '.join(str(y) for y in available_years)})."
        )

    # Fetch rankings for all available years so the clicked-state historical panel
    # shows official (2024) vs derived (2021–2023) ranks consistently with /statistics/rankings.
    rank_by_year_per_state: dict[str, dict[str, int | None]] = {}
    rank_basis_by_year: dict[str, RankBasis] = {}
    for yr in available_years:
        rk_res = fetch_rankings(db, year=yr)
        rank_basis_by_year[str(yr)] = rk_res.rank_basis
        for item in rk_res.items:
            rank_by_year_per_state.setdefault(item.state, {})[str(yr)] = item.rank

    active_rank_basis = rank_basis_by_year[str(target_year)]

    national_total = db.execute(
        select(StateAnnualStatistic.total_accidents).where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.is_national_total.is_(True),
            StateAnnualStatistic.year == target_year,
        )
    ).scalar_one_or_none()

    rows = db.execute(
        select(
            StateBoundary.canonical_state,
            StateBoundary.source_name,
            StateBoundary.iso_code,
            StateBoundary.source_attribution,
            StateBoundary.license,
            StateBoundary.boundary_year_note,
            StateBoundary.sha256_checksum,
            StateBoundary.simplification_tolerance_deg,
            func.ST_AsGeoJSON(StateBoundary.geom_simplified, 5),
            StateAnnualStatistic.total_accidents,
            StateAnnualStatistic.national_rank,
            StateAnnualStatistic.share_of_total_pct,
            StateAnnualStatistic.accidents_per_lakh_population,
            StateAnnualStatistic.accidents_per_10k_vehicles,
            StateAnnualStatistic.accidents_per_10k_km_roads,
            StateAnnualStatistic.roads_rate_is_provisional,
        )
        .outerjoin(
            StateAnnualStatistic,
            (StateAnnualStatistic.state == StateBoundary.canonical_state)
            & (StateAnnualStatistic.dataset_id == dataset.id)
            & (StateAnnualStatistic.is_national_total.is_(False))
            & (StateAnnualStatistic.year == target_year),
        )
        .order_by(StateBoundary.canonical_state.asc())
    ).all()

    if not rows:
        raise NotFoundError("No State/UT boundary polygons are currently loaded in PostgreSQL.")

    features: list[StateChoroplethFeature] = []
    acc_values: list[int] = []
    for row in rows:
        canon = str(row[0])
        tot_acc = int(row[9]) if row[9] is not None else None
        if tot_acc is not None:
            acc_values.append(tot_acc)
        per_year_ranks = rank_by_year_per_state.get(canon, {})
        features.append(
            StateChoroplethFeature(
                geometry=json.loads(row[8]),
                properties=StateChoroplethProperties(
                    canonical_state=canon,
                    source_name=str(row[1]),
                    iso_code=row[2],
                    year=target_year,
                    total_accidents=tot_acc,
                    rank=per_year_ranks.get(str(target_year)),
                    rank_basis=active_rank_basis,
                    national_rank_official=int(row[10]) if row[10] is not None else None,
                    share_of_total_pct=float(row[11]) if row[11] is not None else None,
                    accidents_per_lakh_population=float(row[12]) if row[12] is not None else None,
                    accidents_per_10k_vehicles=float(row[13]) if row[13] is not None else None,
                    accidents_per_10k_km_roads=float(row[14]) if row[14] is not None else None,
                    roads_rate_is_provisional=bool(row[15]) if row[15] is not None else False,
                    rank_by_year=per_year_ranks,
                ),
            )
        )

    first = rows[0]
    return StateChoroplethResponse(
        label=CHOROPLETH_LABEL,
        year=target_year,
        available_years=available_years,
        rank_basis=active_rank_basis,
        rank_basis_by_year=rank_basis_by_year,
        feature_count=len(features),
        national_total_accidents=int(national_total) if national_total is not None else None,
        min_accidents=min(acc_values) if acc_values else None,
        max_accidents=max(acc_values) if acc_values else None,
        color_breaks=_compute_breaks(acc_values),
        features=features,
        source=source,
        boundary_attribution=str(first[3]),
        boundary_license=str(first[4]),
        boundary_year_note=first[5],
        boundary_sha256=str(first[6]),
        simplification_tolerance_deg=float(first[7]),
        disclaimer=CHOROPLETH_DISCLAIMER,
    )
