"""Query helpers reading exclusively from state_annual_statistics and dataset_sources."""

from __future__ import annotations

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, NotFoundError
from app.db.models.accident import DatasetSource
from app.db.models.state_stats import StateAnnualStatistic
from app.schemas.statistics import (
    AnalyticalInsight,
    AnnualTrendPoint,
    AvailableYearsResponse,
    GrowthDirection,
    GrowthStateItem,
    GrowthSummary,
    MultiYearStateItem,
    MultiYearSummary,
    RankBasis,
    SortField,
    SortOrder,
    StateDetailResponse,
    StateExtreme,
    StateListResponse,
    StateRankingItem,
    StateStatRow,
    StatisticsGrowthResponse,
    StatisticsInsightsResponse,
    StatisticsMultiYearResponse,
    StatisticsOverviewResponse,
    StatisticsRankingsResponse,
    StatisticsSourceMeta,
    StatisticsTrendsResponse,
    TrajectoryType,
)

AVAILABLE_METRICS = [
    "total_accidents",
    "national_rank (2024)",
    "share_of_total_pct",
    "accidents_per_lakh_population",
    "accidents_per_10k_vehicles (2022)",
    "accidents_per_10k_km_roads (2022 provisional)",
]

UNAVAILABLE_METRICS = [
    "fatalities",
    "injuries",
    "district_level_records",
    "gps_coordinates",
    "individual_accident_incidents",
]

SOURCE_DISCLAIMER = (
    "State/UT-level annual aggregate statistics only. Fatalities, injuries, district-level "
    "records, GPS coordinates, and individual accident incidents are not available in this "
    "dataset. 2022 road-length rates are marked provisional (roads_rate_is_provisional=true)."
)

SORT_COLUMN_MAP = {
    "state": StateAnnualStatistic.state,
    "total_accidents": StateAnnualStatistic.total_accidents,
    "share_of_total_pct": StateAnnualStatistic.share_of_total_pct,
    "accidents_per_lakh_population": StateAnnualStatistic.accidents_per_lakh_population,
    "national_rank": StateAnnualStatistic.national_rank,
}


def _get_verified_dataset(db: Session) -> DatasetSource:
    dataset = db.execute(
        select(DatasetSource)
        .join(StateAnnualStatistic, StateAnnualStatistic.dataset_id == DatasetSource.id)
        .where(DatasetSource.is_verified.is_(True))
        .order_by(
            DatasetSource.publication_year.desc().nullslast(),
            DatasetSource.imported_at.desc().nullslast(),
            DatasetSource.id.asc(),
        )
        .limit(1)
    ).scalar_one_or_none()
    if dataset is None:
        raise NotFoundError("No verified state-level annual statistics dataset is currently loaded.")
    return dataset


def _build_source_meta(dataset: DatasetSource) -> StatisticsSourceMeta:
    return StatisticsSourceMeta(
        dataset_id=str(dataset.id),
        name=dataset.name,
        source_agency=dataset.source_agency,
        source_url=dataset.source_url,
        publication_year=dataset.publication_year,
        data_granularity="state",
        available_metrics=AVAILABLE_METRICS,
        unavailable_metrics=UNAVAILABLE_METRICS,
        disclaimer=SOURCE_DISCLAIMER,
    )


def _to_row(row: StateAnnualStatistic) -> StateStatRow:
    return StateStatRow(
        state=row.state,
        country=row.country,
        year=row.year,
        source_sl_no=row.source_sl_no,
        is_national_total=row.is_national_total,
        total_accidents=row.total_accidents,
        national_rank=row.national_rank,
        share_of_total_pct=row.share_of_total_pct,
        accidents_per_lakh_population=row.accidents_per_lakh_population,
        accidents_per_10k_vehicles=row.accidents_per_10k_vehicles,
        accidents_per_10k_km_roads=row.accidents_per_10k_km_roads,
        roads_rate_is_provisional=row.roads_rate_is_provisional,
    )


def _get_available_years_for_dataset(db: Session, dataset_id) -> list[int]:
    rows = db.execute(
        select(StateAnnualStatistic.year)
        .where(StateAnnualStatistic.dataset_id == dataset_id)
        .distinct()
        .order_by(StateAnnualStatistic.year.asc())
    ).all()
    return [int(r[0]) for r in rows]


def _resolve_year(db: Session, dataset_id, requested_year: int | None) -> int:
    years = _get_available_years_for_dataset(db, dataset_id)
    if not years:
        raise NotFoundError("No reporting years are available in state_annual_statistics.")
    if requested_year is None:
        return years[-1]
    if requested_year not in years:
        raise NotFoundError(
            f"No statistics available for year {requested_year}. "
            f"Available years: {', '.join(str(y) for y in years)}."
        )
    return requested_year


