"""Create state_boundaries table with PostGIS MultiPolygon columns for State/UT choropleth.

Revision ID: 0010_state_boundaries
Revises: 0009_official_blackspots
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
from geoalchemy2 import Geometry
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0010_state_boundaries"
down_revision: Union[str, None] = "0009_official_blackspots"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "state_boundaries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("canonical_state", sa.String(length=100), nullable=False),
        sa.Column("source_name", sa.String(length=100), nullable=False),
        sa.Column("iso_code", sa.String(length=16), nullable=True),
        sa.Column("source_shape_id", sa.String(length=64), nullable=True),
        sa.Column("source_attribution", sa.String(length=255), nullable=False),
        sa.Column("license", sa.String(length=100), nullable=False),
        sa.Column("boundary_year_note", sa.String(length=255), nullable=True),
        sa.Column("sha256_checksum", sa.String(length=64), nullable=False),
        sa.Column("simplification_tolerance_deg", sa.Float(), nullable=False),
        sa.Column(
            "geom",
            Geometry(geometry_type="MULTIPOLYGON", srid=4326, spatial_index=False),
            nullable=False,
        ),
        sa.Column(
            "geom_simplified",
            Geometry(geometry_type="MULTIPOLYGON", srid=4326, spatial_index=False),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint("canonical_state", name="uq_state_boundaries_canonical_state"),
    )
    op.create_index(
        "ix_state_boundaries_canonical_state",
        "state_boundaries",
        ["canonical_state"],
        unique=True,
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_state_boundaries_geom_gist "
        "ON state_boundaries USING GIST (geom);"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_state_boundaries_geom_simplified_gist "
        "ON state_boundaries USING GIST (geom_simplified);"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_state_boundaries_geom_simplified_gist;")
    op.execute("DROP INDEX IF EXISTS ix_state_boundaries_geom_gist;")
    op.drop_index("ix_state_boundaries_canonical_state", table_name="state_boundaries")
    op.drop_table("state_boundaries")
