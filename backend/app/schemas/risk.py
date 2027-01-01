"""Pydantic schemas for the RoadShield Risk Analysis and ML evaluation module."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

RiskBand = Literal["high", "moderate", "lower"]


class DataReadinessSummary(BaseModel):
    verified_incident_rows: int
    verified_aggregate_rows: int
    missing_values: dict[str, int]
    inconsistent_records: int
    inconsistency_notes: list[str]
    severity_class_distribution: dict[str, int]
    excluded_leakage_columns: list[str]
    ready_for_training: bool
    blocking_reasons: list[str]
    status_message: str


class GeographicRiskItem(BaseModel):
    location: str
    state: str
    accident_count: int
    fatalities: int
    injuries: int
    fatal_share_pct: float
    historical_concentration_score: float
    historical_band: RiskBand
    data_basis: str


class HistoricalRiskTrendPoint(BaseModel):
    year: int
    accidents: int
    fatalities: int
    fatal_share_pct: float


class HighPriorityArea(BaseModel):
    identifier: str
    label: str
    state: str
    district: str | None = None
    verified_records: int
    analysis_period: str | None = None
    method: str
    basis: Literal["identified_hotspot", "historical_concentration"]


class ModelEvaluationSummary(BaseModel):
    id: str
    model_name: str
    task_type: str
    training_methodology: str
    testing_methodology: str
    preprocessing_summary: str
    training_rows: int
    testing_rows: int
    accuracy: float
    precision_weighted: float
    recall_weighted: float
    f1_weighted: float
    confusion_labels: list[str]
    confusion_matrix: list[list[int]]
    trained_at: datetime
    notes: str | None = None


class RiskAnalysisResponse(BaseModel):
    data_available: bool
    message: str
    readiness: DataReadinessSummary
    geographic_risk: list[GeographicRiskItem]
    historical_patterns: list[HistoricalRiskTrendPoint]
    high_priority_areas: list[HighPriorityArea]
    model_evaluation: ModelEvaluationSummary | None = None
    methodology_steps: list[str]
    limitations: list[str]