def fetch_overview(db: Session) -> StatisticsOverviewResponse:
    dataset = _get_verified_dataset(db)
    latest_year = _resolve_year(db, dataset.id, None)

    total_row = db.execute(
        select(StateAnnualStatistic).where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.year == latest_year,
            StateAnnualStatistic.is_national_total.is_(True),
        )
    ).scalar_one_or_none()

    if total_row is not None and total_row.total_accidents is not None:
        national_total = int(total_row.total_accidents)
    else:
        national_total = int(
            db.execute(
                select(func.coalesce(func.sum(StateAnnualStatistic.total_accidents), 0)).where(
                    StateAnnualStatistic.dataset_id == dataset.id,
                    StateAnnualStatistic.year == latest_year,
                    StateAnnualStatistic.is_national_total.is_(False),
                )
            ).scalar_one()
        )

    states_count = int(
        db.execute(
            select(func.count(func.distinct(StateAnnualStatistic.state))).where(
                StateAnnualStatistic.dataset_id == dataset.id,
                StateAnnualStatistic.year == latest_year,
                StateAnnualStatistic.is_national_total.is_(False),
            )
        ).scalar_one()
    )

    highest_row = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.year == latest_year,
            StateAnnualStatistic.is_national_total.is_(False),
            StateAnnualStatistic.total_accidents.is_not(None),
        )
        .order_by(StateAnnualStatistic.total_accidents.desc(), StateAnnualStatistic.state.asc())
        .limit(1)
    ).scalar_one()

    lowest_row = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.year == latest_year,
            StateAnnualStatistic.is_national_total.is_(False),
            StateAnnualStatistic.total_accidents.is_not(None),
        )
        .order_by(StateAnnualStatistic.total_accidents.asc(), StateAnnualStatistic.state.asc())
        .limit(1)
    ).scalar_one()

    return StatisticsOverviewResponse(
        latest_year=latest_year,
        national_total_accidents=national_total,
        states_ut_count=states_count,
        highest_state=StateExtreme(
            state=highest_row.state,
            total_accidents=int(highest_row.total_accidents),
            share_of_total_pct=highest_row.share_of_total_pct,
            national_rank=highest_row.national_rank,
        ),
        lowest_state=StateExtreme(
            state=lowest_row.state,
            total_accidents=int(lowest_row.total_accidents),
            share_of_total_pct=lowest_row.share_of_total_pct,
            national_rank=lowest_row.national_rank,
        ),
        source=_build_source_meta(dataset),
    )


def fetch_states(
    db: Session,
    *,
    year: int | None,
    sort_by: SortField,
    sort_order: SortOrder,
    limit: int,
    offset: int,
) -> StateListResponse:
    dataset = _get_verified_dataset(db)
    target_year = _resolve_year(db, dataset.id, year)

    total_count = int(
        db.execute(
            select(func.count(StateAnnualStatistic.id)).where(
                StateAnnualStatistic.dataset_id == dataset.id,
                StateAnnualStatistic.year == target_year,
                StateAnnualStatistic.is_national_total.is_(False),
            )
        ).scalar_one()
    )

    col = SORT_COLUMN_MAP[sort_by]
    order_expr = col.asc().nullslast() if sort_order == "asc" else col.desc().nullslast()

    rows = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.year == target_year,
            StateAnnualStatistic.is_national_total.is_(False),
        )
        .order_by(order_expr, StateAnnualStatistic.state.asc())
        .limit(limit)
        .offset(offset)
    ).scalars().all()

    return StateListResponse(
        year=target_year,
        sort_by=sort_by,
        sort_order=sort_order,
        total_count=total_count,
        limit=limit,
        offset=offset,
        items=[_to_row(r) for r in rows],
        source=_build_source_meta(dataset),
    )


def fetch_state_detail(db: Session, state_name: str) -> StateDetailResponse:
    cleaned = state_name.strip()
    if not cleaned or cleaned.lower() == "total":
        raise NotFoundError(f"State/UT '{state_name}' was not found in verified state statistics.")

    dataset = _get_verified_dataset(db)
    rows = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.is_national_total.is_(False),
            func.lower(StateAnnualStatistic.state) == cleaned.lower(),
        )
        .order_by(StateAnnualStatistic.year.asc())
    ).scalars().all()

    if not rows:
        raise NotFoundError(f"State/UT '{state_name}' was not found in verified state statistics.")

    return StateDetailResponse(
        state=rows[0].state,
        country=rows[0].country,
        years_covered=[r.year for r in rows],
        records=[_to_row(r) for r in rows],
        source=_build_source_meta(dataset),
    )


def fetch_available_years(db: Session) -> AvailableYearsResponse:
    dataset = _get_verified_dataset(db)
    years = _get_available_years_for_dataset(db, dataset.id)
    return AvailableYearsResponse(
        years=years,
        earliest_year=years[0] if years else None,
        latest_year=years[-1] if years else None,
        source=_build_source_meta(dataset),
    )


