"""Decision Support endpoint providing evidence-backed road safety recommendations."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.errors import ServiceUnavailableError
from app.db.models.user import User
from app.schemas.decision import DecisionSupportResponse
from app.services.decision_engine import EVIDENCE_NOTICE, build_recommendations

router = APIRouter(prefix="/decision-support", tags=["Decision Support"])


@router.get(
    "/recommendations",
    response_model=DecisionSupportResponse,
    summary="Retrieve evidence-based Recommended Road Safety Actions",
)
def get_recommendations(
    country: str | None = Query(default=None),
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DecisionSupportResponse:
    try:
        data_available, items = build_recommendations(
            db,
            country=country,
            state=state,
            district=district,
        )
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Database is unreachable. Start PostgreSQL / PostGIS to load recommendations."
        ) from exc

    if not data_available:
        return DecisionSupportResponse(
            data_available=False,
            message=(
                "No verified data available for the selected filters. "
                "Recommendations are generated only from verified analytical findings."
            ),
            evidence_notice=EVIDENCE_NOTICE,
            recommendation_count=0,
            recommendations=[],
        )

    return DecisionSupportResponse(
        data_available=True,
        message=(
            f"{len(items)} evidence-based action(s) derived from verified records."
            if items
            else "Verified records exist, though no threshold-triggered actions were identified for the current selection."
        ),
        evidence_notice=EVIDENCE_NOTICE,
        recommendation_count=len(items),
        recommendations=items,
    )
