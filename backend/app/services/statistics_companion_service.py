"""Read-only queries for MoRTH 2024 companion tables (strictly non-spatial, verified-only)."""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.models.accident import DatasetSource
from app.db.models.state_morth_companions import (
    StateAnnualCasualty,
    StateAnnualRoadCategoryStat,
    StateUrbanRuralStatistic,
)
from app.schemas.statistics import (
    CompanionSourceMeta,
    RoadCategory,
    RoadCategoryStatRow,
    RoadCategoryStatsResponse,
    StateCasualtiesResponse,
    StateCasualtyRow,
    UrbanRuralAreaType,
    UrbanRuralStatRow,
    UrbanRuralStatsResponse,
)

CASUALTIES_DISCLAIMER = (
    "State/UT-level annual aggregate casualty statistics only (MoRTH Annexures 3, 4, 6). "
    "Contains NO district-level rows, incident records, or GPS coordinates. "
    "severity_index is a non-additive ratio (persons killed per 100 accidents) and must never "
    "be summed across states or years. 2022 road-length rates are provisional. "
    "NULL represents unavailable source values ('NA'); legitimate zeros are preserved."
)

ROAD_CATEGORY_DISCLAIMER = (
    "State/UT-level annual road-category aggregate statistics only (MoRTH Annexures 10, 15, 19). "
    "National Highway and State Highway datasets report persons killed only; extended accident "
    "and injury fields remain NULL by source design. Contains NO district-level rows, incident "
    "records, or GPS coordinates."
)

URBAN_RURAL_DISCLAIMER = (
    "State/UT-level Urban, Rural, and Total aggregate statistics only (MoRTH Annexure 39). "
    "Includes grievously_injured, minor_injured, and total_injured counts verbatim. "
    "Contains NO district-level rows, incident records, or GPS coordinates."
)


def _to_source_meta(ds: DatasetSource, metric_group: str) -> CompanionSourceMeta:
    return CompanionSourceMeta(
        dataset_id=str(ds.id),
        metric_group=metric_group,
        name=ds.name,
        original_title=ds.original_title,
        source_agency=ds.source_agency,
        source_url=ds.source_url,
        source_resource_id=ds.source_resource_id,
        source_filename=ds.source_filename,
        sha256_checksum=ds.sha256_checksum,
        source_updated_at=ds.source_updated_at.isoformat() if ds.source_updated_at else None,
        publication_year=ds.publication_year,
        data_granularity="state",
        is_verified=ds.is_verified,
    )