def fetch_trends(db: Session) -> StatisticsTrendsResponse:
    dataset = _get_verified_dataset(db)

    state_counts_rows = db.execute(
        select(
            StateAnnualStatistic.year,
            func.count(func.distinct(StateAnnualStatistic.state)),
            func.coalesce(func.sum(StateAnnualStatistic.total_accidents), 0),
        )
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.is_national_total.is_(False),
        )
        .group_by(StateAnnualStatistic.year)
        .order_by(StateAnnualStatistic.year.asc())
    ).all()
    state_meta_by_year = {
        int(r[0]): (int(r[1]), int(r[2])) for r in state_counts_rows
    }

    total_rows = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.is_national_total.is_(True),
        )
        .order_by(StateAnnualStatistic.year.asc())
    ).scalars().all()

    items: list[AnnualTrendPoint] = []
    prev_total: int | None = None

    if total_rows:
        for row in total_rows:
            if row.total_accidents is None:
                continue
            curr_total = int(row.total_accidents)
            yoy_change: int | None = None
            yoy_pct: float | None = None
            if prev_total is not None:
                yoy_change = curr_total - prev_total
                if prev_total > 0:
                    yoy_pct = round((yoy_change / prev_total) * 100.0, 2)
            states_cnt = state_meta_by_year.get(row.year, (0, 0))[0]
            items.append(
                AnnualTrendPoint(
                    year=row.year,
                    national_total_accidents=curr_total,
                    yoy_change=yoy_change,
                    yoy_change_pct=yoy_pct,
                    states_ut_count=states_cnt,
                    accidents_per_lakh_population=row.accidents_per_lakh_population,
                )
            )
            prev_total = curr_total
    else:
        for yr, (states_cnt, curr_total) in sorted(state_meta_by_year.items()):
            yoy_change = None
            yoy_pct = None
            if prev_total is not None:
                yoy_change = curr_total - prev_total
                if prev_total > 0:
                    yoy_pct = round((yoy_change / prev_total) * 100.0, 2)
            items.append(
                AnnualTrendPoint(
                    year=yr,
                    national_total_accidents=curr_total,
                    yoy_change=yoy_change,
                    yoy_change_pct=yoy_pct,
                    states_ut_count=states_cnt,
                    accidents_per_lakh_population=None,
                )
            )
            prev_total = curr_total

    return StatisticsTrendsResponse(
        items=items,
        source=_build_source_meta(dataset),
    )


def fetch_rankings(db: Session, *, year: int | None) -> StatisticsRankingsResponse:
    dataset = _get_verified_dataset(db)
    target_year = _resolve_year(db, dataset.id, year)

    rows = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.year == target_year,
            StateAnnualStatistic.is_national_total.is_(False),
            StateAnnualStatistic.total_accidents.is_not(None),
        )
        .order_by(StateAnnualStatistic.total_accidents.desc(), StateAnnualStatistic.state.asc())
    ).scalars().all()

    has_official = bool(rows) and all(r.national_rank is not None for r in rows)
    rank_basis: RankBasis = (
        "morth_official" if has_official else "derived_from_total_accidents"
    )

    items: list[StateRankingItem] = []
    if has_official:
        ordered = sorted(rows, key=lambda r: (int(r.national_rank), r.state))
        for r in ordered:
            items.append(
                StateRankingItem(
                    rank=int(r.national_rank),
                    rank_basis=rank_basis,
                    state=r.state,
                    total_accidents=int(r.total_accidents),
                    share_of_total_pct=r.share_of_total_pct,
                    accidents_per_lakh_population=r.accidents_per_lakh_population,
                )
            )
    else:
        # Competition ranking (1, 2, 2, 4) derived strictly from total_accidents DESC
        last_val: int | None = None
        current_rank = 0
        for idx, r in enumerate(rows, start=1):
            val = int(r.total_accidents)
            if last_val is None or val != last_val:
                current_rank = idx
                last_val = val
            items.append(
                StateRankingItem(
                    rank=current_rank,
                    rank_basis=rank_basis,
                    state=r.state,
                    total_accidents=val,
                    share_of_total_pct=r.share_of_total_pct,
                    accidents_per_lakh_population=r.accidents_per_lakh_population,
                )
            )

    return StatisticsRankingsResponse(
        year=target_year,
        rank_basis=rank_basis,
        highest=items[0] if items else None,
        lowest=items[-1] if items else None,
        items=items,
        source=_build_source_meta(dataset),
    )


def _compute_growth_metrics(
    previous: int | None,
    current: int | None,
) -> tuple[int | None, float | None, GrowthDirection]:
    """Compute NULL-safe, zero-denominator-safe absolute change, percentage change, and direction."""
    if previous is None or current is None:
        return None, None, "unavailable"
    diff = int(current) - int(previous)
    pct = round((diff / int(previous)) * 100.0, 2) if int(previous) > 0 else None
    if diff > 0:
        direction: GrowthDirection = "increased"
    elif diff < 0:
        direction = "decreased"
    else:
        direction = "unchanged"
    return diff, pct, direction


