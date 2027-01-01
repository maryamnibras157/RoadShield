"""SQLAlchemy models for verified historical road accident datasets and hotspots."""

import uuid
from datetime import datetime

from geoalchemy2 import Geometry
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class DatasetSource(Base, TimestampMixin):
    """Provenance record for an imported road accident dataset."""

    __tablename__ = "dataset_sources"
    __table_args__ = (
        CheckConstraint(
            "sha256_checksum IS NULL OR sha256_checksum ~ '^[0-9a-f]{64}$'",
            name="ck_dataset_sources_sha256_hex",
        ),
        Index(
            "uq_dataset_sources_source_resource_id",
            "source_resource_id",
            unique=True,
            postgresql_where=text("source_resource_id IS NOT NULL"),
        ),
        Index("ix_dataset_sources_sha256_checksum", "sha256_checksum"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    original_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    source_agency: Mapped[str] = mapped_column(String(200), nullable=False)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_resource_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    source_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    sha256_checksum: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    region_scope: Mapped[str] = mapped_column(String(120), nullable=False)
    data_granularity: Mapped[str] = mapped_column(String(40), default="district", nullable=False)
    publication_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    available_fields: Mapped[str | None] = mapped_column(Text, nullable=True)
    imported_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    accidents: Mapped[list["AccidentRecord"]] = relationship(
        back_populates="dataset",
        cascade="all, delete-orphan",
    )
    hotspots: Mapped[list["HotspotZone"]] = relationship(
        back_populates="dataset",
        cascade="all, delete-orphan",
    )


class AccidentRecord(Base, TimestampMixin):
    """Single validated historical road accident record linked to its source dataset."""

    __tablename__ = "accident_records"
    __table_args__ = (
        Index("ix_accidents_geo_year", "country", "state", "district", "year"),
        Index("ix_accidents_severity_year", "severity", "year"),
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
    occurred_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    country: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    district: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    severity: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    category: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    fatalities: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    injuries: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    contributing_factors: Mapped[str | None] = mapped_column(Text, nullable=True)
    road_condition: Mapped[str | None] = mapped_column(String(120), nullable=True)
    weather_condition: Mapped[str | None] = mapped_column(String(120), nullable=True)
    vehicle_factor: Mapped[str | None] = mapped_column(String(120), nullable=True)
    human_factor: Mapped[str | None] = mapped_column(String(120), nullable=True)
    traffic_condition: Mapped[str | None] = mapped_column(String(120), nullable=True)
    data_level: Mapped[str] = mapped_column(
        String(24),
        default="incident",
        nullable=False,
        index=True,
    )
    record_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    geom: Mapped[object | None] = mapped_column(
        Geometry(geometry_type="POINT", srid=4326, spatial_index=True),
        nullable=True,
    )
    geometry_precision: Mapped[str] = mapped_column(
        String(40),
        default="district",
        nullable=False,
        index=True,
    )
    location_label: Mapped[str | None] = mapped_column(String(200), nullable=True)

    dataset: Mapped[DatasetSource] = relationship(back_populates="accidents")


class HotspotZone(Base, TimestampMixin):
    """Identified high-risk accident hotspot derived from verified accident records."""

    __tablename__ = "hotspot_zones"
    __table_args__ = (
        Index("ix_hotspots_geo_year", "country", "state", "district", "year"),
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
    hotspot_code: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    country: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    district: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    year: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    severity: Mapped[str | None] = mapped_column(String(40), nullable=True, index=True)
    label: Mapped[str] = mapped_column(String(200), nullable=False)
    center_lat: Mapped[float] = mapped_column(Float, nullable=False)
    center_lng: Mapped[float] = mapped_column(Float, nullable=False)
    center_geom: Mapped[object | None] = mapped_column(
        Geometry(geometry_type="POINT", srid=4326, spatial_index=True),
        nullable=True,
    )
    boundary_geojson: Mapped[str | None] = mapped_column(Text, nullable=True)
    boundary_geom: Mapped[object | None] = mapped_column(
        Geometry(geometry_type="GEOMETRY", srid=4326, spatial_index=True),
        nullable=True,
    )
    accident_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    severity_breakdown: Mapped[str | None] = mapped_column(Text, nullable=True)
    analysis_period: Mapped[str | None] = mapped_column(String(80), nullable=True)
    method: Mapped[str | None] = mapped_column(String(160), nullable=True)

    dataset: Mapped[DatasetSource] = relationship(back_populates="hotspots")
