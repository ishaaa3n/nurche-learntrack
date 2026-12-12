from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import AssignmentStatus, ModuleAssignment


class AssignmentRepository:
    def __init__(self, session: Session):
        self.session = session

    def get(self, assignment_id: UUID) -> ModuleAssignment | None:
        return self.session.scalar(
            select(ModuleAssignment)
            .options(joinedload(ModuleAssignment.teacher), joinedload(ModuleAssignment.module))
            .where(ModuleAssignment.id == assignment_id)
        )

    def list(
        self,
        offset: int,
        limit: int,
        teacher_id: UUID | None,
        module_id: UUID | None,
        status: AssignmentStatus | None,
        include_cancelled: bool,
    ) -> list[ModuleAssignment]:
        query = (
            select(ModuleAssignment)
            .options(joinedload(ModuleAssignment.teacher), joinedload(ModuleAssignment.module))
            .order_by(ModuleAssignment.assigned_at.desc(), ModuleAssignment.id)
        )
        if teacher_id:
            query = query.where(ModuleAssignment.teacher_id == teacher_id)
        if module_id:
            query = query.where(ModuleAssignment.module_id == module_id)
        if status:
            query = query.where(ModuleAssignment.status == status)
        if not include_cancelled:
            query = query.where(ModuleAssignment.cancelled_at.is_(None))
        return list(self.session.scalars(query.offset(offset).limit(limit)).unique())

    def count(
        self,
        teacher_id: UUID | None,
        module_id: UUID | None,
        status: AssignmentStatus | None,
        include_cancelled: bool,
    ) -> int:
        query = select(func.count()).select_from(ModuleAssignment)
        if teacher_id:
            query = query.where(ModuleAssignment.teacher_id == teacher_id)
        if module_id:
            query = query.where(ModuleAssignment.module_id == module_id)
        if status:
            query = query.where(ModuleAssignment.status == status)
        if not include_cancelled:
            query = query.where(ModuleAssignment.cancelled_at.is_(None))
        return self.session.scalar(query) or 0