def _classify_trajectory(values: list[int | None]) -> TrajectoryType:
    """Classify a state's complete multi-year accident count series without treating NULL as zero."""
    if len(values) < 2 or any(v is None for v in values):
        return "insufficient_data"
    deltas = [int(values[i + 1]) - int(values[i]) for i in range(len(values) - 1)]
    if all(d > 0 for d in deltas):
        return "strictly_increasing"
    if all(d < 0 for d in deltas):
        return "strictly_decreasing"
    return "mixed"


def fetch_growth(
    db: Session,
    *,
    from_year: int | None,
    to_year: int | None,
) -> StatisticsGrowthResponse:
    dataset = _get_verified_dataset(db)
    available_years = _get_available_years_for_dataset(db, dataset.id)
    if len(available_years) < 2:
        raise AppError(
            "At least two reporting years are required to calculate year-over-year growth.",
            code="insufficient_years",
            status_code=400,
        )

    if from_year is None and to_year is None:
        resolved_from, resolved_to = available_years[-2], available_years[-1]
    elif from_year is None or to_year is None:
        raise AppError(
            "Both from_year and to_year must be provided when specifying a comparison period.",
            code="invalid_period",
            status_code=400,
        )
    else:
        resolved_from = _resolve_year(db, dataset.id, from_year)
        resolved_to = _resolve_year(db, dataset.id, to_year)

    if resolved_from >= resolved_to:
        raise AppError(
            "from_year must be earlier than to_year.",
            code="invalid_period",
            status_code=400,
        )

    # Single query fetching state and national-total rows for both years
    rows = db.execute(
        select(StateAnnualStatistic).where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.year.in_([resolved_from, resolved_to]),
        )
    ).scalars().all()

    state_prev: dict[str, int | None] = {}
    state_curr: dict[str, int | None] = {}
    state_names: set[str] = set()
    national_prev: int | None = None
    national_curr: int | None = None

    for row in rows:
        if row.is_national_total:
            if row.year == resolved_from:
                national_prev = row.total_accidents
            elif row.year == resolved_to:
                national_curr = row.total_accidents
        else:
            state_names.add(row.state)
            if row.year == resolved_from:
                state_prev[row.state] = row.total_accidents
            elif row.year == resolved_to:
                state_curr[row.state] = row.total_accidents

    items: list[GrowthStateItem] = []
    increased = decreased = unchanged = unavailable = 0

    for name in sorted(state_names):
        prev_val = state_prev.get(name)
        curr_val = state_curr.get(name)
        abs_chg, pct_chg, direction = _compute_growth_metrics(prev_val, curr_val)
        if direction == "increased":
            increased += 1
        elif direction == "decreased":
            decreased += 1
        elif direction == "unchanged":
            unchanged += 1
        else:
            unavailable += 1
        items.append(
            GrowthStateItem(
                state=name,
                from_year=resolved_from,
                to_year=resolved_to,
                previous_accidents=prev_val,
                current_accidents=curr_val,
                abs_change=abs_chg,
                pct_change=pct_chg,
                direction=direction,
            )
        )

    # Deterministic ordering: largest absolute increase first, unavailable last, state name tie-break
    items.sort(
        key=lambda item: (
            item.abs_change is None,
            -(item.abs_change if item.abs_change is not None else 0),
            item.state,
        )
    )

    nat_abs, nat_pct, _ = _compute_growth_metrics(national_prev, national_curr)

    return StatisticsGrowthResponse(
        from_year=resolved_from,
        to_year=resolved_to,
        summary=GrowthSummary(
            states_analyzed=len(items),
            increased_count=increased,
            decreased_count=decreased,
            unchanged_count=unchanged,
            unavailable_count=unavailable,
            national_previous_accidents=national_prev,
            national_current_accidents=national_curr,
            national_abs_change=nat_abs,
            national_pct_change=nat_pct,
        ),
        items=items,
        source=_build_source_meta(dataset),
    )


