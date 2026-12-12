from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.models import AssignmentStatus, DifficultyLevel
from app.schemas.teacher import TeacherRead


class CompletionRecordRead(BaseModel):
    id: UUID
    completion_notes: str
    submitted_at: datetime


class TeacherModuleRead(BaseModel):
    id: UUID
    title: str
    description: str
    learning_objectives: list[str]
    content: str
    category: str
    difficulty_level: DifficultyLevel
    estimated_duration: int


class TeacherAssignmentRead(BaseModel):
    id: UUID
    module: TeacherModuleRead
    assigned_at: datetime
    due_date: datetime
    status: AssignmentStatus
    started_at: datetime | None
    completed_at: datetime | None
    overdue: bool
    completion_records: list[CompletionRecordRead]


class UpcomingDeadlineRead(BaseModel):
    assignment_id: UUID
    module_title: str
    due_date: datetime


class TeacherProgressRead(BaseModel):
    total_assigned: int
    completed: int
    pending: int
    overdue: int
    completion_percentage: float
    upcoming_deadlines: list[UpcomingDeadlineRead]


class RecentActivityRead(BaseModel):
    teacher_id: UUID
    teacher_name: str
    module_title: str
    activity: str
    occurred_at: datetime


class AdminDashboardRead(BaseModel):
    total_teachers: int
    total_modules: int
    total_assignments: int
    completed_assignments: int
    pending_assignments: int
    overall_completion_percentage: float
    recent_activities: list[RecentActivityRead]


class AdminProgressItemRead(BaseModel):
    assignment_id: UUID
    teacher_id: UUID
    teacher_name: str
    module_id: UUID
    module_title: str
    assigned_at: datetime
    due_date: datetime
    status: AssignmentStatus
    completed_at: datetime | None
    overdue: bool
    completion_records: list[CompletionRecordRead]


class ModuleProgressRead(BaseModel):
    module_id: UUID
    module_title: str
    total_assignments: int
    completed_assignments: int
    pending_assignments: int
    completion_percentage: float


class AdminProgressRead(BaseModel):
    items: list[AdminProgressItemRead]
    module_statistics: list[ModuleProgressRead]
    total: int
    offset: int
    limit: int


class TeacherAdminProgressRead(BaseModel):
    teacher: TeacherRead
    progress: TeacherProgressRead
    assignments: list[AdminProgressItemRead]
