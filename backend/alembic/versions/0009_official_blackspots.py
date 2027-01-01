"""Create official_blackspots table for MoRTH 2016-2018 highway blackspot references.

Revision ID: 0009_official_blackspots
Revises: 0008_state_annual_statistics
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0009_official_blackspots"
down_revision: Union[str, None] = "0008_state_annual_statistics"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "official_blackspots",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_row_number", sa.Integer(), nullable=False),
        sa.Column(
            "country",
            sa.String(length=100),
            nullable=False,
            server_default="India",
        ),
        # Verbatim raw CSV fields
        sa.Column("source_state", sa.String(length=100), nullable=False),
        sa.Column("district_raw", sa.String(length=120), nullable=False),
        sa.Column("police_station_raw", sa.String(length=160), nullable=True),
        sa.Column("road_number_raw", sa.String(length=80), nullable=False),
        sa.Column("location_name_raw", sa.String(length=255), nullable=False),
        sa.Column("chainage_start_raw", sa.String(length=120), nullable=True),
        sa.Column("chainage_end_raw", sa.String(length=120), nullable=True),
        # Normalized query fields
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("district_traffic_unit", sa.String(length=120), nullable=False),
        sa.Column("police_station", sa.String(length=160), nullable=True),
        sa.Column("road_number_normalized", sa.String(length=80), nullable=True),
        sa.Column("location_name", sa.String(length=255), nullable=False),
        # Accident & fatality counts (nullable integers; reported totals preserved)
        sa.Column("accidents_2016", sa.Integer(), nullable=True),
        sa.Column("accidents_2017", sa.Integer(), nullable=True),
        sa.Column("accidents_2018", sa.Integer(), nullable=True),
        sa.Column("accidents_total_reported", sa.Integer(), nullable=True),
        sa.Column("fatalities_2016", sa.Integer(), nullable=True),
        sa.Column("fatalities_2017", sa.Integer(), nullable=True),
        sa.Column("fatalities_2018", sa.Integer(), nullable=True),
        sa.Column("fatalities_total_reported", sa.Integer(), nullable=True),
        # Separate mismatch flags & geographic precision (no coordinates or geometry)
        sa.Column(
            "has_accident_sum_mismatch",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "has_fatality_sum_mismatch",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "has_chainage_format_note",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "geographic_precision",
            sa.String(length=24),
            nullable=False,
            server_default="chainage",
        ),
        sa.Column(
            "assessment_period",
            sa.String(length=24),
            nullable=False,
            server_default="2016-2018",
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "dataset_id",
            "source_row_number",
            name="uq_official_blackspots_dataset_source_row",
        ),
        sa.CheckConstraint(
            "geographic_precision IN ('chainage', 'location_name')",
            name="ck_official_blackspots_geographic_precision",
        ),
    )
    op.create_index(
        "ix_official_blackspots_dataset_id",
        "official_blackspots",
        ["dataset_id"],
    )
    op.create_index(
        "ix_official_blackspots_state",
        "official_blackspots",
        ["state"],
    )
    op.create_index(
        "ix_official_blackspots_district_traffic_unit",
        "official_blackspots",
        ["district_traffic_unit"],
    )
    op.create_index(
        "ix_official_blackspots_road_number_normalized",
        "official_blackspots",
        ["road_number_normalized"],
    )
    op.create_index(
        "ix_official_blackspots_state_district_road",
        "official_blackspots",
        ["state", "district_traffic_unit", "road_number_normalized"],
    )
    op.create_index(
        "ix_official_blackspots_sum_mismatch",
        "official_blackspots",
        ["has_accident_sum_mismatch", "has_fatality_sum_mismatch"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_official_blackspots_sum_mismatch",
        table_name="official_blackspots",
    )
    op.drop_index(
        "ix_official_blackspots_state_district_road",
        table_name="official_blackspots",
    )
    op.drop_index(
        "ix_official_blackspots_road_number_normalized",
        table_name="official_blackspots",
    )
    op.drop_index(
        "ix_official_blackspots_district_traffic_unit",
        table_name="official_blackspots",
    )
    op.drop_index(
        "ix_official_blackspots_state",
        table_name="official_blackspots",
    )
    op.drop_index(
        "ix_official_blackspots_dataset_id",
        table_name="official_blackspots",
    )
    op.drop_table("official_blackspots")
