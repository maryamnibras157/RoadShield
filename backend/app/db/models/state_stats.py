"""SQLAlchemy model for normalized state/UT annual aggregate road accident statistics."""

import uuid

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class StateAnnualStatistic(Base, TimestampMixin):
    """State/UT-level annual aggregate metrics from official reports (e.g. MoRTH Annexure 2)."""

    __tablename__ = "state_annual_statistics"
    __table_args__ = (
        UniqueConstraint(
            "dataset_id",
            "state",
            "year",
            name="uq_state_annual_statistics_dataset_state_year",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_sl_no: Mapped[str | None] = mapped_column(String(16), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    is_national_total: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        index=True,
    )
    total_accidents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    share_of_total_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    accidents_per_lakh_population: Mapped[float | None] = mapped_column(Float, nullable=True)
    accidents_per_10k_vehicles: Mapped[float | None] = mapped_column(Float, nullable=True)
    accidents_per_10k_km_roads: Mapped[float | None] = mapped_column(Float, nullable=True)
    roads_rate_is_provisional: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    dataset = relationship("DatasetSource")
