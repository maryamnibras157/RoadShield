"""SQLAlchemy model for official MoRTH highway blackspot reference records (2016–2018)."""

import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class OfficialBlackspot(Base, TimestampMixin):
    """Chainage/location-based highway blackspot reference entry (no GPS coordinates)."""

    __tablename__ = "official_blackspots"
    __table_args__ = (
        UniqueConstraint(
            "dataset_id",
            "source_row_number",
            name="uq_official_blackspots_dataset_source_row",
        ),
        CheckConstraint(
            "geographic_precision IN ('chainage', 'location_name')",
            name="ck_official_blackspots_geographic_precision",
        ),
        Index(
            "ix_official_blackspots_state_district_road",
            "state",
            "district_traffic_unit",
            "road_number_normalized",
        ),
        Index(
            "ix_official_blackspots_sum_mismatch",
            "has_accident_sum_mismatch",
            "has_fatality_sum_mismatch",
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
    source_row_number: Mapped[int] = mapped_column(Integer, nullable=False)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)

    # Raw verbatim CSV fields (never silently trimmed or overwritten)
    source_state: Mapped[str] = mapped_column(String(100), nullable=False)
    district_raw: Mapped[str] = mapped_column(String(120), nullable=False)
    police_station_raw: Mapped[str | None] = mapped_column(String(160), nullable=True)
    road_number_raw: Mapped[str] = mapped_column(String(80), nullable=False)
    location_name_raw: Mapped[str] = mapped_column(String(255), nullable=False)
    chainage_start_raw: Mapped[str | None] = mapped_column(String(120), nullable=True)
    chainage_end_raw: Mapped[str | None] = mapped_column(String(120), nullable=True)

    # Normalized query fields derived deterministically from raw source fields
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    district_traffic_unit: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
        index=True,
    )
    police_station: Mapped[str | None] = mapped_column(String(160), nullable=True)
    road_number_normalized: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
        index=True,
    )
    location_name: Mapped[str] = mapped_column(String(255), nullable=False)

    # Accident & fatality counts (NA preserved as NULL; reported totals kept verbatim)
    accidents_2016: Mapped[int | None] = mapped_column(Integer, nullable=True)
    accidents_2017: Mapped[int | None] = mapped_column(Integer, nullable=True)
    accidents_2018: Mapped[int | None] = mapped_column(Integer, nullable=True)
    accidents_total_reported: Mapped[int | None] = mapped_column(Integer, nullable=True)

    fatalities_2016: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fatalities_2017: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fatalities_2018: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fatalities_total_reported: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Separate data-quality & geographic precision indicators (no lat/lng or geometry)
    has_accident_sum_mismatch: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    has_fatality_sum_mismatch: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    has_chainage_format_note: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    geographic_precision: Mapped[str] = mapped_column(
        String(24),
        default="chainage",
        nullable=False,
    )
    assessment_period: Mapped[str] = mapped_column(
        String(24),
        default="2016-2018",
        nullable=False,
    )

    dataset = relationship("DatasetSource")
