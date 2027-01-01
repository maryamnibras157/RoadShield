"""Evidence-based recommendation builder derived strictly from verified DB findings.

Language rule:
Never claim an intervention will definitely reduce accidents without causal evidence.
Use cautious, engineering-review wording tied directly to observed records.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models.accident import AccidentRecord, DatasetSource, HotspotZone
from app.schemas.decision import RecommendationItem

EVIDENCE_NOTICE = (
    "Recommendations highlight areas warranting field inspection and engineering review "
    "based on observed historical records. They do not guarantee future accident reductions."
)


def _apply_filters(stmt, *, country: str | None, state: str | None, district: str | None):
    stmt = stmt.join(DatasetSource, AccidentRecord.dataset_id == DatasetSource.id).where(
        DatasetSource.is_verified.is_(True)
    )
    if country:
        stmt = stmt.where(AccidentRecord.country == country)
    if state:
        stmt = stmt.where(AccidentRecord.state == state)
    if district:
        stmt = stmt.where(AccidentRecord.district == district)
    return stmt


def build_recommendations(
    db: Session,
    *,
    country: str | None = None,
    state: str | None = None,
    district: str | None = None,
) -> tuple[bool, list[RecommendationItem]]:
    """Generate structured recommendations strictly from verified analytical findings."""
    totals = db.execute(
        _apply_filters(
            select(
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
                func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                func.coalesce(func.sum(AccidentRecord.injuries), 0),
            ),
            country=country,
            state=state,
            district=district,
        )
    ).one()
    total_acc = int(totals[0] or 0)
    total_fat = int(totals[1] or 0)

    if total_acc == 0:
        return (False, [])

    area_label = (
        ", ".join(p for p in [district, state, country] if p)
        or "Selected verified regions"
    )
    base_limit = (
        "Findings reflect historical reported data only; local field audits, traffic "
        "volume, and road geometry surveys should precede infrastructure decisions."
    )

    recommendations: list[RecommendationItem] = []

    # 1. Hotspot-backed infrastructure / signage review
    hs_stmt = (
        select(
            HotspotZone.hotspot_code,
            HotspotZone.label,
            HotspotZone.district,
            HotspotZone.state,
            HotspotZone.accident_count,
            HotspotZone.analysis_period,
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

    top_hotspot = db.execute(
        hs_stmt.order_by(HotspotZone.accident_count.desc()).limit(1)
    ).first()
    if top_hotspot is not None:
        hs_code = str(top_hotspot[0] or "HOTSPOT")
        hs_area = ", ".join(p for p in [top_hotspot[2], top_hotspot[3]] if p)
        hs_cnt = int(top_hotspot[4])
        period = f" ({top_hotspot[5]})" if top_hotspot[5] else ""
        recommendations.append(
            RecommendationItem(
                id=f"infra-{hs_code.lower()}",
                category="Road infrastructure improvements",
                identified_issue=f"Recurring accident concentration at {top_hotspot[1]} ({hs_code})",
                supporting_data=f"{hs_cnt:,} verified records clustered at this zone{period}.",
                geographic_area=hs_area or area_label,
                suggested_intervention=(
                    "Conduct a targeted road safety audit covering junction layout, lane "
                    "markings, median openings, and pedestrian crossing facilities."
                ),
                reason_for_recommendation=(
                    "Repeated collisions at a localized zone suggest site-specific road "
                    "geometry or conflict points may be contributing factors worth reviewing."
                ),
                priority_level="high" if hs_cnt >= 15 else "medium",
                data_limitations=base_limit,
            )
        )

    # 2. High fatal proportion -> Speed management review
    fatal_share = (total_fat / total_acc) * 100.0 if total_acc > 0 else 0.0
    if total_fat > 0 and fatal_share >= 15.0:
        recommendations.append(
            RecommendationItem(
                id="speed-fatal-share",
                category="Speed management",
                identified_issue="Elevated fatality ratio across verified accident records",
                supporting_data=(
                    f"{total_fat:,} fatalities across {total_acc:,} verified accidents "
                    f"({fatal_share:.1f}% fatal ratio)."
                ),
                geographic_area=area_label,
                suggested_intervention=(
                    "Evaluate posted speed limits, speed-calming measures near junctions "
                    "and settlements, and targeted enforcement on high-severity corridors."
                ),
                reason_for_recommendation=(
                    "Higher fatality ratios often warrant reviewing travel speeds and "
                    "roadside forgiveness on corridors with frequent severe impacts."
                ),
                priority_level="high" if fatal_share >= 25.0 else "medium",
                data_limitations=(
                    f"{base_limit} Reported counts do not include measured vehicle speed logs."
                ),
            )
        )

    # 3. Night-time incident concentration -> Lighting review (timestamped incident records only)
    ts_rows = db.execute(
        _apply_filters(
            select(AccidentRecord.occurred_at, AccidentRecord.record_count).where(
                AccidentRecord.data_level == "incident",
                AccidentRecord.occurred_at.is_not(None),
            ),
            country=country,
            state=state,
            district=district,
        )
    ).all()
    if len(ts_rows) >= 20:
        ts_total = sum(int(r[1]) for r in ts_rows)
        night_count = sum(
            int(r[1]) for r in ts_rows if r[0].hour >= 18 or r[0].hour < 6
        )
        night_share = (night_count / ts_total) * 100.0 if ts_total > 0 else 0.0
        if night_share >= 35.0:
            recommendations.append(
                RecommendationItem(
                    id="lighting-night-share",
                    category="Lighting improvements",
                    identified_issue="Notable share of accidents occurring between 18:00 and 06:00",
                    supporting_data=(
                        f"{night_count:,} of {ts_total:,} timestamped incident records "
                        f"({night_share:.1f}%) occurred during dark hours."
                    ),
                    geographic_area=area_label,
                    suggested_intervention=(
                        "Inspect street lighting coverage, reflective delineators, and "
                        "high-visibility crosswalk markings along affected corridors."
                    ),
                    reason_for_recommendation=(
                        "Reduced nighttime visibility can make hazards, pedestrians, and "
                        "stopped vehicles harder to detect without adequate illumination."
                    ),
                    priority_level="high" if night_share >= 45.0 else "medium",
                    data_limitations=(
                        "Timestamp share alone does not confirm whether existing street "
                        "lights were absent, obscured, or non-functional."
                    ),
                )
            )

    # 4. Human-related factor review (only if recorded)
    human_rows = db.execute(
        _apply_filters(
            select(
                AccidentRecord.human_factor,
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
            ).where(AccidentRecord.human_factor.is_not(None)),
            country=country,
            state=state,
            district=district,
        )
        .group_by(AccidentRecord.human_factor)
        .order_by(func.sum(AccidentRecord.record_count).desc())
        .limit(1)
    ).first()
    if human_rows is not None and int(human_rows[1]) > 0:
        recommendations.append(
            RecommendationItem(
                id="awareness-human-factor",
                category="Public road safety awareness",
                identified_issue=f"Frequently recorded human factor: {human_rows[0]}",
                supporting_data=(
                    f"{int(human_rows[1]):,} verified records cite '{human_rows[0]}'."
                ),
                geographic_area=area_label,
                suggested_intervention=(
                    "Consider targeted road safety awareness campaigns and driver education "
                    "aligned with the specific recorded behavioral factor."
                ),
                reason_for_recommendation=(
                    "Addressing frequently cited road-user factors alongside engineering "
                    "reviews supports a balanced safety strategy."
                ),
                priority_level="medium",
                data_limitations=(
                    "Human-factor labels depend on investigator reporting consistency "
                    "and may under-represent underlying road design influences."
                ),
            )
        )

    # 5. Road condition / signage review (only if recorded)
    road_rows = db.execute(
        _apply_filters(
            select(
                AccidentRecord.road_condition,
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
            ).where(AccidentRecord.road_condition.is_not(None)),
            country=country,
            state=state,
            district=district,
        )
        .group_by(AccidentRecord.road_condition)
        .order_by(func.sum(AccidentRecord.record_count).desc())
        .limit(1)
    ).first()
    if road_rows is not None and int(road_rows[1]) > 0:
        recommendations.append(
            RecommendationItem(
                id="signage-road-condition",
                category="Road signage improvements",
                identified_issue=f"Recurring recorded road condition: {road_rows[0]}",
                supporting_data=(
                    f"{int(road_rows[1]):,} verified records report '{road_rows[0]}'."
                ),
                geographic_area=area_label,
                suggested_intervention=(
                    "Review advance warning signage, hazard markers, and surface "
                    "maintenance schedules on segments reporting this condition."
                ),
                reason_for_recommendation=(
                    "Clear advance warnings help drivers adjust speed and braking "
                    "distance when encountering known road surface conditions."
                ),
                priority_level="medium",
                data_limitations=base_limit,
            )
        )

    # 6. Traffic condition review (only if recorded)
    traffic_rows = db.execute(
        _apply_filters(
            select(
                AccidentRecord.traffic_condition,
                func.coalesce(func.sum(AccidentRecord.record_count), 0),
            ).where(AccidentRecord.traffic_condition.is_not(None)),
            country=country,
            state=state,
            district=district,
        )
        .group_by(AccidentRecord.traffic_condition)
        .order_by(func.sum(AccidentRecord.record_count).desc())
        .limit(1)
    ).first()
    if traffic_rows is not None and int(traffic_rows[1]) > 0:
        recommendations.append(
            RecommendationItem(
                id="traffic-condition-review",
                category="Traffic management",
                identified_issue=f"Frequently recorded traffic context: {traffic_rows[0]}",
                supporting_data=(
                    f"{int(traffic_rows[1]):,} verified records note '{traffic_rows[0]}'."
                ),
                geographic_area=area_label,
                suggested_intervention=(
                    "Assess signal timing, turn lanes, peak-hour enforcement, and "
                    "vulnerable road-user separation in affected corridors."
                ),
                reason_for_recommendation=(
                    "Managing conflict points during recurring traffic conditions may "
                    "support safer vehicle and pedestrian movement."
                ),
                priority_level="low",
                data_limitations=base_limit,
            )
        )

    return (True, recommendations)
