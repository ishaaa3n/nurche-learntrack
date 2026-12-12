from datetime import datetime
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field

from app.models import AssignmentStatus


class AssignmentCreate(BaseModel):
    teacher_ids: list[UUID] = Field(min_length=1)
    module_ids: list[UUID] = Field(min_length=1)
    due_date: AwareDatetime


class AssignmentUpdate(BaseModel):
    due_date: AwareDatetime | None = None
    cancelled: bool | None = None


class AssignmentRead(BaseModel):
    id: UUID
    teacher_id: UUID
    teacher_name: str
    module_id: UUID
    module_title: str
    assigned_by: UUID
    assigned_at: datetime
    due_date: datetime
    status: AssignmentStatus
    started_at: datetime | None
    completed_at: datetime | None
    cancelled_at: datetime | None


class AssignmentListRead(BaseModel):
    items: list[AssignmentRead]
    total: int
    offset: int
    limit: int
