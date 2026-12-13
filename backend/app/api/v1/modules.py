from uuid import UUID

from typing import Literal

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from pydantic import HttpUrl
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, require_role
from app.core.errors import InvalidInputError
from app.models import User, UserRole
from app.schemas.module import ModuleCreate, ModuleListRead, ModuleRead, ModuleResourceRead, ModuleUpdate
from app.services.module_service import ModuleService
from app.services.module_resource_service import ModuleResourceService

router = APIRouter(prefix="/modules", tags=["training modules"])


@router.post("/{module_id}/lessons/{lesson_id}/resources", response_model=ModuleResourceRead, status_code=201)
def upload_module_resource(
    module_id: UUID,
    lesson_id: UUID,
    file: UploadFile = File(...),
    resource_type: Literal["VIDEO", "PDF", "PRESENTATION"] = Form(...),
    title: str | None = Form(default=None),
    transcript_url: HttpUrl | None = Form(default=None),
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> ModuleResourceRead:
    if file.filename is None:
        raise InvalidInputError("Uploaded file must have a filename")
    return ModuleResourceService(session).upload(
        module_id,
        lesson_id,
        resource_type,
        file.file,
        file.filename,
        title,
        str(transcript_url) if transcript_url else None,
    )


@router.post("/{module_id}/lessons/{lesson_id}/h5p-activities", response_model=ModuleResourceRead, status_code=201)
def upload_h5p_activity(
    module_id: UUID,
    lesson_id: UUID,
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> ModuleResourceRead:
    if file.filename is None:
        raise InvalidInputError("Uploaded H5P package must have a filename")
    from app.services.h5p_service import H5PService

    return H5PService(session).upload(module_id, lesson_id, file.file, file.filename, title)


@router.get("", response_model=ModuleListRead)
def list_modules(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=120),
    include_archived: bool = False,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> ModuleListRead:
    items, total = ModuleService(session).list_modules(offset, limit, search, category, include_archived)
    return ModuleListRead(items=items, total=total, offset=offset, limit=limit)


@router.post("", response_model=ModuleRead, status_code=status.HTTP_201_CREATED)
def create_module(
    data: ModuleCreate,
    admin: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> ModuleRead:
    return ModuleService(session).create_module(data, admin)


@router.get("/{module_id}", response_model=ModuleRead)
def get_module(
    module_id: UUID,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> ModuleRead:
    return ModuleService(session).get_module(module_id)


@router.patch("/{module_id}", response_model=ModuleRead)
def update_module(
    module_id: UUID,
    data: ModuleUpdate,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> ModuleRead:
    return ModuleService(session).update_module(module_id, data)


@router.post("/{module_id}/archive", status_code=status.HTTP_204_NO_CONTENT)
def archive_module(
    module_id: UUID,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> Response:
    ModuleService(session).archive_module(module_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{module_id}/restore", status_code=status.HTTP_204_NO_CONTENT)
def restore_module(
    module_id: UUID,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> Response:
    ModuleService(session).restore_module(module_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_module(
    module_id: UUID,
    _: User = Depends(require_role(UserRole.ADMIN)),
    session: Session = Depends(get_db),
) -> Response:
    ModuleService(session).delete_module(module_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
