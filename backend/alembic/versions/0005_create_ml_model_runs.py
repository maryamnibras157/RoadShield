"""Create ml_model_runs table for authentic model evaluation tracking.

Revision ID: 0005_create_ml_model_runs
Revises: 0004_add_analysis_dimensions
Create Date: 2026-12-31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0005_create_ml_model_runs"
down_revision: Union[str, None] = "0004_add_analysis_dimensions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ml_model_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "dataset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("dataset_sources.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("model_name", sa.String(length=160), nullable=False),
        sa.Column("task_type", sa.String(length=80), nullable=False),
        sa.Column("training_methodology", sa.Text(), nullable=False),
        sa.Column("testing_methodology", sa.Text(), nullable=False),
        sa.Column("preprocessing_summary", sa.Text(), nullable=False),
        sa.Column("training_rows", sa.Integer(), nullable=False),
        sa.Column("testing_rows", sa.Integer(), nullable=False),
        sa.Column("accuracy", sa.Float(), nullable=False),
        sa.Column("precision_weighted", sa.Float(), nullable=False),
        sa.Column("recall_weighted", sa.Float(), nullable=False),
        sa.Column("f1_weighted", sa.Float(), nullable=False),
        sa.Column("confusion_labels_json", sa.Text(), nullable=False),
        sa.Column("confusion_matrix_json", sa.Text(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("trained_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ml_model_runs_dataset_id", "ml_model_runs", ["dataset_id"])
    op.create_index("ix_ml_model_runs_task_type", "ml_model_runs", ["task_type"])
    op.create_index("ix_ml_model_runs_trained_at", "ml_model_runs", ["trained_at"])


def downgrade() -> None:
    op.drop_index("ix_ml_model_runs_trained_at", table_name="ml_model_runs")
    op.drop_index("ix_ml_model_runs_task_type", table_name="ml_model_runs")
    op.drop_index("ix_ml_model_runs_dataset_id", table_name="ml_model_runs")
    op.drop_table("ml_model_runs")
