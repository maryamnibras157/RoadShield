"""Registered SQLAlchemy ORM models."""

from app.db.models.accident import AccidentRecord, DatasetSource, HotspotZone
from app.db.models.blackspot import OfficialBlackspot
from app.db.models.ml_run import MlModelRun
from app.db.models.state_boundary import StateBoundary
from app.db.models.state_morth_companions import (
    StateAnnualCasualty,
    StateAnnualRoadCategoryStat,
    StateUrbanRuralStatistic,
)
from app.db.models.state_stats import StateAnnualStatistic
from app.db.models.user import User

__all__ = [
    "User",
    "DatasetSource",
    "AccidentRecord",
    "HotspotZone",
    "MlModelRun",
    "StateAnnualStatistic",
    "StateAnnualCasualty",
    "StateAnnualRoadCategoryStat",
    "StateUrbanRuralStatistic",
    "StateBoundary",
    "OfficialBlackspot",
]
