"""Create companion State/UT aggregate tables for MoRTH 2024 datasets.

Creates three strictly non-spatial tables (all dataset-source FKs ON DELETE RESTRICT):
- state_annual_casualties (Annexures 3, 4, 6; independent per-source ownership + edition_year)
- state_annual_road_category_stats (Annexures 10, 15, 19)
- state_urban_rural_statistics (Annexure 39)

Revision ID: 0012_create_morth_companions
Revises: 0011_dataset_sources_provenance
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0012_create_morth_companions"
down_revision: Union[str, None] = "0011_dataset_sources_provenance"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. state_annual_casualties (Annexures 3, 4, 6)
    op.create_table(
        "state_annual_casualties",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "country",
            sa.String(length=100),
            nullable=False,
            server_default="India",
        ),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("edition_year", sa.Integer(), nullable=False),
        sa.Column("source_sl_no", sa.String(length=16), nullable=True),
        sa.Column(
            "is_national_total",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        # Annexure 3 — Persons Killed
        sa.Column(
            "killed_dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("total_killed", sa.Integer(), nullable=True),
        sa.Column("killed_national_rank", sa.Integer(), nullable=True),
        sa.Column("killed_share_pct", sa.Double(), nullable=True),
        sa.Column("killed_per_lakh_population", sa.Double(), nullable=True),
        sa.Column("killed_per_10k_vehicles", sa.Double(), nullable=True),
        sa.Column("killed_per_10k_km_roads", sa.Double(), nullable=True),
        sa.Column(
            "killed_roads_rate_is_provisional",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        # Annexure 4 — Persons Injured
        sa.Column(
            "injured_dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("total_injured", sa.Integer(), nullable=True),
        sa.Column("injured_national_rank", sa.Integer(), nullable=True),
        sa.Column("injured_share_pct", sa.Double(), nullable=True),
        sa.Column("injured_per_lakh_population", sa.Double(), nullable=True),
        sa.Column("injured_per_10k_vehicles", sa.Double(), nullable=True),
        sa.Column("injured_per_10k_km_roads", sa.Double(), nullable=True),
        sa.Column(
            "injured_roads_rate_is_provisional",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        # Annexure 6 — Accident Severity Index (non-additive)
        sa.Column(
            "severity_dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("severity_source_label", sa.String(length=40), nullable=True),
        sa.Column("severity_index", sa.Double(), nullable=True),
        sa.Column("severity_national_rank", sa.Integer(), nullable=True),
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
        sa.UniqueConstraint(
            "country",
            "state",
            "year",
            "edition_year",
            name="uq_state_casualties_country_state_year_edition",
        ),
        sa.CheckConstraint(
            "year BETWEEN 1970 AND 2100 AND edition_year BETWEEN 1970 AND 2100",
            name="ck_state_casualties_years",
        ),
        sa.CheckConstraint(
            "is_national_total = (state = 'Total')",
            name="ck_state_casualties_national_total_flag",
        ),
        sa.CheckConstraint(
            "(killed_dataset_id IS NOT NULL) "
            "OR (injured_dataset_id IS NOT NULL) "
            "OR (severity_dataset_id IS NOT NULL)",
            name="ck_state_casualties_source_required",
        ),
        sa.CheckConstraint(
            "(killed_dataset_id IS NOT NULL) OR ("
            "total_killed IS NULL AND killed_national_rank IS NULL AND "
            "killed_share_pct IS NULL AND killed_per_lakh_population IS NULL AND "
            "killed_per_10k_vehicles IS NULL AND killed_per_10k_km_roads IS NULL AND "
            "killed_roads_rate_is_provisional = false)",
            name="ck_state_casualties_killed_source_coupling",
        ),
        sa.CheckConstraint(
            "(injured_dataset_id IS NOT NULL) OR ("
            "total_injured IS NULL AND injured_national_rank IS NULL AND "
            "injured_share_pct IS NULL AND injured_per_lakh_population IS NULL AND "
            "injured_per_10k_vehicles IS NULL AND injured_per_10k_km_roads IS NULL AND "
            "injured_roads_rate_is_provisional = false)",
            name="ck_state_casualties_injured_source_coupling",
        ),
        sa.CheckConstraint(
            "(severity_dataset_id IS NOT NULL) OR ("
            "severity_source_label IS NULL AND severity_index IS NULL AND "
            "severity_national_rank IS NULL)",
            name="ck_state_casualties_severity_source_coupling",
        ),
        sa.CheckConstraint(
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
        sa.CheckConstraint(
            "(NOT killed_roads_rate_is_provisional OR year = 2022) AND "
            "(NOT injured_roads_rate_is_provisional OR year = 2022)",
            name="ck_state_casualties_provisional_year",
        ),
    )
    op.create_index(
        "ix_state_annual_casualties_killed_dataset_id",
        "state_annual_casualties",
        ["killed_dataset_id"],
    )
    op.create_index(
        "ix_state_annual_casualties_injured_dataset_id",
        "state_annual_casualties",
        ["injured_dataset_id"],
    )
    op.create_index(
        "ix_state_annual_casualties_severity_dataset_id",
        "state_annual_casualties",
        ["severity_dataset_id"],
    )
    op.create_index(
        "ix_state_casualties_state_year",
        "state_annual_casualties",
        ["state", "year"],
    )
    op.create_index(
        "ix_state_casualties_year_nat_total",
        "state_annual_casualties",
        ["year", "is_national_total"],
    )
    op.create_index(
        "ix_state_casualties_edition_year",
        "state_annual_casualties",
        ["edition_year"],
    )

    # 2. state_annual_road_category_stats (Annexures 10, 15, 19)
    op.create_table(
        "state_annual_road_category_stats",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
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
        sa.Column("road_category", sa.String(length=32), nullable=False),
        sa.Column(
            "is_national_total",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("fatal_accidents", sa.Integer(), nullable=True),
        sa.Column("total_accidents", sa.Integer(), nullable=True),
        sa.Column("accidents_national_rank", sa.Integer(), nullable=True),
        sa.Column("persons_killed", sa.Integer(), nullable=True),
        sa.Column("killed_national_rank", sa.Integer(), nullable=True),
        sa.Column("persons_injured", sa.Integer(), nullable=True),
        sa.Column("injured_national_rank", sa.Integer(), nullable=True),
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
        sa.UniqueConstraint(
            "dataset_id",
            "state",
            "year",
            "road_category",
            name="uq_state_road_cat_dataset_state_year_cat",
        ),
        sa.CheckConstraint(
            "year BETWEEN 1970 AND 2100",
            name="ck_state_road_cat_year",
        ),
        sa.CheckConstraint(
            "road_category IN ('national_highway', 'state_highway', 'other_roads')",
            name="ck_state_road_cat_category",
        ),
        sa.CheckConstraint(
            "is_national_total = (state = 'Total')",
            name="ck_state_road_cat_national_total_flag",
        ),
        sa.CheckConstraint(
            "(fatal_accidents IS NULL OR fatal_accidents >= 0) AND "
            "(total_accidents IS NULL OR total_accidents >= 0) AND "
            "(accidents_national_rank IS NULL OR accidents_national_rank >= 1) AND "
            "(persons_killed IS NULL OR persons_killed >= 0) AND "
            "(killed_national_rank IS NULL OR killed_national_rank >= 1) AND "
            "(persons_injured IS NULL OR persons_injured >= 0) AND "
            "(injured_national_rank IS NULL OR injured_national_rank >= 1)",
            name="ck_state_road_cat_non_negative",
        ),
        sa.CheckConstraint(
            "road_category = 'other_roads' OR ("
            "fatal_accidents IS NULL AND total_accidents IS NULL AND "
            "accidents_national_rank IS NULL AND persons_injured IS NULL AND "
            "injured_national_rank IS NULL)",
            name="ck_state_road_cat_nh_sh_null_extended_cols",
        ),
    )
    op.create_index(
        "ix_state_annual_road_category_stats_dataset_id",
        "state_annual_road_category_stats",
        ["dataset_id"],
    )
    op.create_index(
        "ix_state_road_cat_state_year_cat",
        "state_annual_road_category_stats",
        ["state", "year", "road_category"],
    )
    op.create_index(
        "ix_state_road_cat_year_cat_total",
        "state_annual_road_category_stats",
        ["year", "road_category", "is_national_total"],
    )

    # 3. state_urban_rural_statistics (Annexure 39)
    op.create_table(
        "state_urban_rural_statistics",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="RESTRICT"),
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
        sa.Column("area_type", sa.String(length=16), nullable=False),
        sa.Column(
            "is_national_total",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("total_accidents", sa.Integer(), nullable=True),
        sa.Column("persons_killed", sa.Integer(), nullable=True),
        sa.Column("grievously_injured", sa.Integer(), nullable=True),
        sa.Column("minor_injured", sa.Integer(), nullable=True),
        sa.Column("total_injured", sa.Integer(), nullable=True),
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
        sa.UniqueConstraint(
            "dataset_id",
            "state",
            "year",
            "area_type",
            name="uq_state_urban_rural_dataset_state_year_area",
        ),
        sa.CheckConstraint(
            "year BETWEEN 1970 AND 2100",
            name="ck_state_urban_rural_year",
        ),
        sa.CheckConstraint(
            "area_type IN ('urban', 'rural', 'total')",
            name="ck_state_urban_rural_area_type",
        ),
        sa.CheckConstraint(
            "is_national_total = (state = 'Total')",
            name="ck_state_urban_rural_national_total_flag",
        ),
        sa.CheckConstraint(
            "(total_accidents IS NULL OR total_accidents >= 0) AND "
            "(persons_killed IS NULL OR persons_killed >= 0) AND "
            "(grievously_injured IS NULL OR grievously_injured >= 0) AND "
            "(minor_injured IS NULL OR minor_injured >= 0) AND "
            "(total_injured IS NULL OR total_injured >= 0)",
            name="ck_state_urban_rural_non_negative",
        ),
        sa.CheckConstraint(
            "grievously_injured IS NULL OR minor_injured IS NULL OR total_injured IS NULL "
            "OR grievously_injured + minor_injured = total_injured",
            name="ck_state_urban_rural_injured_sum",
        ),
    )
    op.create_index(
        "ix_state_urban_rural_statistics_dataset_id",
        "state_urban_rural_statistics",
        ["dataset_id"],
    )
    op.create_index(
        "ix_state_urban_rural_state_year_area",
        "state_urban_rural_statistics",
        ["state", "year", "area_type"],
    )
    op.create_index(
        "ix_state_urban_rural_year_area_total",
        "state_urban_rural_statistics",
        ["year", "area_type", "is_national_total"],
    )


def downgrade() -> None:
    # 3. Drop state_urban_rural_statistics
    op.drop_index(
        "ix_state_urban_rural_year_area_total",
        table_name="state_urban_rural_statistics",
    )
    op.drop_index(
        "ix_state_urban_rural_state_year_area",
        table_name="state_urban_rural_statistics",
    )
    op.drop_index(
        "ix_state_urban_rural_statistics_dataset_id",
        table_name="state_urban_rural_statistics",
    )
    op.drop_table("state_urban_rural_statistics")

    # 2. Drop state_annual_road_category_stats
    op.drop_index(
        "ix_state_road_cat_year_cat_total",
        table_name="state_annual_road_category_stats",
    )
    op.drop_index(
        "ix_state_road_cat_state_year_cat",
        table_name="state_annual_road_category_stats",
    )
    op.drop_index(
        "ix_state_annual_road_category_stats_dataset_id",
        table_name="state_annual_road_category_stats",
    )
    op.drop_table("state_annual_road_category_stats")

    # 1. Drop state_annual_casualties
    op.drop_index(
        "ix_state_casualties_edition_year",
        table_name="state_annual_casualties",
    )
    op.drop_index(
        "ix_state_casualties_year_nat_total",
        table_name="state_annual_casualties",
    )
    op.drop_index(
        "ix_state_casualties_state_year",
        table_name="state_annual_casualties",
    )
    op.drop_index(
        "ix_state_annual_casualties_severity_dataset_id",
        table_name="state_annual_casualties",
    )
    op.drop_index(
        "ix_state_annual_casualties_injured_dataset_id",
        table_name="state_annual_casualties",
    )
    op.drop_index(
        "ix_state_annual_casualties_killed_dataset_id",
        table_name="state_annual_casualties",
    )
    op.drop_table("state_annual_casualties")
