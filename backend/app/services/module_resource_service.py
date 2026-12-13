import mimetypes
import os
from pathlib import Path, PurePosixPath
from tempfile import NamedTemporaryFile
from typing import BinaryIO, Literal
from uuid import UUID, uuid4

from app.core.config import settings
from app.core.errors import ForbiddenError, InvalidInputError, NotFoundError
from app.models import ModuleResource, User, UserRole
from app.repositories.module_resource_repository import ModuleResourceRepository
from sqlalchemy.orm import Session


MAX_UPLOAD_BYTES = 50 * 1024 * 1024
ALLOWED_EXTENSIONS = {
    "VIDEO": {".mp4": "video/mp4", ".webm": "video/webm"},
    "PDF": {".pdf": "application/pdf"},
    "PRESENTATION": {
        ".ppt": "application/vnd.ms-powerpoint",
        ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    },
}


class ModuleResourceService:
    def __init__(self, session: Session):
        self.session = session
        self.repository = ModuleResourceRepository(session)

    def upload(
        self,
        module_id: UUID,
        lesson_id: UUID,
        resource_type: Literal["VIDEO", "PDF", "PRESENTATION"],
        file: BinaryIO,
        filename: str,
        title: str | None,
        transcript_url: str | None,
    ) -> ModuleResource:
        lesson = self.repository.get_lesson(lesson_id)
        if lesson is None or lesson.module_id != module_id:
            raise NotFoundError("Lesson not found")
        if lesson.module.archived_at is not None:
            raise InvalidInputError("Resources cannot be added to an archived module")

        safe_filename = "".join(
            character for character in PurePosixPath(filename.replace("\\", "/")).name if character.isprintable()
        )[:255] or "training-resource"
        if title and len(title.strip()) > 200:
            raise InvalidInputError("Resource titles must be 200 characters or fewer")
        extension = Path(safe_filename).suffix.lower()
        content_type = ALLOWED_EXTENSIONS[resource_type].get(extension)
        if content_type is None:
            allowed = ", ".join(ALLOWED_EXTENSIONS[resource_type])
            raise InvalidInputError(f"Choose a {resource_type.lower()} file with one of these extensions: {allowed}")
        if transcript_url and not transcript_url.lower().startswith(("http://", "https://")):
            raise InvalidInputError("Transcript links must use http or https")

        upload_dir = settings.upload_dir.resolve()
        upload_dir.mkdir(parents=True, exist_ok=True)
        resource_id = uuid4()
        storage_key = f"{resource_id.hex}{extension}"
        target_path = upload_dir / storage_key
        temporary_path: Path | None = None
        total_size = 0
        header = b""
        try:
            with NamedTemporaryFile(dir=upload_dir, prefix="upload-", delete=False) as temporary:
                temporary_path = Path(temporary.name)
                while chunk := file.read(1024 * 1024):
                    if not header:
                        header = chunk[:16]
                    total_size += len(chunk)
                    if total_size > MAX_UPLOAD_BYTES:
                        raise InvalidInputError("Files must be 50 MB or smaller")
                    temporary.write(chunk)
            self._validate_file_signature(extension, header)
            os.replace(temporary_path, target_path)
            temporary_path = None
            next_position = self.session.query(ModuleResource.position).filter(
                ModuleResource.lesson_id == lesson_id
            ).count()
            resource = ModuleResource(
                id=resource_id,
                lesson_id=lesson_id,
                title=(title or "").strip() or safe_filename,
                resource_type=resource_type,
                url=None,
                transcript_url=transcript_url,
                storage_key=storage_key,
                original_filename=safe_filename[:255],
                content_type=content_type,
                file_size=total_size,
                position=next_position,
            )
            self.session.add(resource)
            self.session.commit()
            return resource
        except Exception:
            self.session.rollback()
            target_path.unlink(missing_ok=True)
            raise
        finally:
            if temporary_path is not None:
                temporary_path.unlink(missing_ok=True)

    @staticmethod
    def _validate_file_signature(extension: str, header: bytes) -> None:
        is_valid = (
            (extension == ".pdf" and header.startswith(b"%PDF-"))
            or (extension == ".pptx" and header.startswith(b"PK\x03\x04"))
            or (extension == ".ppt" and header.startswith(bytes.fromhex("D0CF11E0A1B11AE1")))
            or (extension == ".mp4" and len(header) >= 8 and header[4:8] == b"ftyp")
            or (extension == ".webm" and header.startswith(bytes.fromhex("1A45DFA3")))
        )
        if not is_valid:
            raise InvalidInputError("The file contents do not match the selected file type")

    def get_file(self, resource_id: UUID, user: User) -> tuple[Path, str, str]:
        resource = self.repository.get(resource_id)
        if resource is None or resource.storage_key is None:
            raise NotFoundError("Uploaded resource not found")
        if user.role != UserRole.ADMIN and not self.repository.teacher_can_access(
            user.id, resource.lesson.module_id
        ):
            raise ForbiddenError("You do not have an assignment for this training resource")

        upload_dir = settings.upload_dir.resolve()
        file_path = (upload_dir / resource.storage_key).resolve()
        if not file_path.is_relative_to(upload_dir) or not file_path.is_file():
            raise NotFoundError("Uploaded resource file not found")
        return file_path, resource.original_filename or file_path.name, resource.content_type or mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
