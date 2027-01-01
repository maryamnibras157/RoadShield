"""SQLAlchemy model for India State/UT polygon boundaries (non-authoritative visualization layer)."""

import uuid

from geoalchemy2 import Geometry
from sqlalchemy import Float, Index, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class StateBoundary(Base, TimestampMixin):
    """PostGIS MultiPolygon boundary for one State/UT joined to state_annual_statistics."""

    __tablename__ = "state_boundaries"
    __table_args__ = (
        Index("ix_state_boundaries_canonical_state", "canonical_state", unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    canonical_state: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    source_name: Mapped[str] = mapped_column(String(100), nullable=False)
    iso_code: Mapped[str | None] = mapped_column(String(16), nullable=True)
    source_shape_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_attribution: Mapped[str] = mapped_column(String(255), nullable=False)
    license: Mapped[str] = mapped_column(String(100), nullable=False)
    boundary_year_note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    sha256_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    simplification_tolerance_deg: Mapped[float] = mapped_column(Float, nullable=False)

    # Original downloaded geometry retained as authoritative source record
    geom: Mapped[object] = mapped_column(
        Geometry(geometry_type="MULTIPOLYGON", srid=4326, spatial_index=True),
        nullable=False,
    )
    # Topology-preserving simplified copy used for fast browser GeoJSON delivery
    geom_simplified: Mapped[object] = mapped_column(
        Geometry(geometry_type="MULTIPOLYGON", srid=4326, spatial_index=True),
        nullable=False,
    )
