from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, require_role
from app.models import User, UserRole
from app.schemas.completion import CompletionCreate
from app.schemas.progress import TeacherAssignmentRead, TeacherProgressRead
from app.services.completion_service import CompletionService
from app.services.progress_service import ProgressService, teacher_assignment_read

router = APIRouter(prefix="/teacher", tags=["teacher training"])


@router.get("/my-assignments", response_model=list[TeacherAssignmentRead])
def my_assignments(
    user: User = Depends(require_role(UserRole.TEACHER)),
    session: Session = Depends(get_db),
) -> list[TeacherAssignmentRead]:
    return ProgressService(session).teacher_assignments(user.id)


@router.get("/my-assignments/{assignment_id}", response_model=TeacherAssignmentRead)
def my_assignment(
    assignment_id: UUID,
    user: User = Depends(require_role(UserRole.TEACHER)),
    session: Session = Depends(get_db),
) -> TeacherAssignmentRead:
    assignment = CompletionService(session).get_teacher_assignment(assignment_id, user.id)
    return teacher_assignment_read(assignment, datetime.now(timezone.utc))


@router.get("/my-progress", response_model=TeacherProgressRead)
def my_progress(
    user: User = Depends(require_role(UserRole.TEACHER)),
    session: Session = Depends(get_db),
) -> TeacherProgressRead:
    return ProgressService(session).teacher_progress(user.id)


@router.post("/assignments/{assignment_id}/start", response_model=TeacherAssignmentRead)
def start_assignment(
    assignment_id: UUID,
    user: User = Depends(require_role(UserRole.TEACHER)),
    session: Session = Depends(get_db),
) -> TeacherAssignmentRead:
    assignment = CompletionService(session).start_assignment(assignment_id, user.id)
    return teacher_assignment_read(assignment, datetime.now(timezone.utc))


@router.post("/assignments/{assignment_id}/complete", response_model=TeacherAssignmentRead)
def complete_assignment(
    assignment_id: UUID,
    data: CompletionCreate,
    user: User = Depends(require_role(UserRole.TEACHER)),
    session: Session = Depends(get_db),
) -> TeacherAssignmentRead:
    assignment = CompletionService(session).complete_assignment(
        assignment_id, user.id, data.completion_notes
    )
    return teacher_assignment_read(assignment, datetime.now(timezone.utc))
