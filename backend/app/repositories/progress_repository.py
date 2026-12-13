from datetime import datetime
from uuid import UUID

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models import (
    AssignmentStatus,
    CompletionRecord,
    ModuleAssignment,
    ModuleLesson,
    TrainingModule,
    User,
    UserRole,
)


class ProgressRepository:
    def __init__(self, session: Session):
        self.session = session

    def get_assignment_for_teacher(
        self, assignment_id: UUID, teacher_id: UUID, lock: bool = False
    ) -> ModuleAssignment | None:
        query = (
            select(ModuleAssignment)
            .options(
                selectinload(ModuleAssignment.completion_records),
                selectinload(ModuleAssignment.lesson_progress),
                selectinload(ModuleAssignment.quiz_attempts),
                selectinload(ModuleAssignment.h5p_attempts),
                selectinload(ModuleAssignment.module).selectinload(TrainingModule.lessons).selectinload(ModuleLesson.resources),
                selectinload(ModuleAssignment.module).selectinload(TrainingModule.questions),
            )
            .where(ModuleAssignment.id == assignment_id, ModuleAssignment.teacher_id == teacher_id)
        )
        if lock:
            query = query.with_for_update()
        return self.session.scalar(query)

    def teacher_assignments(self, teacher_id: UUID) -> list[ModuleAssignment]:
        query = (
            select(ModuleAssignment)
            .options(
                selectinload(ModuleAssignment.completion_records),
                selectinload(ModuleAssignment.lesson_progress),
                selectinload(ModuleAssignment.quiz_attempts),
                selectinload(ModuleAssignment.h5p_attempts),
                selectinload(ModuleAssignment.module).selectinload(TrainingModule.lessons).selectinload(ModuleLesson.resources),
                selectinload(ModuleAssignment.module).selectinload(TrainingModule.questions),
            )
            .where(ModuleAssignment.teacher_id == teacher_id, ModuleAssignment.cancelled_at.is_(None))
            .order_by(ModuleAssignment.due_date, ModuleAssignment.assigned_at.desc())
        )
        return list(self.session.scalars(query).unique())

    def teacher_assignment_counts(self, teacher_id: UUID, now: datetime) -> tuple[int, int, int]:
        row = self.session.execute(
            select(
                func.count(ModuleAssignment.id),
                func.sum(case((ModuleAssignment.status == AssignmentStatus.COMPLETED, 1), else_=0)),
                func.sum(
                    case(
                        (
                            (ModuleAssignment.status != AssignmentStatus.COMPLETED)
                            & (ModuleAssignment.due_date < now),
                            1,
                        ),
                        else_=0,
                    )
                ),
            ).where(
                ModuleAssignment.teacher_id == teacher_id,
                ModuleAssignment.cancelled_at.is_(None),
            )
        ).one()
        return int(row[0] or 0), int(row[1] or 0), int(row[2] or 0)

    def upcoming_deadlines(self, teacher_id: UUID, now: datetime, limit: int = 5) -> list[ModuleAssignment]:
        query = (
            select(ModuleAssignment)
            .options(joinedload(ModuleAssignment.module))
            .where(
                ModuleAssignment.teacher_id == teacher_id,
                ModuleAssignment.cancelled_at.is_(None),
                ModuleAssignment.status != AssignmentStatus.COMPLETED,
                ModuleAssignment.due_date >= now,
            )
            .order_by(ModuleAssignment.due_date)
            .limit(limit)
        )
        return list(self.session.scalars(query))

    def dashboard_counts(self, now: datetime) -> tuple[int, int, int, int, int]:
        teachers = self.session.scalar(select(func.count(User.id)).where(User.role == UserRole.TEACHER)) or 0
        modules = self.session.scalar(select(func.count(TrainingModule.id))) or 0
        row = self.session.execute(
            select(
                func.count(ModuleAssignment.id),
                func.sum(case((ModuleAssignment.status == AssignmentStatus.COMPLETED, 1), else_=0)),
                func.sum(case((ModuleAssignment.status != AssignmentStatus.COMPLETED, 1), else_=0)),
            ).where(ModuleAssignment.cancelled_at.is_(None))
        ).one()
        return teachers, modules, int(row[0] or 0), int(row[1] or 0), int(row[2] or 0)

    def recent_completions(self, limit: int = 10) -> list[CompletionRecord]:
        query = (
            select(CompletionRecord)
            .options(
                joinedload(CompletionRecord.assignment).joinedload(ModuleAssignment.module),
                joinedload(CompletionRecord.assignment).joinedload(ModuleAssignment.teacher),
            )
            .order_by(CompletionRecord.submitted_at.desc())
            .limit(limit)
        )
        return list(self.session.scalars(query).unique())

    def recent_starts(self, limit: int = 10) -> list[ModuleAssignment]:
        query = (
            select(ModuleAssignment)
            .options(joinedload(ModuleAssignment.teacher), joinedload(ModuleAssignment.module))
            .where(ModuleAssignment.started_at.is_not(None))
            .order_by(ModuleAssignment.started_at.desc())
            .limit(limit)
        )
        return list(self.session.scalars(query).unique())

    def progress_items(
        self,
        now: datetime,
        offset: int,
        limit: int,
        teacher_id: UUID | None,
        module_id: UUID | None,
        status: AssignmentStatus | None,
        overdue: bool | None,
    ) -> tuple[list[ModuleAssignment], int]:
        filters = [ModuleAssignment.cancelled_at.is_(None)]
        if teacher_id:
            filters.append(ModuleAssignment.teacher_id == teacher_id)
        if module_id:
            filters.append(ModuleAssignment.module_id == module_id)
        if status:
            filters.append(ModuleAssignment.status == status)
        overdue_clause = (ModuleAssignment.status != AssignmentStatus.COMPLETED) & (ModuleAssignment.due_date < now)
        if overdue is True:
            filters.append(overdue_clause)
        elif overdue is False:
            filters.append(~overdue_clause)

        query = (
            select(ModuleAssignment)
            .options(
                joinedload(ModuleAssignment.teacher),
                selectinload(ModuleAssignment.completion_records),
                selectinload(ModuleAssignment.lesson_progress),
                selectinload(ModuleAssignment.quiz_attempts),
                selectinload(ModuleAssignment.h5p_attempts),
                selectinload(ModuleAssignment.module).selectinload(TrainingModule.lessons).selectinload(ModuleLesson.resources),
                selectinload(ModuleAssignment.module).selectinload(TrainingModule.questions),
            )
            .where(*filters)
            .order_by(ModuleAssignment.due_date, ModuleAssignment.assigned_at.desc())
        )
        items = list(self.session.scalars(query.offset(offset).limit(limit)).unique())
        total = self.session.scalar(select(func.count()).select_from(ModuleAssignment).where(*filters)) or 0
        return items, total

    def module_statistics(
        self,
        now: datetime,
        teacher_id: UUID | None,
        module_id: UUID | None,
        status: AssignmentStatus | None,
        overdue: bool | None,
    ) -> list[tuple[UUID, str, int, int, int]]:
        filters = [ModuleAssignment.cancelled_at.is_(None)]
        if teacher_id:
            filters.append(ModuleAssignment.teacher_id == teacher_id)
        if module_id:
            filters.append(ModuleAssignment.module_id == module_id)
        if status:
            filters.append(ModuleAssignment.status == status)
        overdue_clause = (ModuleAssignment.status != AssignmentStatus.COMPLETED) & (ModuleAssignment.due_date < now)
        if overdue is True:
            filters.append(overdue_clause)
        elif overdue is False:
            filters.append(~overdue_clause)
        query = (
            select(
                TrainingModule.id,
                TrainingModule.title,
                func.count(ModuleAssignment.id),
                func.sum(case((ModuleAssignment.status == AssignmentStatus.COMPLETED, 1), else_=0)),
                func.sum(case((ModuleAssignment.status != AssignmentStatus.COMPLETED, 1), else_=0)),
            )
            .join(ModuleAssignment, ModuleAssignment.module_id == TrainingModule.id)
            .where(*filters)
            .group_by(TrainingModule.id, TrainingModule.title)
            .order_by(TrainingModule.title)
        )
        return [tuple(row) for row in self.session.execute(query)]

    def teacher_profile(self, teacher_id: UUID) -> User | None:
        return self.session.scalar(
            select(User)
            .options(joinedload(User.teacher_profile))
            .where(User.id == teacher_id, User.role == UserRole.TEACHER)
        )