def fetch_casualties(
    db: Session,
    *,
    state: str | None = None,
    year: int | None = None,
    edition_year: int | None = None,
    include_national_total: bool = True,
    limit: int = 200,
    offset: int = 0,
) -> StateCasualtiesResponse:
    # Determine available verified editions
    verified_ds_ids = set(
        db.execute(
            select(DatasetSource.id).where(DatasetSource.is_verified.is_(True))
        ).scalars().all()
    )
    if not verified_ds_ids:
        raise NotFoundError("No verified state-level casualty datasets are currently loaded.")

    target_edition = edition_year
    if target_edition is None:
        target_edition = db.execute(
            select(func.max(StateAnnualCasualty.edition_year)).where(
                (StateAnnualCasualty.killed_dataset_id.in_(verified_ds_ids))
                | (StateAnnualCasualty.injured_dataset_id.in_(verified_ds_ids))
                | (StateAnnualCasualty.severity_dataset_id.in_(verified_ds_ids))
            )
        ).scalar_one_or_none()
    if target_edition is None:
        raise NotFoundError("No verified state-level casualty statistics are currently loaded.")

    verified_filter = (
        StateAnnualCasualty.killed_dataset_id.in_(verified_ds_ids)
        | StateAnnualCasualty.injured_dataset_id.in_(verified_ds_ids)
        | StateAnnualCasualty.severity_dataset_id.in_(verified_ds_ids)
    )

    years_available = [
        int(y)
        for y in db.execute(
            select(StateAnnualCasualty.year)
            .where(StateAnnualCasualty.edition_year == target_edition, verified_filter)
            .distinct()
            .order_by(StateAnnualCasualty.year.asc())
        ).scalars().all()
    ]

    clauses = [StateAnnualCasualty.edition_year == target_edition, verified_filter]
    if state is not None and state.strip():
        clauses.append(func.lower(StateAnnualCasualty.state) == state.strip().lower())
    if year is not None:
        clauses.append(StateAnnualCasualty.year == year)
    if not include_national_total:
        clauses.append(StateAnnualCasualty.is_national_total.is_(False))

    total_count = int(
        db.execute(select(func.count(StateAnnualCasualty.id)).where(*clauses)).scalar_one()
    )

    rows = db.execute(
        select(StateAnnualCasualty)
        .where(*clauses)
        .order_by(
            StateAnnualCasualty.year.asc(),
            StateAnnualCasualty.is_national_total.asc(),
            StateAnnualCasualty.state.asc(),
        )
        .limit(limit)
        .offset(offset)
    ).scalars().all()

    # Collect independent verified source metadata (never expose unverified FK metric groups)
    used_source_ids: dict[str, set[uuid.UUID]] = {
        "killed": set(),
        "injured": set(),
        "severity": set(),
    }
    items: list[StateCasualtyRow] = []
    for r in rows:
        k_ok = r.killed_dataset_id in verified_ds_ids
        i_ok = r.injured_dataset_id in verified_ds_ids
        s_ok = r.severity_dataset_id in verified_ds_ids
        if k_ok and r.killed_dataset_id:
            used_source_ids["killed"].add(r.killed_dataset_id)
        if i_ok and r.injured_dataset_id:
            used_source_ids["injured"].add(r.injured_dataset_id)
        if s_ok and r.severity_dataset_id:
            used_source_ids["severity"].add(r.severity_dataset_id)

        items.append(
            StateCasualtyRow(
                country=r.country,
                state=r.state,
                year=r.year,
                edition_year=r.edition_year,
                source_sl_no=r.source_sl_no,
                is_national_total=r.is_national_total,
                killed_dataset_id=str(r.killed_dataset_id) if k_ok and r.killed_dataset_id else None,
                total_killed=r.total_killed if k_ok else None,
                killed_national_rank=r.killed_national_rank if k_ok else None,
                killed_share_pct=r.killed_share_pct if k_ok else None,
                killed_per_lakh_population=r.killed_per_lakh_population if k_ok else None,
                killed_per_10k_vehicles=r.killed_per_10k_vehicles if k_ok else None,
                killed_per_10k_km_roads=r.killed_per_10k_km_roads if k_ok else None,
                killed_roads_rate_is_provisional=bool(r.killed_roads_rate_is_provisional) if k_ok else False,
                injured_dataset_id=str(r.injured_dataset_id) if i_ok and r.injured_dataset_id else None,
                total_injured=r.total_injured if i_ok else None,
                injured_national_rank=r.injured_national_rank if i_ok else None,
                injured_share_pct=r.injured_share_pct if i_ok else None,
                injured_per_lakh_population=r.injured_per_lakh_population if i_ok else None,
                injured_per_10k_vehicles=r.injured_per_10k_vehicles if i_ok else None,
                injured_per_10k_km_roads=r.injured_per_10k_km_roads if i_ok else None,
                injured_roads_rate_is_provisional=bool(r.injured_roads_rate_is_provisional) if i_ok else False,
                severity_dataset_id=str(r.severity_dataset_id) if s_ok and r.severity_dataset_id else None,
                severity_source_label=r.severity_source_label if s_ok else None,
                severity_index=r.severity_index if s_ok else None,
                severity_national_rank=r.severity_national_rank if s_ok else None,
            )
        )

    all_ids = set().union(*used_source_ids.values())
    ds_map = (
        {
            d.id: d
            for d in db.execute(
                select(DatasetSource).where(DatasetSource.id.in_(all_ids))
            ).scalars().all()
        }
        if all_ids
        else {}
    )
    sources: list[CompanionSourceMeta] = []
    for grp in ("killed", "injured", "severity"):
        for dsid in sorted(used_source_ids[grp], key=str):
            if dsid in ds_map:
                sources.append(_to_source_meta(ds_map[dsid], grp))

    return StateCasualtiesResponse(
        edition_year=int(target_edition),
        years_available=years_available,
        total_count=total_count,
        limit=limit,
        offset=offset,
        items=items,
        sources=sources,
        disclaimer=CASUALTIES_DISCLAIMER,
    )


