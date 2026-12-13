from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.models import AssignmentLessonProgress, AssignmentStatus, ModuleAssignment, QuizAttempt
from app.repositories.progress_repository import ProgressRepository
from app.schemas.progress import QuizAnswer, QuizAttemptRead, QuizQuestionFeedbackRead


class LearningService:
    def __init__(self, session: Session):
        self.session = session
        self.progress = ProgressRepository(session)

    def mark_lesson_complete(self, assignment_id: UUID, lesson_id: UUID, teacher_id: UUID) -> ModuleAssignment:
        assignment = self._active_assignment(assignment_id, teacher_id)
        if assignment.status == AssignmentStatus.ASSIGNED:
            assignment.status = AssignmentStatus.IN_PROGRESS
            assignment.started_at = datetime.now(timezone.utc)
        lesson = next((item for item in assignment.module.lessons if item.id == lesson_id), None)
        if lesson is None:
            raise NotFoundError("Lesson not found in this training module")
        required_activities = {
            resource.id
            for resource in lesson.resources
            if resource.resource_type == "H5P"
        }
        completed_activities = {
            attempt.resource_id for attempt in assignment.h5p_attempts if attempt.completed
        }
        if required_activities - completed_activities:
            raise ConflictError("Complete the interactive H5P activity before marking this lesson complete")
        existing = next((item for item in assignment.lesson_progress if item.lesson_id == lesson_id), None)
        if existing is None:
            assignment.lesson_progress.append(AssignmentLessonProgress(lesson_id=lesson_id))
        self.session.commit()
        return self._active_assignment(assignment_id, teacher_id)

    def submit_quiz(self, assignment_id: UUID, teacher_id: UUID, answers: list[QuizAnswer]) -> QuizAttemptRead:
        assignment = self._active_assignment(assignment_id, teacher_id)
        if assignment.status == AssignmentStatus.ASSIGNED:
            assignment.status = AssignmentStatus.IN_PROGRESS
            assignment.started_at = datetime.now(timezone.utc)
        questions = assignment.module.questions
        if not questions:
            raise ConflictError("This module does not have a knowledge check")
        completed_lessons = {item.lesson_id for item in assignment.lesson_progress}
        if any(lesson.id not in completed_lessons for lesson in assignment.module.lessons):
            raise ConflictError("Complete every lesson before taking the knowledge check")
        question_by_id = {question.id: question for question in questions}
        selected = {answer.question_id: answer.selected_option for answer in answers}
        if len(selected) != len(answers) or set(selected) != set(question_by_id):
            raise ConflictError("Answer every question in this knowledge check")

        feedback = []
        correct_count = 0
        stored_answers = []
        for question in questions:
            choice = selected[question.id]
            if choice < 0 or choice >= len(question.options):
                raise ConflictError("Choose a valid option for every question")
            correct = choice == question.correct_option
            correct_count += int(correct)
            stored_answers.append({"question_id": str(question.id), "selected_option": choice})
            feedback.append(
                QuizQuestionFeedbackRead(
                    question_id=question.id,
                    selected_option=choice,
                    correct=correct,
                    explanation=question.explanation,
                )
            )
        score = round(correct_count / len(questions) * 100)
        attempt = QuizAttempt(
            assignment_id=assignment.id,
            answers=stored_answers,
            score_percentage=score,
            passed=score >= assignment.module.passing_score,
        )
        self.session.add(attempt)
        self.session.commit()
        self.session.refresh(attempt)
        return QuizAttemptRead(
            id=attempt.id,
            score_percentage=attempt.score_percentage,
            passed=attempt.passed,
            submitted_at=attempt.submitted_at,
            feedback=feedback,
        )

    def _active_assignment(self, assignment_id: UUID, teacher_id: UUID) -> ModuleAssignment:
        assignment = self.progress.get_assignment_for_teacher(assignment_id, teacher_id)
        if assignment is None or assignment.cancelled_at is not None:
            raise NotFoundError("Assignment not found")
        if assignment.status == AssignmentStatus.COMPLETED:
            raise ConflictError("This training module is already completed")
        return assignment
