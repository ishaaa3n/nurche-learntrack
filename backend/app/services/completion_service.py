from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.models import AssignmentStatus, CompletionRecord, ModuleAssignment
from app.repositories.progress_repository import ProgressRepository


class CompletionService:
    def __init__(self, session: Session):
        self.session = session
        self.progress = ProgressRepository(session)

    def get_teacher_assignment(self, assignment_id: UUID, teacher_id: UUID) -> ModuleAssignment:
        assignment = self.progress.get_assignment_for_teacher(assignment_id, teacher_id)
        if assignment is None or assignment.cancelled_at is not None:
            raise NotFoundError("Assignment not found")
        return assignment

    def start_assignment(self, assignment_id: UUID, teacher_id: UUID) -> ModuleAssignment:
        assignment = self.progress.get_assignment_for_teacher(assignment_id, teacher_id, lock=True)
        if assignment is None:
            raise NotFoundError("Assignment not found")
        if assignment.cancelled_at is not None:
            raise ConflictError("This assignment has been cancelled")
        if assignment.status == AssignmentStatus.COMPLETED:
            raise ConflictError("This assignment is already completed")
        if assignment.status == AssignmentStatus.ASSIGNED:
            assignment.status = AssignmentStatus.IN_PROGRESS
            assignment.started_at = datetime.now(timezone.utc)
            self.session.commit()
        return self.get_teacher_assignment(assignment_id, teacher_id)

    def complete_assignment(self, assignment_id: UUID, teacher_id: UUID, completion_notes: str) -> ModuleAssignment:
        notes = completion_notes.strip()
        if not notes:
            raise ConflictError("Completion notes are required")
        assignment = self.progress.get_assignment_for_teacher(assignment_id, teacher_id, lock=True)
        if assignment is None:
            raise NotFoundError("Assignment not found")
        if assignment.cancelled_at is not None:
            raise ConflictError("This assignment has been cancelled")
        if assignment.status == AssignmentStatus.COMPLETED:
            raise ConflictError("This assignment is already completed")
        completed_lessons = {item.lesson_id for item in assignment.lesson_progress}
        missing_lessons = [lesson for lesson in assignment.module.lessons if lesson.id not in completed_lessons]
        if missing_lessons:
            raise ConflictError("Complete every lesson before submitting the training notes")
        required_h5p = {
            resource.id
            for lesson in assignment.module.lessons
            for resource in lesson.resources
            if resource.resource_type == "H5P"
        }
        completed_h5p = {attempt.resource_id for attempt in assignment.h5p_attempts if attempt.completed}
        if required_h5p - completed_h5p:
            raise ConflictError("Complete every interactive H5P activity before submitting the training notes")
        if assignment.module.questions and (
            not assignment.quiz_attempts or not assignment.quiz_attempts[-1].passed
        ):
            raise ConflictError("Pass the knowledge check before completing this training")
        assignment.status = AssignmentStatus.COMPLETED
        assignment.completed_at = datetime.now(timezone.utc)
        self.session.add(
            CompletionRecord(
                assignment_id=assignment.id,
                teacher_id=teacher_id,
                completion_notes=notes,
            )
        )
        try:
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise ConflictError("This assignment has already been completed") from exc
        self.session.expire(assignment, ["completion_records"])
        return self.get_teacher_assignment(assignment_id, teacher_id)
