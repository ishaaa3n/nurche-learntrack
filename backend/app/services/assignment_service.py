from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.models import AssignmentStatus, ModuleAssignment, TrainingModule, User, UserRole
from app.repositories.assignment_repository import AssignmentRepository
from app.schemas.assignment import AssignmentCreate, AssignmentUpdate


class AssignmentService:
    def __init__(self, session: Session):
        self.session = session
        self.assignments = AssignmentRepository(session)

    def list_assignments(
        self,
        offset: int,
        limit: int,
        teacher_id: UUID | None,
        module_id: UUID | None,
        status: AssignmentStatus | None,
        include_cancelled: bool,
    ) -> tuple[list[ModuleAssignment], int]:
        args = (teacher_id, module_id, status, include_cancelled)
        return (
            self.assignments.list(offset, limit, *args),
            self.assignments.count(*args),
        )

    def get_assignment(self, assignment_id: UUID) -> ModuleAssignment:
        assignment = self.assignments.get(assignment_id)
        if assignment is None:
            raise NotFoundError("Assignment not found")
        return assignment

    def create_assignments(self, data: AssignmentCreate, admin: User) -> list[ModuleAssignment]:
        if data.due_date <= datetime.now(timezone.utc):
            raise ConflictError("The assignment deadline must be in the future")
        teacher_ids = list(dict.fromkeys(data.teacher_ids))
        module_ids = list(dict.fromkeys(data.module_ids))
        if len(teacher_ids) != len(data.teacher_ids) or len(module_ids) != len(data.module_ids):
            raise ConflictError("Teacher and module IDs must not contain duplicates")

        teachers = list(
            self.session.scalars(
                select(User).where(User.id.in_(teacher_ids), User.role == UserRole.TEACHER, User.is_active.is_(True))
            )
        )
        if len(teachers) != len(teacher_ids):
            raise NotFoundError("One or more active teachers were not found")
        modules = list(
            self.session.scalars(
                select(TrainingModule).where(
                    TrainingModule.id.in_(module_ids), TrainingModule.archived_at.is_(None)
                )
            )
        )
        if len(modules) != len(module_ids):
            raise NotFoundError("One or more available training modules were not found")

        pairs = [(teacher_id, module_id) for teacher_id in teacher_ids for module_id in module_ids]
        current_assignments = self.session.scalars(
            select(ModuleAssignment).where(
                ModuleAssignment.teacher_id.in_(teacher_ids),
                ModuleAssignment.module_id.in_(module_ids),
                ModuleAssignment.status.in_([AssignmentStatus.ASSIGNED, AssignmentStatus.IN_PROGRESS]),
                ModuleAssignment.cancelled_at.is_(None),
            )
        )
        active_pairs = {(item.teacher_id, item.module_id) for item in current_assignments}
        if active_pairs.intersection(pairs):
            raise ConflictError("One or more teachers already have an active assignment for a selected module")

        created = [
            ModuleAssignment(
                teacher_id=teacher_id,
                module_id=module_id,
                assigned_by=admin.id,
                due_date=data.due_date,
                status=AssignmentStatus.ASSIGNED,
            )
            for teacher_id, module_id in pairs
        ]
        self.session.add_all(created)
        try:
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise ConflictError("One or more selected assignments are already active") from exc
        return [self.get_assignment(item.id) for item in created]

    def update_assignment(self, assignment_id: UUID, data: AssignmentUpdate) -> ModuleAssignment:
        assignment = self.get_assignment(assignment_id)
        if assignment.cancelled_at is not None:
            raise ConflictError("The assignment is already cancelled")
        values = data.model_dump(exclude_unset=True)
        if "due_date" in values and values["due_date"] is not None:
            if values["due_date"] <= datetime.now(timezone.utc):
                raise ConflictError("The assignment deadline must be in the future")
            if assignment.status == AssignmentStatus.COMPLETED:
                raise ConflictError("A completed assignment cannot be changed")
            assignment.due_date = values["due_date"]
        if values.get("cancelled"):
            if assignment.status == AssignmentStatus.COMPLETED:
                raise ConflictError("A completed assignment cannot be cancelled")
            assignment.cancelled_at = datetime.now(timezone.utc)
        self.session.commit()
        return self.get_assignment(assignment_id)
