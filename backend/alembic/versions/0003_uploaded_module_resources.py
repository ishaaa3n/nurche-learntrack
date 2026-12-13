"""Store uploaded training resources on persistent application storage."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_uploaded_module_resources"
down_revision: Union[str, None] = "0002_structured_training_modules"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("module_resources", "url", existing_type=sa.String(length=2048), nullable=True)
    op.add_column("module_resources", sa.Column("storage_key", sa.String(length=255), nullable=True))
    op.add_column("module_resources", sa.Column("original_filename", sa.String(length=255), nullable=True))
    op.add_column("module_resources", sa.Column("content_type", sa.String(length=120), nullable=True))
    op.add_column("module_resources", sa.Column("file_size", sa.Integer(), nullable=True))
    op.create_unique_constraint("uq_module_resources_storage_key", "module_resources", ["storage_key"])
    op.create_check_constraint(
        "ck_module_resource_source",
        "module_resources",
        "(url IS NOT NULL AND storage_key IS NULL) OR (url IS NULL AND storage_key IS NOT NULL)",
    )


def downgrade() -> None:
    op.drop_constraint("ck_module_resource_source", "module_resources", type_="check")
    op.drop_constraint("uq_module_resources_storage_key", "module_resources", type_="unique")
    op.drop_column("module_resources", "file_size")
    op.drop_column("module_resources", "content_type")
    op.drop_column("module_resources", "original_filename")
    op.drop_column("module_resources", "storage_key")
    op.alter_column("module_resources", "url", existing_type=sa.String(length=2048), nullable=False)