def _build_multi_year_items(
    rows: list[StateAnnualStatistic],
    years: list[int],
    selected_canonical: list[str] | None = None,
) -> tuple[list[MultiYearStateItem], MultiYearSummary]:
    """Build multi-year state items and summary counts from already-loaded state rows."""
    by_state: dict[str, dict[int, StateAnnualStatistic]] = {}
    countries: dict[str, str] = {}
    for row in rows:
        if row.is_national_total:
            continue
        by_state.setdefault(row.state, {})[row.year] = row
        countries[row.state] = row.country

    target_states = (
        selected_canonical if selected_canonical is not None else sorted(by_state.keys())
    )
    baseline_year = years[0] if years else None
    latest_year = years[-1] if years else None

    items: list[MultiYearStateItem] = []
    inc_cnt = dec_cnt = mixed_cnt = insuff_cnt = 0

    for state_name in target_states:
        state_map = by_state.get(state_name, {})
        accidents_by_year: dict[int, int | None] = {
            y: (state_map[y].total_accidents if y in state_map else None)
            for y in years
        }
        ordered_values = [accidents_by_year[y] for y in years]
        valid_acc = [v for v in ordered_values if v is not None]
        valid_pop = [
            state_map[y].accidents_per_lakh_population
            for y in years
            if y in state_map and state_map[y].accidents_per_lakh_population is not None
        ]

        baseline_val = accidents_by_year.get(baseline_year) if baseline_year is not None else None
        latest_val = accidents_by_year.get(latest_year) if latest_year is not None else None
        abs_span, pct_span, _ = _compute_growth_metrics(baseline_val, latest_val)

        trajectory = _classify_trajectory(ordered_values)
        if trajectory == "strictly_increasing":
            inc_cnt += 1
        elif trajectory == "strictly_decreasing":
            dec_cnt += 1
        elif trajectory == "mixed":
            mixed_cnt += 1
        else:
            insuff_cnt += 1

        items.append(
            MultiYearStateItem(
                state=state_name,
                country=countries.get(state_name, "India"),
                accidents_by_year=accidents_by_year,
                accidents_2021=accidents_by_year.get(2021),
                accidents_2022=accidents_by_year.get(2022),
                accidents_2023=accidents_by_year.get(2023),
                accidents_2024=accidents_by_year.get(2024),
                baseline_year=baseline_year,
                latest_year=latest_year,
                abs_change_span=abs_span,
                pct_change_span=pct_span,
                mean_accidents=(
                    round(sum(valid_acc) / len(valid_acc), 2) if valid_acc else None
                ),
                mean_per_lakh_population=(
                    round(sum(valid_pop) / len(valid_pop), 2) if valid_pop else None
                ),
                years_with_data=len(valid_acc),
                trajectory=trajectory,
            )
        )

    summary = MultiYearSummary(
        total_states=len(items),
        strictly_increasing_count=inc_cnt,
        strictly_decreasing_count=dec_cnt,
        mixed_count=mixed_cnt,
        insufficient_data_count=insuff_cnt,
    )
    return items, summary


def fetch_multi_year(
    db: Session,
    *,
    states_param: str | None = None,
) -> StatisticsMultiYearResponse:
    dataset = _get_verified_dataset(db)
    years = _get_available_years_for_dataset(db, dataset.id)

    # Single query loads all state rows across available years
    rows = db.execute(
        select(StateAnnualStatistic)
        .where(
            StateAnnualStatistic.dataset_id == dataset.id,
            StateAnnualStatistic.is_national_total.is_(False),
        )
        .order_by(StateAnnualStatistic.state.asc(), StateAnnualStatistic.year.asc())
    ).scalars().all()

    canonical_lookup = {row.state.lower(): row.state for row in rows}
    selected_canonical: list[str] | None = None

    if states_param is not None:
        raw_parts = [part.strip() for part in states_param.split(",") if part.strip()]
        if not raw_parts:
            raise AppError(
                "The states query parameter must include at least one valid State/UT name.",
                code="invalid_states",
                status_code=400,
            )
        seen: set[str] = set()
        invalid: list[str] = []
        selected_canonical = []
        for part in raw_parts:
            lowered = part.lower()
            if lowered == "total" or lowered not in canonical_lookup:
                invalid.append(part)
                continue
            canonical = canonical_lookup[lowered]
            if canonical not in seen:
                seen.add(canonical)
                selected_canonical.append(canonical)
        if invalid:
            raise NotFoundError(
                f"One or more requested State/UT names were not found: {', '.join(invalid)}."
            )

    items, summary = _build_multi_year_items(rows, years, selected_canonical)
    return StatisticsMultiYearResponse(
        years=years,
        selected_states=selected_canonical,
        summary=summary,
        items=items,
        source=_build_source_meta(dataset),
    )


