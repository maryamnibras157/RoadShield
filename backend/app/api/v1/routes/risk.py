"""Risk Analysis endpoints separating historical concentration from ML prediction."""

import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Select, desc, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.accident import AccidentRecord, DatasetSource, HotspotZone
from app.db.models.ml_run import MlModelRun
from app.db.models.user import User
from app.schemas.risk import (
    DataReadinessSummary,
    GeographicRiskItem,
    HighPriorityArea,
    HistoricalRiskTrendPoint,
    ModelEvaluationSummary,
    RiskAnalysisResponse,
    RiskBand,
)

router = APIRouter(prefix="/risk", tags=["Risk Analysis"])

MIN_TRAINING_ROWS = 100
MIN_SAMPLES_PER_CLASS = 15
LEAKAGE_COLUMNS = ["severity", "fatalities", "injuries"]

METHODOLOGY_STEPS = [
    "Historical concentration analysis aggregates verified accident records by location and year using severity-weighted past counts (accidents + 3 × fatalities + 1 × injuries, normalized 0–100 within the active selection).",
    "Pre-training data audit inspects row volume, missing values, duplicates, invalid coordinates or negative counts, and class balance before any Scikit-learn model can run.",
    "Leakage prevention excludes outcome columns (severity, fatalities, injuries) from predictive feature sets and fits preprocessing strictly inside the training split.",
    "Predictive classification uses Scikit-learn Pipelines with an 80/20 stratified holdout evaluation reporting Accuracy, weighted Precision, Recall, F1-score, and the Confusion Matrix.",
]

LIMITATIONS = [
    "Historical hotspot identification summarizes past reported accidents and is never a guarantee of future accidents at the same location.",
    "Under-reporting of minor collisions and missing road-exposure data (traffic volume, population, road length) can skew raw concentration rankings.",
    "District-level aggregates cannot pinpoint exact intersections or road segments.",
    "Predictive evaluation metrics are displayed only after a verified training run is stored in ml_model_runs.",
]


def _base_incident_stmt(
    stmt: Select,
    *,
    country: str | None = None,
    state: str | None = None,
    district: str | None = None,
) -> Select:
    stmt = stmt.join(DatasetSource, AccidentRecord.dataset_id == DatasetSource.id).where(
        DatasetSource.is_verified.is_(True),
        AccidentRecord.data_level == "incident",
    )
    if country:
        stmt = stmt.where(AccidentRecord.country == country)
    if state:
        stmt = stmt.where(AccidentRecord.state == state)
    if district:
        stmt = stmt.where(AccidentRecord.district == district)
    return stmt


def _classify_band(score: float) -> RiskBand:
    if score >= 67.0:
        return "high"
    if score >= 34.0:
        return "moderate"
    return "lower"


