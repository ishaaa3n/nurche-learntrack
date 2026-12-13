from mimetypes import guess_type

from fastapi import APIRouter
from fastapi.responses import FileResponse

from app.services.h5p_service import H5PService

router = APIRouter(prefix="/h5p-content", tags=["H5P activities"])


@router.get("/{storage_key}/{token}/{file_path:path}")
def get_h5p_content(storage_key: str, token: str, file_path: str) -> FileResponse:
    path = H5PService.resolve_content(storage_key, token, file_path)
    return FileResponse(
        path,
        media_type=guess_type(path.name)[0] or "application/octet-stream",
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300"},
    )
