from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db, require_role
from app.models import User, UserRole
from app.schemas.profile import ProfileUpdate
from app.schemas.teacher import TeacherCreate, TeacherListRead, TeacherRead, TeacherUpdate
from app.services.teacher_service import TeacherService

router = APIRouter(tags=["teachers"])


def teacher_read(teacher: User) -> TeacherRead:
    profile = teacher.teacher_profile
    return TeacherRead(
        id=teacher.id,
        full_name=teacher.full_name,
        email=teacher.email,
        is_active=teacher.is_active,
        created_at=teacher.created_at,
        phone_number=profile.phone_number if profile else None,
        department=profile.department if profile else None,
        joining_date=profile.joining_date if profile else None,
    )


@router.get("/teachers", response_model=TeacherListRead)
def list_teachers(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=160),
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> TeacherListRead:
    items, total = TeacherService(session).list_teachers(offset, limit, search)
    return TeacherListRead(items=[teacher_read(item) for item in items], total=total, offset=offset, limit=limit)


@router.post("/teachers", response_model=TeacherRead, status_code=status.HTTP_201_CREATED)
def create_teacher(
    data: TeacherCreate,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> TeacherRead:
    return teacher_read(TeacherService(session).create_teacher(data))


@router.get("/teachers/{teacher_id}", response_model=TeacherRead)
def get_teacher(
    teacher_id: UUID,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> TeacherRead:
    return teacher_read(TeacherService(session).get_teacher(teacher_id))


@router.patch("/teachers/{teacher_id}", response_model=TeacherRead)
def update_teacher(
    teacher_id: UUID,
    data: TeacherUpdate,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> TeacherRead:
    return teacher_read(TeacherService(session).update_teacher(teacher_id, data))


@router.get("/teacher/my-profile", response_model=TeacherRead)
def my_profile(user: User = Depends(require_role(UserRole.TEACHER)), session: Session = Depends(get_db)) -> TeacherRead:
    return teacher_read(TeacherService(session).get_teacher(user.id))


@router.patch("/teacher/my-profile", response_model=TeacherRead)
def update_my_profile(
    data: ProfileUpdate,
    user: User = Depends(require_role(UserRole.TEACHER)),
    session: Session = Depends(get_db),
) -> TeacherRead:
    values = data.model_dump(exclude_unset=True)
    teacher = TeacherService(session).update_own_profile(
        user.id,
        values.get("full_name"),
        values.get("phone_number"),
        values.get("department"),
        values.get("joining_date"),
        set(values),
    )
    return teacher_read(teacher)