def fetch_insights(
    db: Session,
    *,
    year: int | None = None,
) -> StatisticsInsightsResponse:
    dataset = _get_verified_dataset(db)
    years = _get_available_years_for_dataset(db, dataset.id)
    target_year = _resolve_year(db, dataset.id, year)
    target_idx = years.index(target_year)
    prev_year = years[target_idx - 1] if target_idx > 0 else None

    # Single query fetches all rows for the verified dataset (no queries inside loops)
    all_rows = db.execute(
        select(StateAnnualStatistic)
        .where(StateAnnualStatistic.dataset_id == dataset.id)
        .order_by(StateAnnualStatistic.year.asc(), StateAnnualStatistic.state.asc())
    ).scalars().all()

    state_rows_by_year: dict[int, list[StateAnnualStatistic]] = {}
    total_rows_by_year: dict[int, StateAnnualStatistic] = {}
    for row in all_rows:
        if row.is_national_total:
            total_rows_by_year[row.year] = row
        else:
            state_rows_by_year.setdefault(row.year, []).append(row)

    current_rows = state_rows_by_year.get(target_year, [])
    acc_rows = [r for r in current_rows if r.total_accidents is not None]
    has_official = bool(acc_rows) and all(r.national_rank is not None for r in acc_rows)
    rank_basis: RankBasis = (
        "morth_official" if has_official else "derived_from_total_accidents"
    )
    rank_basis_label = (
        "official MoRTH national rank"
        if has_official
        else "derived rank computed from total reported accidents"
    )
    non_causal_limit = (
        "Reflects reported annual State/UT aggregate counts only; does not establish causes, "
        "fatalities, injuries, district hotspots, or relative road safety."
    )

    insights: list[AnalyticalInsight] = []

    if acc_rows:
        # Deterministic tie-break: highest/lowest count, then alphabetical ascending
        highest = sorted(acc_rows, key=lambda r: (-int(r.total_accidents), r.state))[0]
        lowest = sorted(acc_rows, key=lambda r: (int(r.total_accidents), r.state))[0]

        high_rank_text = (
            f"official rank #{highest.national_rank}"
            if has_official and highest.national_rank is not None
            else "derived rank #1"
        )
        insights.append(
            AnalyticalInsight(
                id=f"highest_volume_{target_year}",
                category="highest_volume",
                period=str(target_year),
                title="Highest Reported Accident Volume",
                observation=(
                    f"{highest.state} recorded the highest annual road accident count in "
                    f"{target_year} at {int(highest.total_accidents):,} reported accidents ({high_rank_text}"
                    + (
                        f", {highest.share_of_total_pct:.1f}% of the national total"
                        if highest.share_of_total_pct is not None
                        else ""
                    )
                    + ")."
                ),
                supporting_metric="total_accidents",
                value=int(highest.total_accidents),
                state=highest.state,
                comparison_basis=f"Raw State/UT accident volume ({rank_basis_label})",
                rank_basis=rank_basis,
                limitation=non_causal_limit,
            )
        )

        low_rank_text = (
            f"official rank #{lowest.national_rank}"
            if has_official and lowest.national_rank is not None
            else "lowest derived rank"
        )
        insights.append(
            AnalyticalInsight(
                id=f"lowest_volume_{target_year}",
                category="lowest_volume",
                period=str(target_year),
                title="Lowest Reported Accident Volume",
                observation=(
                    f"{lowest.state} recorded the lowest annual road accident count in "
                    f"{target_year} at {int(lowest.total_accidents):,} reported accidents ({low_rank_text})."
                ),
                supporting_metric="total_accidents",
                value=int(lowest.total_accidents),
                state=lowest.state,
                comparison_basis=f"Raw State/UT accident volume ({rank_basis_label})",
                rank_basis=rank_basis,
                limitation=(
                    "Small States/UTs report low raw counts due to smaller populations and road "
                    "networks; raw volume alone does not measure exposure-adjusted risk."
                ),
            )
        )

    pop_rows = [r for r in current_rows if r.accidents_per_lakh_population is not None]
    if pop_rows:
        high_pop = sorted(pop_rows, key=lambda r: (-float(r.accidents_per_lakh_population), r.state))[0]
        low_pop = sorted(pop_rows, key=lambda r: (float(r.accidents_per_lakh_population), r.state))[0]
        nat_pop = (
            total_rows_by_year[target_year].accidents_per_lakh_population
            if target_year in total_rows_by_year
            else None
        )
        nat_pop_note = (
            f" compared with the national rate of {nat_pop:.1f} per lakh population"
            if nat_pop is not None
            else ""
        )
        insights.append(
            AnalyticalInsight(
                id=f"highest_population_rate_{target_year}",
                category="highest_population_rate",
                period=str(target_year),
                title="Highest Population-Normalized Rate",
                observation=(
                    f"{high_pop.state} recorded the highest rate in {target_year} at "
                    f"{high_pop.accidents_per_lakh_population:.1f} accidents per lakh population"
                    f"{nat_pop_note}."
                ),
                supporting_metric="accidents_per_lakh_population",
                value=float(high_pop.accidents_per_lakh_population),
                state=high_pop.state,
                comparison_basis="Population-normalized annual rate (per lakh population)",
                rank_basis=None,
                limitation=(
                    "Normalizes by resident population only; does not adjust for registered "
                    "vehicles, road length, tourist/transit traffic, or crash severity."
                ),
            )
        )
        insights.append(
            AnalyticalInsight(
                id=f"lowest_population_rate_{target_year}",
                category="lowest_population_rate",
                period=str(target_year),
                title="Lowest Population-Normalized Rate",
                observation=(
                    f"{low_pop.state} recorded the lowest rate in {target_year} at "
                    f"{low_pop.accidents_per_lakh_population:.1f} accidents per lakh population"
                    f"{nat_pop_note}."
                ),
                supporting_metric="accidents_per_lakh_population",
                value=float(low_pop.accidents_per_lakh_population),
                state=low_pop.state,
                comparison_basis="Population-normalized annual rate (per lakh population)",
                rank_basis=None,
                limitation=(
                    "A low population-normalized rate reflects reported accidents relative to "
                    "resident population and may differ from vehicle- or road-adjusted rates."
                ),
            )
        )

    # Volume vs population-normalized rate divergence
    if acc_rows and pop_rows:
        top_vol = sorted(acc_rows, key=lambda r: (-int(r.total_accidents), r.state))[0]
        top_pop = sorted(pop_rows, key=lambda r: (-float(r.accidents_per_lakh_population), r.state))[0]
        if top_vol.state != top_pop.state:
            top_pop_vol = (
                f"{int(top_pop.total_accidents):,} reported accidents"
                if top_pop.total_accidents is not None
                else "an unavailable accident count"
            )
            top_vol_pop = (
                f"{top_vol.accidents_per_lakh_population:.1f} per lakh population"
                if top_vol.accidents_per_lakh_population is not None
                else "an unavailable population rate"
            )
            insights.append(
                AnalyticalInsight(
                    id=f"volume_vs_rate_divergence_{target_year}",
                    category="volume_vs_rate_divergence",
                    period=str(target_year),
                    title="Volume Versus Population-Normalized Rate Divergence",
                    observation=(
                        f"In {target_year}, {top_vol.state} led in total volume "
                        f"({int(top_vol.total_accidents):,} accidents; {top_vol_pop}), while "
                        f"{top_pop.state} led on a population-normalized basis "
                        f"({top_pop.accidents_per_lakh_population:.1f} per lakh; {top_pop_vol})."
                    ),
                    supporting_metric="total_accidents vs accidents_per_lakh_population",
                    value=float(top_pop.accidents_per_lakh_population),
                    state=top_pop.state,
                    comparison_basis="Cross-metric comparison (raw count vs population rate)",
                    rank_basis=rank_basis,
                    limitation=(
                        "Demonstrates why raw volume and population-normalized rate measure "
                        "different dimensions and should not be substituted for one another."
                    ),
                )
            )

    # Share concentration (Top 5 States/UTs by total_accidents)
    if len(acc_rows) >= 5:
        top5 = sorted(acc_rows, key=lambda r: (-int(r.total_accidents), r.state))[:5]
        nat_row = total_rows_by_year.get(target_year)
        if all(r.share_of_total_pct is not None for r in top5):
            top5_share = round(sum(float(r.share_of_total_pct) for r in top5), 1)
            share_basis = "Sum of published MoRTH 1-decimal share percentages for top 5 States/UTs"
        elif nat_row is not None and nat_row.total_accidents and nat_row.total_accidents > 0:
            top5_share = round(
                (sum(int(r.total_accidents) for r in top5) / int(nat_row.total_accidents)) * 100.0,
                1,
            )
            share_basis = "Computed from top 5 accident totals divided by national Total"
        else:
            top5_share = None
            share_basis = ""

        if top5_share is not None:
            names_list = ", ".join(r.state for r in top5)
            insights.append(
                AnalyticalInsight(
                    id=f"share_concentration_{target_year}",
                    category="share_concentration",
                    period=str(target_year),
                    title="Top-5 State Accident Share Concentration",
                    observation=(
                        f"In {target_year}, five States/UTs ({names_list}) accounted for "
                        f"{top5_share:.1f}% of India's reported road accidents."
                    ),
                    supporting_metric="share_of_total_pct",
                    value=top5_share,
                    state=None,
                    comparison_basis=f"{share_basis} ({rank_basis_label})",
                    rank_basis=rank_basis,
                    limitation=(
                        "Published State/UT shares are rounded to 1 decimal place and may sum "
                        "slightly above or below 100.0%."
                    ),
                )
            )

    # YoY insights when previous year exists
    if prev_year is not None:
        nat_prev_row = total_rows_by_year.get(prev_year)
        nat_curr_row = total_rows_by_year.get(target_year)
        nat_abs, nat_pct, nat_dir = _compute_growth_metrics(
            nat_prev_row.total_accidents if nat_prev_row else None,
            nat_curr_row.total_accidents if nat_curr_row else None,
        )
        if nat_abs is not None and nat_prev_row and nat_curr_row:
            pct_str = f" ({nat_pct:+.2f}%)" if nat_pct is not None else ""
            insights.append(
                AnalyticalInsight(
                    id=f"national_yoy_change_{prev_year}_{target_year}",
                    category="national_yoy_change",
                    period=f"{prev_year}-{target_year}",
                    title="National Year-over-Year Change",
                    observation=(
                        f"India's national reported total {nat_dir} by {abs(nat_abs):,} "
                        f"accidents{pct_str}, from {int(nat_prev_row.total_accidents):,} in "
                        f"{prev_year} to {int(nat_curr_row.total_accidents):,} in {target_year}."
                    ),
                    supporting_metric="national_total_accidents",
                    value=nat_abs,
                    state=None,
                    comparison_basis="National Total row year-over-year comparison",
                    rank_basis=None,
                    limitation=(
                        "Tracks aggregate annual counts only; does not indicate whether "
                        "changes reflect traffic volume, reporting coverage, or severity shifts."
                    ),
                )
            )

        prev_map = {r.state: r.total_accidents for r in state_rows_by_year.get(prev_year, [])}
        yoy_deltas: list[tuple[str, int, int, int, float | None]] = []
        for r in acc_rows:
            p_val = prev_map.get(r.state)
            d_val, p_pct, _ = _compute_growth_metrics(p_val, r.total_accidents)
            if d_val is not None and p_val is not None and r.total_accidents is not None:
                yoy_deltas.append((r.state, p_val, int(r.total_accidents), d_val, p_pct))

        increases = [d for d in yoy_deltas if d[3] > 0]
        if increases:
            leader = sorted(increases, key=lambda d: (-d[3], d[0]))[0]
            pct_txt = f" ({leader[4]:+.2f}%)" if leader[4] is not None else ""
            insights.append(
                AnalyticalInsight(
                    id=f"state_growth_leader_{prev_year}_{target_year}",
                    category="state_growth_leader",
                    period=f"{prev_year}-{target_year}",
                    title="Largest Absolute State Increase",
                    observation=(
                        f"{leader[0]} recorded the largest absolute year-over-year increase "
                        f"from {prev_year} to {target_year}: +{leader[3]:,} accidents{pct_txt} "
                        f"({leader[1]:,} to {leader[2]:,})."
                    ),
                    supporting_metric="yoy_abs_change",
                    value=leader[3],
                    state=leader[0],
                    comparison_basis="Absolute year-over-year accident count change",
                    rank_basis=None,
                    limitation=(
                        "Ranked by absolute change rather than percentage change to avoid "
                        "small-baseline distortion; does not identify causal factors."
                    ),
                )
            )

        decreases = [d for d in yoy_deltas if d[3] < 0]
        if decreases:
            decliner = sorted(decreases, key=lambda d: (d[3], d[0]))[0]
            pct_txt = f" ({decliner[4]:+.2f}%)" if decliner[4] is not None else ""
            insights.append(
                AnalyticalInsight(
                    id=f"state_decline_leader_{prev_year}_{target_year}",
                    category="state_decline_leader",
                    period=f"{prev_year}-{target_year}",
                    title="Largest Absolute State Decrease",
                    observation=(
                        f"{decliner[0]} recorded the largest absolute year-over-year decrease "
                        f"from {prev_year} to {target_year}: {decliner[3]:,} accidents{pct_txt} "
                        f"({decliner[1]:,} to {decliner[2]:,})."
                    ),
                    supporting_metric="yoy_abs_change",
                    value=decliner[3],
                    state=decliner[0],
                    comparison_basis="Absolute year-over-year accident count change",
                    rank_basis=None,
                    limitation=(
                        "Ranked by absolute change rather than percentage change to avoid "
                        "small-baseline distortion; does not prove intervention impact."
                    ),
                )
            )

    # Multi-year trajectory summary across all available years
    if len(years) >= 2:
        state_only_rows = [r for r in all_rows if not r.is_national_total]
        _, multi_summary = _build_multi_year_items(state_only_rows, years)
        span_label = f"{years[0]}-{years[-1]}"
        insuff_note = (
            f", and {multi_summary.insufficient_data_count} had incomplete data"
            if multi_summary.insufficient_data_count > 0
            else ""
        )
        insights.append(
            AnalyticalInsight(
                id=f"multi_year_trajectory_{years[0]}_{years[-1]}",
                category="multi_year_trajectory",
                period=span_label,
                title="Multi-Year State Trajectory Distribution",
                observation=(
                    f"Across {span_label}, {multi_summary.strictly_increasing_count} of "
                    f"{multi_summary.total_states} States/UTs increased every consecutive year, "
                    f"{multi_summary.strictly_decreasing_count} decreased every consecutive year, "
                    f"{multi_summary.mixed_count} followed mixed trajectories{insuff_note}."
                ),
                supporting_metric="multi_year_trajectory",
                value=multi_summary.strictly_increasing_count,
                state=None,
                comparison_basis="Full available multi-year accident count sequence",
                rank_basis=None,
                limitation=(
                    "Strict classification requires every consecutive year-to-year change to "
                    "share the same sign; missing years are classified as insufficient_data."
                ),
            )
        )

    return StatisticsInsightsResponse(
        year=target_year,
        rank_basis=rank_basis,
        insight_count=len(insights),
        insights=insights,
        source=_build_source_meta(dataset),
    )
