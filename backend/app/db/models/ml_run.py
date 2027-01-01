"""SQLAlchemy model storing verified Scikit-learn model evaluation runs."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MlModelRun(Base):
    """Persisted record of an actual model training and evaluation run (no fake metrics)."""

    __tablename__ = "ml_model_runs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    dataset_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    model_name: Mapped[str] = mapped_column(String(160), nullable=False)
    task_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    training_methodology: Mapped[str] = mapped_column(Text, nullable=False)
    testing_methodology: Mapped[str] = mapped_column(Text, nullable=False)
    preprocessing_summary: Mapped[str] = mapped_column(Text, nullable=False)
    training_rows: Mapped[int] = mapped_column(Integer, nullable=False)
    testing_rows: Mapped[int] = mapped_column(Integer, nullable=False)
    accuracy: Mapped[float] = mapped_column(Float, nullable=False)
    precision_weighted: Mapped[float] = mapped_column(Float, nullable=False)
    recall_weighted: Mapped[float] = mapped_column(Float, nullable=False)
    f1_weighted: Mapped[float] = mapped_column(Float, nullable=False)
    confusion_labels_json: Mapped[str] = mapped_column(Text, nullable=False)
    confusion_matrix_json: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    trained_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True,
    )
