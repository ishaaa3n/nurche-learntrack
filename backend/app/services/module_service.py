from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, InvalidInputError, NotFoundError
from app.models import AssignmentLessonProgress, ModuleAssignment, ModuleLesson, ModuleQuestion, ModuleResource, TrainingModule, User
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
        values = data.model_dump(exclude_unset=True, exclude={"lessons", "questions"})
        for field, value in values.items():
            if value is not None:
                setattr(module, field, value)

        if data.lessons is not None:
            existing_lessons = {lesson.id: lesson for lesson in module.lessons}
            retained_lesson_ids: set[UUID] = set()
            retained_lessons: list[ModuleLesson] = []
            for lesson_position, lesson_data in enumerate(data.lessons):
                lesson_id = lesson_data.id
                if lesson_id is not None and lesson_id not in existing_lessons:
                    raise InvalidInputError("A lesson does not belong to this module")
                if lesson_id is not None and lesson_id in retained_lesson_ids:
                    raise InvalidInputError("A lesson cannot be included more than once")
                lesson = existing_lessons.get(lesson_id) if lesson_id else None
                if lesson is None:
                    lesson = ModuleLesson(title=lesson_data.title.strip(), content=lesson_data.content.strip(), position=lesson_position)
                    module.lessons.append(lesson)
                lesson.title = lesson_data.title.strip()
                lesson.content = lesson_data.content.strip()
                lesson.position = lesson_position
                if lesson_id is not None:
                    retained_lesson_ids.add(lesson_id)
                retained_lessons.append(lesson)

                existing_url_resources = {resource.id: resource for resource in lesson.resources if resource.storage_key is None}
                retained_resources: set[UUID] = set()
                uploaded_resources = [resource for resource in lesson.resources if resource.storage_key is not None]
                for resource_position, resource_data in enumerate(lesson_data.resources):
                    resource_id = resource_data.id
                    if resource_id is not None and resource_id not in existing_url_resources:
                        raise InvalidInputError("A resource does not belong to this lesson")
                    if resource_id is not None and resource_id in retained_resources:
                        raise InvalidInputError("A resource cannot be included more than once")
                    resource = existing_url_resources.get(resource_id) if resource_id else None
                    if resource is None:
                        resource = ModuleResource(title=resource_data.title.strip(), resource_type=resource_data.resource_type, url=str(resource_data.url), transcript_url=str(resource_data.transcript_url) if resource_data.transcript_url else None, position=len(uploaded_resources) + resource_position)
                        lesson.resources.append(resource)
                    resource.title = resource_data.title.strip()
                    resource.resource_type = resource_data.resource_type
                    resource.url = str(resource_data.url)
                    resource.transcript_url = str(resource_data.transcript_url) if resource_data.transcript_url else None
                    resource.position = len(uploaded_resources) + resource_position
                    if resource.id:
                        retained_resources.add(resource.id)
                for resource_id, resource in existing_url_resources.items():
                    if resource_id not in retained_resources:
                        lesson.resources.remove(resource)

            removed_lessons = [lesson for lesson in module.lessons if lesson not in retained_lessons]
            removed_ids = [lesson.id for lesson in removed_lessons if lesson.id]
            if removed_ids and self.session.scalar(
                select(func.count()).select_from(AssignmentLessonProgress).where(AssignmentLessonProgress.lesson_id.in_(removed_ids))
            ):
                raise ConflictError("A lesson with recorded teacher progress cannot be removed")
            for lesson in removed_lessons:
                module.lessons.remove(lesson)

        if data.questions is not None:
            existing_questions = {question.id: question for question in module.questions}
            retained_question_ids: set[UUID] = set()
            retained_questions: list[ModuleQuestion] = []
            for question_position, question_data in enumerate(data.questions):
                question_id = question_data.id
                if question_id is not None and question_id not in existing_questions:
                    raise InvalidInputError("A quiz question does not belong to this module")
                if question_id is not None and question_id in retained_question_ids:
                    raise InvalidInputError("A quiz question cannot be included more than once")
                question = existing_questions.get(question_id) if question_id else None
                if question is None:
                    question = ModuleQuestion(prompt=question_data.prompt.strip(), options=question_data.options, correct_option=question_data.correct_option, explanation=question_data.explanation.strip(), position=question_position)
                    module.questions.append(question)
                question.prompt = question_data.prompt.strip()
                question.options = question_data.options
                question.correct_option = question_data.correct_option
                question.explanation = question_data.explanation.strip()
                question.position = question_position
                if question_id is not None:
                    retained_question_ids.add(question_id)
                retained_questions.append(question)
            for question in list(module.questions):
                if question not in retained_questions:
                    module.questions.remove(question)
        self.session.commit()
        return module

    def delete_module(self, module_id: UUID) -> None:
        module = self.get_module(module_id)
        if module.archived_at is None:
            raise ConflictError("Archive this module before permanently deleting it")
        has_assignments = self.session.scalar(
            select(func.count()).select_from(ModuleAssignment).where(ModuleAssignment.module_id == module_id)
        )
        if has_assignments:
            raise ConflictError("This module has assignments and cannot be permanently deleted")
        self.session.delete(module)
        self.session.commit()

    def archive_module(self, module_id: UUID) -> None:
        module = self.get_module(module_id)
        if module.archived_at is None:
            module.archived_at = datetime.now(timezone.utc)
            self.session.commit()

    def restore_module(self, module_id: UUID) -> None:
        module = self.get_module(module_id)
        if module.archived_at is not None:
            module.archived_at = None
            self.session.commit()
