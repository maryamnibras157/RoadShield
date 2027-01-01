"""Create dataset provenance, accident records, and hotspot tables.

Revision ID: 0002_create_accident_tables
Revises: 0001_create_users
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_create_accident_tables"
down_revision: Union[str, None] = "0001_create_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "dataset_sources",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("source_agency", sa.String(length=200), nullable=False),
        sa.Column("region_scope", sa.String(length=120), nullable=False),
        sa.Column("publication_year", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_dataset_sources_is_verified", "dataset_sources", ["is_verified"])

    op.create_table(
        "accident_records",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("country", sa.String(length=100), nullable=False),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("district", sa.String(length=120), nullable=True),
        sa.Column("severity", sa.String(length=40), nullable=False),
        sa.Column("category", sa.String(length=120), nullable=True),
        sa.Column("fatalities", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("injuries", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("location_label", sa.String(length=200), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_accident_records_dataset_id", "accident_records", ["dataset_id"])
    op.create_index("ix_accident_records_year", "accident_records", ["year"])
    op.create_index("ix_accident_records_country", "accident_records", ["country"])
    op.create_index("ix_accident_records_state", "accident_records", ["state"])
    op.create_index("ix_accident_records_district", "accident_records", ["district"])
    op.create_index("ix_accident_records_severity", "accident_records", ["severity"])
    op.create_index("ix_accident_records_category", "accident_records", ["category"])
    op.create_index(
        "ix_accidents_geo_year",
        "accident_records",
        ["country", "state", "district", "year"],
    )
    op.create_index(
        "ix_accidents_severity_year",
        "accident_records",
        ["severity", "year"],
    )

    op.create_table(
        "hotspot_zones",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("country", sa.String(length=100), nullable=False),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("district", sa.String(length=120), nullable=True),
        sa.Column("year", sa.Integer(), nullable=True),
        sa.Column("severity", sa.String(length=40), nullable=True),
        sa.Column("label", sa.String(length=200), nullable=False),
        sa.Column("center_lat", sa.Float(), nullable=False),
        sa.Column("center_lng", sa.Float(), nullable=False),
        sa.Column("accident_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_hotspot_zones_dataset_id", "hotspot_zones", ["dataset_id"])
    op.create_index("ix_hotspot_zones_country", "hotspot_zones", ["country"])
    op.create_index("ix_hotspot_zones_state", "hotspot_zones", ["state"])
    op.create_index("ix_hotspot_zones_district", "hotspot_zones", ["district"])
    op.create_index("ix_hotspot_zones_year", "hotspot_zones", ["year"])
    op.create_index("ix_hotspot_zones_severity", "hotspot_zones", ["severity"])
    op.create_index(
        "ix_hotspots_geo_year",
        "hotspot_zones",
        ["country", "state", "district", "year"],
    )


def downgrade() -> None:
    op.drop_table("hotspot_zones")
    op.drop_table("accident_records")
    op.drop_table("dataset_sources")
