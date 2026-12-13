"""Persist H5P activity attempts."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004_h5p_activities"
down_revision: Union[str, None] = "0003_uploaded_module_resources"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "h5p_activity_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("assignment_id", sa.Uuid(), nullable=False),
        sa.Column("resource_id", sa.Uuid(), nullable=False),
        sa.Column("statement_id", sa.String(length=80), nullable=False),
        sa.Column("completed", sa.Boolean(), nullable=False),
        sa.Column("score_percentage", sa.Float(), nullable=True),
        sa.Column("passed", sa.Boolean(), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["assignment_id"], ["module_assignments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resource_id"], ["module_resources.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("assignment_id", "resource_id", "statement_id", name="uq_h5p_attempt_statement"),
    )
    op.create_index(op.f("ix_h5p_activity_attempts_assignment_id"), "h5p_activity_attempts", ["assignment_id"], unique=False)
    op.create_index(op.f("ix_h5p_activity_attempts_resource_id"), "h5p_activity_attempts", ["resource_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_h5p_activity_attempts_resource_id"), table_name="h5p_activity_attempts")
    op.drop_index(op.f("ix_h5p_activity_attempts_assignment_id"), table_name="h5p_activity_attempts")
    op.drop_table("h5p_activity_attempts")
