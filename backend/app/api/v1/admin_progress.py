from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, require_role
from app.models import AssignmentStatus, User, UserRole
from app.schemas.progress import AdminDashboardRead, AdminProgressRead, TeacherAdminProgressRead
from app.services.progress_service import ProgressService

router = APIRouter(prefix="/admin", tags=["admin progress"])


@router.get("/dashboard", response_model=AdminDashboardRead)
def dashboard(
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> AdminDashboardRead:
    return ProgressService(session).admin_dashboard()


@router.get("/progress", response_model=AdminProgressRead)
def progress(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    teacher_id: UUID | None = None,
    module_id: UUID | None = None,
    assignment_status: AssignmentStatus | None = Query(default=None, alias="status"),
    overdue: bool | None = None,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> AdminProgressRead:
    return ProgressService(session).admin_progress(
        offset, limit, teacher_id, module_id, assignment_status, overdue
    )


@router.get("/teachers/{teacher_id}/progress", response_model=TeacherAdminProgressRead)
def teacher_progress(
    teacher_id: UUID,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> TeacherAdminProgressRead:
    teacher, progress_summary, assignments = ProgressService(session).teacher_admin_progress(
        teacher_id, offset, limit
    )
    return TeacherAdminProgressRead(teacher=teacher, progress=progress_summary, assignments=assignments)
