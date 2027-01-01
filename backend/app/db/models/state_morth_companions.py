"""SQLAlchemy ORM models for MoRTH 2024 companion State/UT aggregate statistics tables.

All tables in this module store State/UT-level annual aggregates ONLY:
- No incident-level records
- No district-level records
- No latitude, longitude, or PostGIS geometry columns
- All dataset-source foreign keys use ON DELETE RESTRICT to protect provenance integrity.
"""

import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class StateAnnualCasualty(Base, TimestampMixin):
    """State/UT-level annual persons killed, injured, and severity index (Annexures 3, 4, 6).

    Maintains independent dataset ownership via three nullable FKs so each CSV updates
    only its own metric group without overwriting values owned by another source.
    Severity index is a non-additive ratio and must never be summed across rows or years.
    """

    __tablename__ = "state_annual_casualties"
    __table_args__ = (
        UniqueConstraint(
            "country",
            "state",
            "year",
            "edition_year",
            name="uq_state_casualties_country_state_year_edition",
        ),
        CheckConstraint(
            "year BETWEEN 1970 AND 2100 AND edition_year BETWEEN 1970 AND 2100",
            name="ck_state_casualties_years",
        ),
        CheckConstraint(
            "is_national_total = (state = 'Total')",
            name="ck_state_casualties_national_total_flag",
        ),
        CheckConstraint(
            "(killed_dataset_id IS NOT NULL) "
            "OR (injured_dataset_id IS NOT NULL) "
            "OR (severity_dataset_id IS NOT NULL)",
            name="ck_state_casualties_source_required",
        ),
        CheckConstraint(
            "(killed_dataset_id IS NOT NULL) OR ("
            "total_killed IS NULL AND killed_national_rank IS NULL AND "
            "killed_share_pct IS NULL AND killed_per_lakh_population IS NULL AND "
            "killed_per_10k_vehicles IS NULL AND killed_per_10k_km_roads IS NULL AND "
            "killed_roads_rate_is_provisional = false)",
            name="ck_state_casualties_killed_source_coupling",
        ),
        CheckConstraint(
            "(injured_dataset_id IS NOT NULL) OR ("
            "total_injured IS NULL AND injured_national_rank IS NULL AND "
            "injured_share_pct IS NULL AND injured_per_lakh_population IS NULL AND "
            "injured_per_10k_vehicles IS NULL AND injured_per_10k_km_roads IS NULL AND "
            "injured_roads_rate_is_provisional = false)",
            name="ck_state_casualties_injured_source_coupling",
        ),
        CheckConstraint(
            "(severity_dataset_id IS NOT NULL) OR ("
            "severity_source_label IS NULL AND severity_index IS NULL AND "
            "severity_national_rank IS NULL)",
            name="ck_state_casualties_severity_source_coupling",
        ),
        CheckConstraint(
            "(total_killed IS NULL OR total_killed >= 0) AND "
            "(killed_national_rank IS NULL OR killed_national_rank >= 1) AND "
            "(killed_share_pct IS NULL OR killed_share_pct >= 0) AND "
            "(killed_per_lakh_population IS NULL OR killed_per_lakh_population >= 0) AND "
            "(killed_per_10k_vehicles IS NULL OR killed_per_10k_vehicles >= 0) AND "
            "(killed_per_10k_km_roads IS NULL OR killed_per_10k_km_roads >= 0) AND "
            "(total_injured IS NULL OR total_injured >= 0) AND "
            "(injured_national_rank IS NULL OR injured_national_rank >= 1) AND "
            "(injured_share_pct IS NULL OR injured_share_pct >= 0) AND "
            "(injured_per_lakh_population IS NULL OR injured_per_lakh_population >= 0) AND "
            "(injured_per_10k_vehicles IS NULL OR injured_per_10k_vehicles >= 0) AND "
            "(injured_per_10k_km_roads IS NULL OR injured_per_10k_km_roads >= 0) AND "
            "(severity_index IS NULL OR severity_index >= 0) AND "
            "(severity_national_rank IS NULL OR severity_national_rank >= 1)",
            name="ck_state_casualties_non_negative",
        ),
        CheckConstraint(
            "(NOT killed_roads_rate_is_provisional OR year = 2022) AND "
            "(NOT injured_roads_rate_is_provisional OR year = 2022)",
            name="ck_state_casualties_provisional_year",
        ),
        Index("ix_state_casualties_state_year", "state", "year"),
        Index("ix_state_casualties_year_nat_total", "year", "is_national_total"),
        Index("ix_state_casualties_edition_year", "edition_year"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    edition_year: Mapped[int] = mapped_column(Integer, nullable=False)
    source_sl_no: Mapped[str | None] = mapped_column(String(16), nullable=True)
    is_national_total: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Annexure 3 — Persons Killed (independent source ownership)
    killed_dataset_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    total_killed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    killed_national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    killed_share_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    killed_per_lakh_population: Mapped[float | None] = mapped_column(Float, nullable=True)
    killed_per_10k_vehicles: Mapped[float | None] = mapped_column(Float, nullable=True)
    killed_per_10k_km_roads: Mapped[float | None] = mapped_column(Float, nullable=True)
    killed_roads_rate_is_provisional: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    # Annexure 4 — Persons Injured (independent source ownership)
    injured_dataset_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    total_injured: Mapped[int | None] = mapped_column(Integer, nullable=True)
    injured_national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    injured_share_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    injured_per_lakh_population: Mapped[float | None] = mapped_column(Float, nullable=True)
    injured_per_10k_vehicles: Mapped[float | None] = mapped_column(Float, nullable=True)
    injured_per_10k_km_roads: Mapped[float | None] = mapped_column(Float, nullable=True)
    injured_roads_rate_is_provisional: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    # Annexure 6 — Accident Severity Index (non-additive; independent source ownership)
    severity_dataset_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    severity_source_label: Mapped[str | None] = mapped_column(String(40), nullable=True)
    severity_index: Mapped[float | None] = mapped_column(Float, nullable=True)
    severity_national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)

    killed_dataset = relationship("DatasetSource", foreign_keys=[killed_dataset_id])
    injured_dataset = relationship("DatasetSource", foreign_keys=[injured_dataset_id])
    severity_dataset = relationship("DatasetSource", foreign_keys=[severity_dataset_id])


class StateAnnualRoadCategoryStat(Base, TimestampMixin):
    """State/UT-level annual statistics by road category (Annexures 10, 15, 19)."""

    __tablename__ = "state_annual_road_category_stats"
    __table_args__ = (
        UniqueConstraint(
            "dataset_id",
            "state",
            "year",
            "road_category",
            name="uq_state_road_cat_dataset_state_year_cat",
        ),
        CheckConstraint(
            "year BETWEEN 1970 AND 2100",
            name="ck_state_road_cat_year",
        ),
        CheckConstraint(
            "road_category IN ('national_highway', 'state_highway', 'other_roads')",
            name="ck_state_road_cat_category",
        ),
        CheckConstraint(
            "is_national_total = (state = 'Total')",
            name="ck_state_road_cat_national_total_flag",
        ),
        CheckConstraint(
            "(fatal_accidents IS NULL OR fatal_accidents >= 0) AND "
            "(total_accidents IS NULL OR total_accidents >= 0) AND "
            "(accidents_national_rank IS NULL OR accidents_national_rank >= 1) AND "
            "(persons_killed IS NULL OR persons_killed >= 0) AND "
            "(killed_national_rank IS NULL OR killed_national_rank >= 1) AND "
            "(persons_injured IS NULL OR persons_injured >= 0) AND "
            "(injured_national_rank IS NULL OR injured_national_rank >= 1)",
            name="ck_state_road_cat_non_negative",
        ),
        CheckConstraint(
            "road_category = 'other_roads' OR ("
            "fatal_accidents IS NULL AND total_accidents IS NULL AND "
            "accidents_national_rank IS NULL AND persons_injured IS NULL AND "
            "injured_national_rank IS NULL)",
            name="ck_state_road_cat_nh_sh_null_extended_cols",
        ),
        Index(
            "ix_state_road_cat_state_year_cat",
            "state",
            "year",
            "road_category",
        ),
        Index(
            "ix_state_road_cat_year_cat_total",
            "year",
            "road_category",
            "is_national_total",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    source_sl_no: Mapped[str | None] = mapped_column(String(16), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    road_category: Mapped[str] = mapped_column(String(32), nullable=False)
    is_national_total: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    fatal_accidents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_accidents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    accidents_national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    persons_killed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    killed_national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    persons_injured: Mapped[int | None] = mapped_column(Integer, nullable=True)
    injured_national_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)

    dataset = relationship("DatasetSource")


class StateUrbanRuralStatistic(Base, TimestampMixin):
    """State/UT-level Urban, Rural, and Total breakdown (Annexure 39)."""

    __tablename__ = "state_urban_rural_statistics"
    __table_args__ = (
        UniqueConstraint(
            "dataset_id",
            "state",
            "year",
            "area_type",
            name="uq_state_urban_rural_dataset_state_year_area",
        ),
        CheckConstraint(
            "year BETWEEN 1970 AND 2100",
            name="ck_state_urban_rural_year",
        ),
        CheckConstraint(
            "area_type IN ('urban', 'rural', 'total')",
            name="ck_state_urban_rural_area_type",
        ),
        CheckConstraint(
            "is_national_total = (state = 'Total')",
            name="ck_state_urban_rural_national_total_flag",
        ),
        CheckConstraint(
            "(total_accidents IS NULL OR total_accidents >= 0) AND "
            "(persons_killed IS NULL OR persons_killed >= 0) AND "
            "(grievously_injured IS NULL OR grievously_injured >= 0) AND "
            "(minor_injured IS NULL OR minor_injured >= 0) AND "
            "(total_injured IS NULL OR total_injured >= 0)",
            name="ck_state_urban_rural_non_negative",
        ),
        CheckConstraint(
            "grievously_injured IS NULL OR minor_injured IS NULL OR total_injured IS NULL "
            "OR grievously_injured + minor_injured = total_injured",
            name="ck_state_urban_rural_injured_sum",
        ),
        Index(
            "ix_state_urban_rural_state_year_area",
            "state",
            "year",
            "area_type",
        ),
        Index(
            "ix_state_urban_rural_year_area_total",
            "year",
            "area_type",
            "is_national_total",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    source_sl_no: Mapped[str | None] = mapped_column(String(16), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    area_type: Mapped[str] = mapped_column(String(16), nullable=False)
    is_national_total: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    total_accidents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    persons_killed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    grievously_injured: Mapped[int | None] = mapped_column(Integer, nullable=True)
    minor_injured: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_injured: Mapped[int | None] = mapped_column(Integer, nullable=True)

    dataset = relationship("DatasetSource")