def fetch_road_category_stats(
    db: Session,
    *,
    state: str | None = None,
    year: int | None = None,
    road_category: RoadCategory | None = None,
    include_national_total: bool = True,
    limit: int = 500,
    offset: int = 0,
) -> RoadCategoryStatsResponse:
    # Select latest verified dataset independently per road_category to prevent double-counting
    selected_datasets: dict[str, DatasetSource] = {}
    for cat in ("national_highway", "state_highway", "other_roads"):
        ds = db.execute(
            select(DatasetSource)
            .join(
                StateAnnualRoadCategoryStat,
                StateAnnualRoadCategoryStat.dataset_id == DatasetSource.id,
            )
            .where(
                DatasetSource.is_verified.is_(True),
                StateAnnualRoadCategoryStat.road_category == cat,
            )
            .order_by(
                DatasetSource.publication_year.desc().nullslast(),
                DatasetSource.imported_at.desc().nullslast(),
                DatasetSource.id.asc(),
            )
            .limit(1)
        ).scalar_one_or_none()
        if ds is not None:
            selected_datasets[cat] = ds

    if not selected_datasets:
        raise NotFoundError("No verified road-category statistics datasets are currently loaded.")

    selected_ds_ids = [d.id for d in selected_datasets.values()]
    years_available = [
        int(y)
        for y in db.execute(
            select(StateAnnualRoadCategoryStat.year)
            .where(StateAnnualRoadCategoryStat.dataset_id.in_(selected_ds_ids))
            .distinct()
            .order_by(StateAnnualRoadCategoryStat.year.asc())
        ).scalars().all()
    ]
    categories_available: list[RoadCategory] = [
        c  # type: ignore[misc]
        for c in ("national_highway", "state_highway", "other_roads")
        if c in selected_datasets
    ]

    clauses = [StateAnnualRoadCategoryStat.dataset_id.in_(selected_ds_ids)]
    if road_category is not None:
        if road_category not in selected_datasets:
            return RoadCategoryStatsResponse(
                years_available=years_available,
                categories_available=categories_available,
                total_count=0,
                limit=limit,
                offset=offset,
                items=[],
                sources=[],
                disclaimer=ROAD_CATEGORY_DISCLAIMER,
            )
        clauses = [
            StateAnnualRoadCategoryStat.dataset_id == selected_datasets[road_category].id,
            StateAnnualRoadCategoryStat.road_category == road_category,
        ]
    if state is not None and state.strip():
        clauses.append(func.lower(StateAnnualRoadCategoryStat.state) == state.strip().lower())
    if year is not None:
        clauses.append(StateAnnualRoadCategoryStat.year == year)
    if not include_national_total:
        clauses.append(StateAnnualRoadCategoryStat.is_national_total.is_(False))

    total_count = int(
        db.execute(
            select(func.count(StateAnnualRoadCategoryStat.id)).where(*clauses)
        ).scalar_one()
    )

    rows = db.execute(
        select(StateAnnualRoadCategoryStat)
        .where(*clauses)
        .order_by(
            StateAnnualRoadCategoryStat.year.asc(),
            StateAnnualRoadCategoryStat.road_category.asc(),
            StateAnnualRoadCategoryStat.is_national_total.asc(),
            StateAnnualRoadCategoryStat.state.asc(),
        )
        .limit(limit)
        .offset(offset)
    ).scalars().all()

    items = [
        RoadCategoryStatRow(
            dataset_id=str(r.dataset_id),
            country=r.country,
            state=r.state,
            year=r.year,
            road_category=r.road_category,  # type: ignore[arg-type]
            source_sl_no=r.source_sl_no,
            is_national_total=r.is_national_total,
            fatal_accidents=r.fatal_accidents,
            total_accidents=r.total_accidents,
            accidents_national_rank=r.accidents_national_rank,
            persons_killed=r.persons_killed,
            killed_national_rank=r.killed_national_rank,
            persons_injured=r.persons_injured,
            injured_national_rank=r.injured_national_rank,
        )
        for r in rows
    ]

    active_cats = [road_category] if road_category else categories_available
    sources = [
        _to_source_meta(selected_datasets[c], c)
        for c in active_cats
        if c in selected_datasets
    ]

    return RoadCategoryStatsResponse(
        years_available=years_available,
        categories_available=categories_available,
        total_count=total_count,
        limit=limit,
        offset=offset,
        items=items,
        sources=sources,
        disclaimer=ROAD_CATEGORY_DISCLAIMER,
    )


