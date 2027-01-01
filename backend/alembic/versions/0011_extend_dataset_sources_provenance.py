"""Extend dataset_sources with structured provenance columns, indexes, and SHA-256 check.

Revision ID: 0011_dataset_sources_provenance
Revises: 0010_state_boundaries
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0011_dataset_sources_provenance"
down_revision: Union[str, None] = "0010_state_boundaries"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "dataset_sources",
        sa.Column("source_resource_id", sa.String(length=128), nullable=True),
    )
    op.add_column(
        "dataset_sources",
        sa.Column("source_filename", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "dataset_sources",
        sa.Column("sha256_checksum", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "dataset_sources",
        sa.Column("source_updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_check_constraint(
        "ck_dataset_sources_sha256_hex",
        "dataset_sources",
        "sha256_checksum IS NULL OR sha256_checksum ~ '^[0-9a-f]{64}$'",
    )
    op.create_index(
        "uq_dataset_sources_source_resource_id",
        "dataset_sources",
        ["source_resource_id"],
        unique=True,
        postgresql_where=sa.text("source_resource_id IS NOT NULL"),
    )
    op.create_index(
        "ix_dataset_sources_sha256_checksum",
        "dataset_sources",
        ["sha256_checksum"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_dataset_sources_sha256_checksum", table_name="dataset_sources")
    op.drop_index("uq_dataset_sources_source_resource_id", table_name="dataset_sources")
    op.drop_constraint(
        "ck_dataset_sources_sha256_hex",
        "dataset_sources",
        type_="check",
    )
    op.drop_column("dataset_sources", "source_updated_at")
    op.drop_column("dataset_sources", "sha256_checksum")
    op.drop_column("dataset_sources", "source_filename")
    op.drop_column("dataset_sources", "source_resource_id")
