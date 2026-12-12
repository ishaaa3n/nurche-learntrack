from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.models import AssignmentStatus, ModuleAssignment
from app.repositories.progress_repository import ProgressRepository
from app.schemas.progress import (
    AdminDashboardRead,
    AdminProgressItemRead,
    AdminProgressRead,
    CompletionRecordRead,
    ModuleProgressRead,
    RecentActivityRead,
    TeacherAssignmentRead,
    TeacherModuleRead,
    TeacherProgressRead,
    UpcomingDeadlineRead,
)
from app.schemas.teacher import TeacherRead


def _is_overdue(assignment: ModuleAssignment, now: datetime) -> bool:
    due_date = assignment.due_date
    if due_date.tzinfo is None:
        due_date = due_date.replace(tzinfo=timezone.utc)
    return assignment.status != AssignmentStatus.COMPLETED and due_date < now


def teacher_assignment_read(assignment: ModuleAssignment, now: datetime) -> TeacherAssignmentRead:
    module = assignment.module
    return TeacherAssignmentRead(
        id=assignment.id,
        module=TeacherModuleRead(
            id=module.id,
            title=module.title,
            description=module.description,
            learning_objectives=module.learning_objectives,
            content=module.content,
            category=module.category,
            difficulty_level=module.difficulty_level,
            estimated_duration=module.estimated_duration,
        ),
        assigned_at=assignment.assigned_at,
        due_date=assignment.due_date,
        status=assignment.status,
        started_at=assignment.started_at,
        completed_at=assignment.completed_at,
        overdue=_is_overdue(assignment, now),
        completion_records=[
            CompletionRecordRead(
                id=item.id,
                completion_notes=item.completion_notes,
                submitted_at=item.submitted_at,
            )
            for item in assignment.completion_records
        ],
    )


def admin_progress_item(assignment: ModuleAssignment, now: datetime) -> AdminProgressItemRead:
    return AdminProgressItemRead(
        assignment_id=assignment.id,
        teacher_id=assignment.teacher_id,
        teacher_name=assignment.teacher.full_name,
        module_id=assignment.module_id,
        module_title=assignment.module.title,
        assigned_at=assignment.assigned_at,
        due_date=assignment.due_date,
        status=assignment.status,
        completed_at=assignment.completed_at,
        overdue=_is_overdue(assignment, now),
        completion_records=[
            CompletionRecordRead(
                id=item.id,
                completion_notes=item.completion_notes,
                submitted_at=item.submitted_at,
            )
            for item in assignment.completion_records
        ],
    )


class ProgressService:
    def __init__(self, session: Session):
        self.session = session
        self.repository = ProgressRepository(session)

    def teacher_assignments(self, teacher_id: UUID) -> list[TeacherAssignmentRead]:
        now = datetime.now(timezone.utc)
        assignments = self.repository.teacher_assignments(teacher_id)
        return [teacher_assignment_read(item, now) for item in assignments]

    def teacher_progress(self, teacher_id: UUID) -> TeacherProgressRead:
        now = datetime.now(timezone.utc)
        total, completed, overdue = self.repository.teacher_assignment_counts(teacher_id, now)
        deadlines = self.repository.upcoming_deadlines(teacher_id, now)
        return TeacherProgressRead(
            total_assigned=total,
            completed=completed,
            pending=total - completed,
            overdue=overdue,
            completion_percentage=round(completed / total * 100, 1) if total else 0.0,
            upcoming_deadlines=[
                UpcomingDeadlineRead(
                    assignment_id=item.id,
                    module_title=item.module.title,
                    due_date=item.due_date,
                )
                for item in deadlines
            ],
        )

    def admin_dashboard(self) -> AdminDashboardRead:
        now = datetime.now(timezone.utc)
        teachers, modules, assignments, completed, pending = self.repository.dashboard_counts(now)
        completion_percentage = round(completed / assignments * 100, 1) if assignments else 0.0
        records = [
            RecentActivityRead(
                teacher_id=record.teacher_id,
                teacher_name=record.assignment.teacher.full_name,
                module_title=record.assignment.module.title,
                activity="completed training",
                occurred_at=record.submitted_at,
            )
            for record in self.repository.recent_completions()
        ]
        records.extend(
            RecentActivityRead(
                teacher_id=assignment.teacher_id,
                teacher_name=assignment.teacher.full_name,
                module_title=assignment.module.title,
                activity="started training",
                occurred_at=assignment.started_at,
            )
            for assignment in self.repository.recent_starts()
            if assignment.started_at is not None
        )
        records.sort(key=lambda record: record.occurred_at, reverse=True)
        return AdminDashboardRead(
            total_teachers=teachers,
            total_modules=modules,
            total_assignments=assignments,
            completed_assignments=completed,
            pending_assignments=pending,
            overall_completion_percentage=completion_percentage,
            recent_activities=records[:10],
        )

    def admin_progress(
        self,
        offset: int,
        limit: int,
        teacher_id: UUID | None,
        module_id: UUID | None,
        status: AssignmentStatus | None,
        overdue: bool | None,
    ) -> AdminProgressRead:
        now = datetime.now(timezone.utc)
        assignments, total = self.repository.progress_items(now, offset, limit, teacher_id, module_id, status, overdue)
        statistics = self.repository.module_statistics(now, teacher_id, module_id, status, overdue)
        return AdminProgressRead(
            items=[admin_progress_item(item, now) for item in assignments],
            module_statistics=[
                ModuleProgressRead(
                    module_id=module_id,
                    module_title=title,
                    total_assignments=all_count,
                    completed_assignments=completed,
                    pending_assignments=pending,
                    completion_percentage=round(completed / all_count * 100, 1) if all_count else 0.0,
                )
                for module_id, title, all_count, completed, pending in statistics
            ],
            total=total,
            offset=offset,
            limit=limit,
        )

    def teacher_admin_progress(
        self, teacher_id: UUID, offset: int, limit: int
    ) -> tuple[TeacherRead, TeacherProgressRead, list[AdminProgressItemRead]]:
        teacher = self.repository.teacher_profile(teacher_id)
        if teacher is None:
            raise NotFoundError("Teacher not found")
        now = datetime.now(timezone.utc)
        progress = self.teacher_progress(teacher_id)
        assignments, _ = self.repository.progress_items(now, offset, limit, teacher_id, None, None, None)
        profile = teacher.teacher_profile
        teacher_read = TeacherRead(
            id=teacher.id,
            full_name=teacher.full_name,
            email=teacher.email,
            is_active=teacher.is_active,
            created_at=teacher.created_at,
            phone_number=profile.phone_number if profile else None,
            department=profile.department if profile else None,
            joining_date=profile.joining_date if profile else None,
        )
        return teacher_read, progress, [admin_progress_item(item, now) for item in assignments]
