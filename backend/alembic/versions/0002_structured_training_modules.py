"""Add lessons, resources, quiz questions, and assignment learning progress."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_structured_training_modules"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("training_modules", sa.Column("passing_score", sa.Integer(), nullable=False, server_default="70"))
    op.add_column("training_modules", sa.Column("practice_prompt", sa.Text(), nullable=True))
    op.add_column("training_modules", sa.Column("reflection_prompt", sa.Text(), nullable=True))

    op.create_table(
        "module_lessons",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("module_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["module_id"], ["training_modules.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_module_lessons_module_id", "module_lessons", ["module_id"])
    op.create_table(
        "module_resources",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("lesson_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("resource_type", sa.String(length=24), nullable=False),
        sa.Column("url", sa.String(length=2048), nullable=False),
        sa.Column("transcript_url", sa.String(length=2048), nullable=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["lesson_id"], ["module_lessons.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_module_resources_lesson_id", "module_resources", ["lesson_id"])
    op.create_table(
        "module_questions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("module_id", sa.Uuid(), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("correct_option", sa.Integer(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["module_id"], ["training_modules.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_module_questions_module_id", "module_questions", ["module_id"])
    op.create_table(
        "assignment_lesson_progress",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("assignment_id", sa.Uuid(), nullable=False),
        sa.Column("lesson_id", sa.Uuid(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["assignment_id"], ["module_assignments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["lesson_id"], ["module_lessons.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("assignment_id", "lesson_id", name="uq_assignment_lesson_progress"),
    )
    op.create_table(
        "quiz_attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("assignment_id", sa.Uuid(), nullable=False),
        sa.Column("answers", sa.JSON(), nullable=False),
        sa.Column("score_percentage", sa.Integer(), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["assignment_id"], ["module_assignments.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_quiz_attempts_assignment_id", "quiz_attempts", ["assignment_id"])


def downgrade() -> None:
    op.drop_index("ix_quiz_attempts_assignment_id", table_name="quiz_attempts")
    op.drop_table("quiz_attempts")
    op.drop_table("assignment_lesson_progress")
    op.drop_index("ix_module_questions_module_id", table_name="module_questions")
    op.drop_table("module_questions")
    op.drop_index("ix_module_resources_lesson_id", table_name="module_resources")
    op.drop_table("module_resources")
    op.drop_index("ix_module_lessons_module_id", table_name="module_lessons")
    op.drop_table("module_lessons")
    op.drop_column("training_modules", "reflection_prompt")
    op.drop_column("training_modules", "practice_prompt")
    op.drop_column("training_modules", "passing_score")
