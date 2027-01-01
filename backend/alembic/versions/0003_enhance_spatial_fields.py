"""Add precision, contributing factors, hotspot boundary, and methodology columns.

Revision ID: 0003_enhance_spatial_fields
Revises: 0002_create_accident_tables
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_enhance_spatial_fields"
down_revision: Union[str, None] = "0002_create_accident_tables"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("accident_records", sa.Column("contributing_factors", sa.Text(), nullable=True))
    op.add_column(
        "accident_records",
        sa.Column("geometry_precision", sa.String(length=40), nullable=False, server_default="district"),
    )
    op.create_index(
        "ix_accident_records_geometry_precision",
        "accident_records",
        ["geometry_precision"],
    )

    op.add_column("hotspot_zones", sa.Column("hotspot_code", sa.String(length=64), nullable=True))
    op.add_column("hotspot_zones", sa.Column("boundary_geojson", sa.Text(), nullable=True))
    op.add_column("hotspot_zones", sa.Column("severity_breakdown", sa.Text(), nullable=True))
    op.add_column("hotspot_zones", sa.Column("analysis_period", sa.String(length=80), nullable=True))
    op.add_column("hotspot_zones", sa.Column("method", sa.String(length=160), nullable=True))
    op.create_index("ix_hotspot_zones_hotspot_code", "hotspot_zones", ["hotspot_code"])


def downgrade() -> None:
    op.drop_index("ix_hotspot_zones_hotspot_code", table_name="hotspot_zones")
    op.drop_column("hotspot_zones", "method")
    op.drop_column("hotspot_zones", "analysis_period")
    op.drop_column("hotspot_zones", "severity_breakdown")
    op.drop_column("hotspot_zones", "boundary_geojson")
    op.drop_column("hotspot_zones", "hotspot_code")

    op.drop_index("ix_accident_records_geometry_precision", table_name="accident_records")
    op.drop_column("accident_records", "geometry_precision")
    op.drop_column("accident_records", "contributing_factors")
