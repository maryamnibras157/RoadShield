"""Add data_level, record_count, and structured contributing factor columns.

Revision ID: 0004_add_analysis_dimensions
Revises: 0003_enhance_spatial_fields
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_add_analysis_dimensions"
down_revision: Union[str, None] = "0003_enhance_spatial_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("accident_records", sa.Column("road_condition", sa.String(length=120), nullable=True))
    op.add_column("accident_records", sa.Column("weather_condition", sa.String(length=120), nullable=True))
    op.add_column("accident_records", sa.Column("vehicle_factor", sa.String(length=120), nullable=True))
    op.add_column("accident_records", sa.Column("human_factor", sa.String(length=120), nullable=True))
    op.add_column("accident_records", sa.Column("traffic_condition", sa.String(length=120), nullable=True))
    op.add_column(
        "accident_records",
        sa.Column("data_level", sa.String(length=24), nullable=False, server_default="incident"),
    )
    op.add_column(
        "accident_records",
        sa.Column("record_count", sa.Integer(), nullable=False, server_default="1"),
    )
    op.create_index("ix_accident_records_data_level", "accident_records", ["data_level"])


def downgrade() -> None:
    op.drop_index("ix_accident_records_data_level", table_name="accident_records")
    op.drop_column("accident_records", "record_count")
    op.drop_column("accident_records", "data_level")
    op.drop_column("accident_records", "traffic_condition")
    op.drop_column("accident_records", "human_factor")
    op.drop_column("accident_records", "vehicle_factor")
    op.drop_column("accident_records", "weather_condition")
    op.drop_column("accident_records", "road_condition")
