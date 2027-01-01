"""Pydantic schemas for Decision Support recommendations."""

from typing import Literal

from pydantic import BaseModel

InterventionCategory = Literal[
    "Road infrastructure improvements",
    "Traffic management",
    "Road signage improvements",
    "Lighting improvements",
    "Speed management",
    "Public road safety awareness",
]

PriorityLevel = Literal["high", "medium", "low"]


class RecommendationItem(BaseModel):
    id: str
    category: InterventionCategory
    identified_issue: str
    supporting_data: str
    geographic_area: str
    suggested_intervention: str
    reason_for_recommendation: str
    priority_level: PriorityLevel
    data_limitations: str


class DecisionSupportResponse(BaseModel):
    data_available: bool
    message: str
    evidence_notice: str
    recommendation_count: int
    recommendations: list[RecommendationItem]
