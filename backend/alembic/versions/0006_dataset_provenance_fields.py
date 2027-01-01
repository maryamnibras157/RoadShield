"""Add complete dataset provenance metadata fields to dataset_sources.

Revision ID: 0006_dataset_provenance_fields
Revises: 0005_create_ml_model_runs
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_dataset_provenance_fields"
down_revision: Union[str, None] = "0005_create_ml_model_runs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("dataset_sources", sa.Column("original_title", sa.String(length=255), nullable=True))
    op.add_column("dataset_sources", sa.Column("source_url", sa.Text(), nullable=True))
    op.add_column(
        "dataset_sources",
        sa.Column("data_granularity", sa.String(length=40), nullable=False, server_default="district"),
    )
    op.add_column("dataset_sources", sa.Column("available_fields", sa.Text(), nullable=True))
    op.add_column("dataset_sources", sa.Column("imported_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("dataset_sources", "imported_at")
    op.drop_column("dataset_sources", "available_fields")
    op.drop_column("dataset_sources", "data_granularity")
    op.drop_column("dataset_sources", "source_url")
    op.drop_column("dataset_sources", "original_title")
