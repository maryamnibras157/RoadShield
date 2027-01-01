"""Create state_annual_statistics table for normalized state/UT annual metrics.

Revision ID: 0008_state_annual_statistics
Revises: 0007_add_postgis_geometry_cols
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0008_state_annual_statistics"
down_revision: Union[str, None] = "0007_add_postgis_geometry_cols"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "state_annual_statistics",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_sl_no", sa.String(length=16), nullable=True),
        sa.Column(
            "country",
            sa.String(length=100),
            nullable=False,
            server_default="India",
        ),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column(
            "is_national_total",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("total_accidents", sa.Integer(), nullable=True),
        sa.Column("national_rank", sa.Integer(), nullable=True),
        sa.Column("share_of_total_pct", sa.Double(), nullable=True),
        sa.Column("accidents_per_lakh_population", sa.Double(), nullable=True),
        sa.Column("accidents_per_10k_vehicles", sa.Double(), nullable=True),
        sa.Column("accidents_per_10k_km_roads", sa.Double(), nullable=True),
        sa.Column(
            "roads_rate_is_provisional",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "dataset_id",
            "state",
            "year",
            name="uq_state_annual_statistics_dataset_state_year",
        ),
    )
    op.create_index(
        "ix_state_annual_statistics_dataset_id",
        "state_annual_statistics",
        ["dataset_id"],
    )
    op.create_index(
        "ix_state_annual_statistics_state",
        "state_annual_statistics",
        ["state"],
    )
    op.create_index(
        "ix_state_annual_statistics_year",
        "state_annual_statistics",
        ["year"],
    )
    op.create_index(
        "ix_state_annual_statistics_is_national_total",
        "state_annual_statistics",
        ["is_national_total"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_state_annual_statistics_is_national_total",
        table_name="state_annual_statistics",
    )
    op.drop_index(
        "ix_state_annual_statistics_year",
        table_name="state_annual_statistics",
    )
    op.drop_index(
        "ix_state_annual_statistics_state",
        table_name="state_annual_statistics",
    )
    op.drop_index(
        "ix_state_annual_statistics_dataset_id",
        table_name="state_annual_statistics",
    )
    op.drop_table("state_annual_statistics")
