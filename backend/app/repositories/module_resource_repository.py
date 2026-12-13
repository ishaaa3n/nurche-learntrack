from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import ModuleAssignment, ModuleLesson, ModuleResource


class ModuleResourceRepository:
    def __init__(self, session: Session):
        self.session = session

    def get_lesson(self, lesson_id: UUID) -> ModuleLesson | None:
        return self.session.scalar(
            select(ModuleLesson)
            .options(joinedload(ModuleLesson.module))
            .where(ModuleLesson.id == lesson_id)
        )

    def get(self, resource_id: UUID) -> ModuleResource | None:
        return self.session.scalar(
            select(ModuleResource)
            .options(joinedload(ModuleResource.lesson).joinedload(ModuleLesson.module))
            .where(ModuleResource.id == resource_id)
        )

    def teacher_can_access(self, teacher_id: UUID, module_id: UUID) -> bool:
        return self.session.scalar(
            select(ModuleAssignment.id).where(
                ModuleAssignment.teacher_id == teacher_id,
                ModuleAssignment.module_id == module_id,
                ModuleAssignment.cancelled_at.is_(None),
            ).limit(1)
        ) is not None
