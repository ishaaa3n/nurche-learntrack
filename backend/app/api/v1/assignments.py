from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, require_role
from app.models import AssignmentStatus, ModuleAssignment, User, UserRole
from app.schemas.assignment import AssignmentCreate, AssignmentListRead, AssignmentRead, AssignmentUpdate
from app.services.assignment_service import AssignmentService

router = APIRouter(prefix="/assignments", tags=["assignments"])


def assignment_read(assignment: ModuleAssignment) -> AssignmentRead:
    return AssignmentRead(
        id=assignment.id,
        teacher_id=assignment.teacher_id,
        teacher_name=assignment.teacher.full_name,
        module_id=assignment.module_id,
        module_title=assignment.module.title,
        assigned_by=assignment.assigned_by,
        assigned_at=assignment.assigned_at,
        due_date=assignment.due_date,
        status=assignment.status,
        started_at=assignment.started_at,
        completed_at=assignment.completed_at,
        cancelled_at=assignment.cancelled_at,
    )


@router.post("", response_model=list[AssignmentRead], status_code=status.HTTP_201_CREATED)
def create_assignments(
    data: AssignmentCreate,
    admin: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> list[AssignmentRead]:
    created = AssignmentService(session).create_assignments(data, admin)
    return [assignment_read(item) for item in created]


@router.get("", response_model=AssignmentListRead)
def list_assignments(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    teacher_id: UUID | None = None,
    module_id: UUID | None = None,
    assignment_status: AssignmentStatus | None = Query(default=None, alias="status"),
    include_cancelled: bool = False,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> AssignmentListRead:
    items, total = AssignmentService(session).list_assignments(
        offset, limit, teacher_id, module_id, assignment_status, include_cancelled
    )
    return AssignmentListRead(
        items=[assignment_read(item) for item in items], total=total, offset=offset, limit=limit
    )


@router.get("/{assignment_id}", response_model=AssignmentRead)
def get_assignment(
    assignment_id: UUID,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> AssignmentRead:
    return assignment_read(AssignmentService(session).get_assignment(assignment_id))


@router.patch("/{assignment_id}", response_model=AssignmentRead)
def update_assignment(
    assignment_id: UUID,
    data: AssignmentUpdate,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> AssignmentRead:
    return assignment_read(AssignmentService(session).update_assignment(assignment_id, data))