def fetch_urban_rural_stats(
    db: Session,
    *,
    state: str | None = None,
    year: int | None = None,
    area_type: UrbanRuralAreaType | None = None,
    include_national_total: bool = True,
    limit: int = 200,
    offset: int = 0,
) -> UrbanRuralStatsResponse:
    dataset = db.execute(
        select(DatasetSource)
        .join(
            StateUrbanRuralStatistic,
            StateUrbanRuralStatistic.dataset_id == DatasetSource.id,
        )
        .where(DatasetSource.is_verified.is_(True))
        .order_by(
            DatasetSource.publication_year.desc().nullslast(),
            DatasetSource.imported_at.desc().nullslast(),
            DatasetSource.id.asc(),
        )
        .limit(1)
    ).scalar_one_or_none()
    if dataset is None:
        raise NotFoundError("No verified urban/rural statistics dataset is currently loaded.")

    years_available = [
        int(y)
        for y in db.execute(
            select(StateUrbanRuralStatistic.year)
            .where(StateUrbanRuralStatistic.dataset_id == dataset.id)
            .distinct()
            .order_by(StateUrbanRuralStatistic.year.asc())
        ).scalars().all()
    ]
    if not years_available:
        raise NotFoundError("No reporting years are available in urban/rural statistics.")

    target_year = years_available[-1] if year is None else year
    if target_year not in years_available:
        raise NotFoundError(
            f"Year {target_year} is not available in urban/rural statistics "
            f"(available: {', '.join(str(y) for y in years_available)})."
        )

    clauses = [
        StateUrbanRuralStatistic.dataset_id == dataset.id,
        StateUrbanRuralStatistic.year == target_year,
    ]
    if state is not None and state.strip():
        clauses.append(func.lower(StateUrbanRuralStatistic.state) == state.strip().lower())
    if area_type is not None:
        clauses.append(StateUrbanRuralStatistic.area_type == area_type)
    if not include_national_total:
        clauses.append(StateUrbanRuralStatistic.is_national_total.is_(False))

    total_count = int(
        db.execute(select(func.count(StateUrbanRuralStatistic.id)).where(*clauses)).scalar_one()
    )

    rows = db.execute(
        select(StateUrbanRuralStatistic)
        .where(*clauses)
        .order_by(
            StateUrbanRuralStatistic.is_national_total.asc(),
            StateUrbanRuralStatistic.state.asc(),
            StateUrbanRuralStatistic.area_type.asc(),
        )
        .limit(limit)
        .offset(offset)
    ).scalars().all()

    items = [
        UrbanRuralStatRow(
            dataset_id=str(r.dataset_id),
            country=r.country,
            state=r.state,
            year=r.year,
            area_type=r.area_type,  # type: ignore[arg-type]
            source_sl_no=r.source_sl_no,
            is_national_total=r.is_national_total,
            total_accidents=r.total_accidents,
            persons_killed=r.persons_killed,
            grievously_injured=r.grievously_injured,
            minor_injured=r.minor_injured,
            total_injured=r.total_injured,
        )
        for r in rows
    ]

    return UrbanRuralStatsResponse(
        year=target_year,
        years_available=years_available,
        total_count=total_count,
        limit=limit,
        offset=offset,
        items=items,
        source=_to_source_meta(dataset, "urban_rural"),
        disclaimer=URBAN_RURAL_DISCLAIMER,
    )
