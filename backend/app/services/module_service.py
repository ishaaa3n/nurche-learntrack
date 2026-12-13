from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.models import ModuleAssignment, ModuleLesson, ModuleQuestion, ModuleResource, TrainingModule, User
from app.repositories.module_repository import ModuleRepository
from app.schemas.module import ModuleCreate, ModuleUpdate


class ModuleService:
    def __init__(self, session: Session):
        self.session = session
        self.modules = ModuleRepository(session)

    def list_modules(
        self, offset: int, limit: int, search: str | None, category: str | None, include_archived: bool
    ) -> tuple[list[TrainingModule], int]:
        return (
            self.modules.list(offset, limit, search, category, include_archived),
            self.modules.count(search, category, include_archived),
        )

    def get_module(self, module_id: UUID) -> TrainingModule:
        module = self.modules.get(module_id)
        if module is None:
            raise NotFoundError("Training module not found")
        return module

    def create_module(self, data: ModuleCreate, admin: User) -> TrainingModule:
        values = data.model_dump(exclude={"lessons", "questions"})
        lesson_values = data.lessons
        question_values = data.questions
        module = TrainingModule(**values, creator=admin)
        for lesson_position, lesson_data in enumerate(lesson_values):
            lesson = ModuleLesson(
                title=lesson_data.title.strip(),
                content=lesson_data.content.strip(),
                position=lesson_position,
                resources=[
                    ModuleResource(
                        title=resource.title.strip(),
                        resource_type=resource.resource_type,
                        url=str(resource.url),
                        transcript_url=str(resource.transcript_url) if resource.transcript_url else None,
                        position=resource_position,
                    )
                    for resource_position, resource in enumerate(lesson_data.resources)
                ],
            )
            module.lessons.append(lesson)
        module.questions.extend(
            ModuleQuestion(**question.model_dump(), position=position)
            for position, question in enumerate(question_values)
        )
        self.session.add(module)
        self.session.commit()
        return module

    def update_module(self, module_id: UUID, data: ModuleUpdate) -> TrainingModule:
        module = self.get_module(module_id)
        if module.archived_at is not None:
            raise NotFoundError("Training module is archived")
        for field, value in data.model_dump(exclude_unset=True).items():
            if value is not None:
                setattr(module, field, value)
        self.session.commit()
        return module

    def delete_module(self, module_id: UUID) -> None:
        module = self.get_module(module_id)
        has_assignments = self.session.scalar(
            select(func.count()).select_from(ModuleAssignment).where(ModuleAssignment.module_id == module_id)
        )
        if has_assignments:
            module.archived_at = datetime.now(timezone.utc)
        else:
            self.session.delete(module)
        self.session.commit()
