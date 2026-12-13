from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db
from app.core.errors import NotFoundError
from app.models import User
from app.services.module_resource_service import ModuleResourceService

router = APIRouter(prefix="/resources", tags=["training resources"])


@router.get("/{resource_id}/file")
def download_resource(
    resource_id: UUID,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> FileResponse:
    path, filename, content_type = ModuleResourceService(session).get_file(resource_id, user)
    inline = content_type in {"application/pdf", "video/mp4", "video/webm"}
    disposition = "inline" if inline else "attachment"
    content_disposition = f"{disposition}; filename*=UTF-8''{quote(filename)}"
    return FileResponse(
        path,
        media_type=content_type,
        headers={"Content-Disposition": content_disposition, "X-Content-Type-Options": "nosniff"},
    )