@router.get(
    "/analysis",
    response_model=RiskAnalysisResponse,
    summary="Retrieve historical risk patterns, readiness audit, and real ML evaluation (if trained)",
)
def get_risk_analysis(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RiskAnalysisResponse:
    try:
        incident_rows = int(
            db.execute(
                _base_incident_stmt(
                    select(func.count(AccidentRecord.id)),
                    country=country,
                    state=state,
                    district=district,
                )
            ).scalar_one()
            or 0
        )

        aggregate_stmt = (
            select(func.count(AccidentRecord.id))
            .join(DatasetSource, AccidentRecord.dataset_id == DatasetSource.id)
            .where(
                DatasetSource.is_verified.is_(True),
                AccidentRecord.data_level != "incident",
            )
        )
        if country:
            aggregate_stmt = aggregate_stmt.where(AccidentRecord.country == country)
        if state:
            aggregate_stmt = aggregate_stmt.where(AccidentRecord.state == state)
        if district:
            aggregate_stmt = aggregate_stmt.where(AccidentRecord.district == district)
        aggregate_rows = int(db.execute(aggregate_stmt).scalar_one() or 0)

        # Data quality & readiness inspection on verified incident-level rows
        missing_values: dict[str, int] = {}
        inconsistent_records = 0
        inconsistency_notes: list[str] = []
        severity_classes: dict[str, int] = {}

        if incident_rows > 0:
            for label, col in [
                ("district", AccidentRecord.district),
                ("category", AccidentRecord.category),
                ("latitude", AccidentRecord.latitude),
                ("longitude", AccidentRecord.longitude),
                ("road_condition", AccidentRecord.road_condition),
                ("weather_condition", AccidentRecord.weather_condition),
                ("human_factor", AccidentRecord.human_factor),
            ]:
                miss_cnt = int(
                    db.execute(
                        _base_incident_stmt(
                            select(func.count(AccidentRecord.id)),
                            country=country,
                            state=state,
                            district=district,
                        ).where(col.is_(None))
                    ).scalar_one()
                    or 0
                )
                if miss_cnt > 0:
                    missing_values[label] = miss_cnt

            neg_cnt = int(
                db.execute(
                    _base_incident_stmt(
                        select(func.count(AccidentRecord.id)),
                        country=country,
                        state=state,
                        district=district,
                    ).where(
                        (AccidentRecord.fatalities < 0) | (AccidentRecord.injuries < 0)
                    )
                ).scalar_one()
                or 0
            )
            if neg_cnt > 0:
                inconsistent_records += neg_cnt
                inconsistency_notes.append(f"{neg_cnt} record(s) have negative fatality or injury counts.")

            bad_coord_cnt = int(
                db.execute(
                    _base_incident_stmt(
                        select(func.count(AccidentRecord.id)),
                        country=country,
                        state=state,
                        district=district,
                    ).where(
                        (AccidentRecord.latitude.is_not(None) & ~AccidentRecord.latitude.between(-90, 90))
                        | (AccidentRecord.longitude.is_not(None) & ~AccidentRecord.longitude.between(-180, 180))
                    )
                ).scalar_one()
                or 0
            )
            if bad_coord_cnt > 0:
                inconsistent_records += bad_coord_cnt
                inconsistency_notes.append(f"{bad_coord_cnt} record(s) have out-of-range WGS 84 coordinates.")

            sev_rows = db.execute(
                _base_incident_stmt(
                    select(AccidentRecord.severity, func.count(AccidentRecord.id)),
                    country=country,
                    state=state,
                    district=district,
                ).group_by(AccidentRecord.severity)
            ).all()
            severity_classes = {str(r[0]): int(r[1]) for r in sev_rows}

        blocking_reasons: list[str] = []
        if incident_rows < MIN_TRAINING_ROWS:
            blocking_reasons.append(
                f"At least {MIN_TRAINING_ROWS} verified incident-level records are required for "
                f"predictive training (currently {incident_rows})."
            )
        if len(severity_classes) < 2:
            blocking_reasons.append(
                "At least 2 distinct verified severity classes are required to train a classifier."
            )
        else:
            small = [
                f"{k} ({v})" for k, v in severity_classes.items() if v < MIN_SAMPLES_PER_CLASS
            ]
            if small:
                blocking_reasons.append(
                    f"Each severity class needs at least {MIN_SAMPLES_PER_CLASS} records; "
                    f"currently insufficient: {', '.join(small)}."
                )
        if inconsistent_records > 0:
            blocking_reasons.append(
                f"Resolve {inconsistent_records} inconsistent record(s) before training."
            )

        ready_for_training = len(blocking_reasons) == 0
        status_message = (
            "Verified dataset meets baseline readiness checks for Scikit-learn training."
            if ready_for_training
            else "Prediction is currently unavailable until sufficient clean, verified incident-level training data is loaded."
        )

        # Historical concentration (strictly descriptive — never labeled as prediction)
        loc_col = AccidentRecord.district if state else AccidentRecord.state
        geo_rows = db.execute(
            _base_incident_stmt(
                select(
                    loc_col,
                    AccidentRecord.state,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                    func.coalesce(func.sum(AccidentRecord.injuries), 0),
                ),
                country=country,
                state=state,
                district=district,
            )
            .where(loc_col.is_not(None))
            .group_by(loc_col, AccidentRecord.state)
            .order_by(func.sum(AccidentRecord.record_count).desc())
            .limit(12)
        ).all()

        weighted_scores = [
            int(r[2]) + 3 * int(r[3]) + int(r[4]) for r in geo_rows
        ]
        max_weighted = max(weighted_scores) if weighted_scores else 0

        geographic_risk: list[GeographicRiskItem] = []
        for row, weighted in zip(geo_rows, weighted_scores):
            acc = int(row[2])
            fat = int(row[3])
            inj = int(row[4])
            score = round((weighted / max_weighted) * 100.0, 1) if max_weighted > 0 else 0.0
            geographic_risk.append(
                GeographicRiskItem(
                    location=str(row[0]),
                    state=str(row[1]),
                    accident_count=acc,
                    fatalities=fat,
                    injuries=inj,
                    fatal_share_pct=round((fat / acc) * 100.0, 1) if acc > 0 else 0.0,
                    historical_concentration_score=score,
                    historical_band=_classify_band(score),
                    data_basis="Historical accident concentration (not a future prediction)",
                )
            )

        # Historical year trends
        yr_rows = db.execute(
            _base_incident_stmt(
                select(
                    AccidentRecord.year,
                    func.coalesce(func.sum(AccidentRecord.record_count), 0),
                    func.coalesce(func.sum(AccidentRecord.fatalities), 0),
                ),
                country=country,
                state=state,
                district=district,
            )
            .group_by(AccidentRecord.year)
            .order_by(AccidentRecord.year.asc())
        ).all()

        historical_patterns = [
            HistoricalRiskTrendPoint(
                year=int(r[0]),
                accidents=int(r[1]),
                fatalities=int(r[2]),
                fatal_share_pct=round((int(r[2]) / int(r[1])) * 100.0, 1)
                if int(r[1]) > 0
                else 0.0,
            )
            for r in yr_rows
        ]

        # High-priority areas: verified hotspots first, otherwise top historical locations
        hs_stmt = (
            select(
                HotspotZone.hotspot_code,
                HotspotZone.id,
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

        hs_rows = db.execute(
            hs_stmt.order_by(HotspotZone.accident_count.desc()).limit(6)
        ).all()

        high_priority_areas = [
            HighPriorityArea(
                identifier=str(r[0]) if r[0] else str(r[1])[:8].upper(),
                label=str(r[2]),
                state=str(r[3]),
                district=r[4],
                verified_records=int(r[5]),
                analysis_period=r[6],
                method=str(r[7]) if r[7] else "Documented hotspot clustering",
                basis="identified_hotspot",
            )
            for r in hs_rows
        ]

        if not high_priority_areas and geographic_risk:
            high_priority_areas = [
                HighPriorityArea(
                    identifier=f"HIST-{idx + 1:02d}",
                    label=item.location,
                    state=item.state,
                    district=item.location if state else None,
                    verified_records=item.accident_count,
                    analysis_period=None,
                    method="Severity-weighted historical concentration index",
                    basis="historical_concentration",
                )
                for idx, item in enumerate(geographic_risk[:5])
            ]

        # Latest persisted REAL model evaluation run (never fabricated)
        latest_run = db.execute(
            select(MlModelRun).order_by(desc(MlModelRun.trained_at)).limit(1)
        ).scalar_one_or_none()

        model_evaluation: ModelEvaluationSummary | None = None
        if latest_run is not None:
            model_evaluation = ModelEvaluationSummary(
                id=str(latest_run.id),
                model_name=latest_run.model_name,
                task_type=latest_run.task_type,
                training_methodology=latest_run.training_methodology,
                testing_methodology=latest_run.testing_methodology,
                preprocessing_summary=latest_run.preprocessing_summary,
                training_rows=latest_run.training_rows,
                testing_rows=latest_run.testing_rows,
                accuracy=latest_run.accuracy,
                precision_weighted=latest_run.precision_weighted,
                recall_weighted=latest_run.recall_weighted,
                f1_weighted=latest_run.f1_weighted,
                confusion_labels=json.loads(latest_run.confusion_labels_json),
                confusion_matrix=json.loads(latest_run.confusion_matrix_json),
                trained_at=latest_run.trained_at,
                notes=latest_run.notes,
            )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load risk analysis."
        ) from exc

    data_available = incident_rows > 0 or len(high_priority_areas) > 0
    return RiskAnalysisResponse(
        data_available=data_available,
        message=(
            "Historical risk patterns compiled from verified records."
            if data_available
            else "No verified incident-level data is currently available for risk analysis."
        ),
        readiness=DataReadinessSummary(
            verified_incident_rows=incident_rows,
            verified_aggregate_rows=aggregate_rows,
            missing_values=missing_values,
            inconsistent_records=inconsistent_records,
            inconsistency_notes=inconsistency_notes,
            severity_class_distribution=severity_classes,
            excluded_leakage_columns=LEAKAGE_COLUMNS,
            ready_for_training=ready_for_training,
            blocking_reasons=blocking_reasons,
            status_message=status_message,
        ),
        geographic_risk=geographic_risk,
        historical_patterns=historical_patterns,
        high_priority_areas=high_priority_areas,
        model_evaluation=model_evaluation,
        methodology_steps=METHODOLOGY_STEPS,
        limitations=LIMITATIONS,
    )
