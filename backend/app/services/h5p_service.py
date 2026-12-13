import hashlib
import hmac
import json
from io import BytesIO
import shutil
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path, PurePosixPath
from typing import BinaryIO
from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import ConflictError, ForbiddenError, InvalidInputError, NotFoundError
from app.models import AssignmentStatus, H5PActivityAttempt, ModuleResource, User
from app.repositories.module_resource_repository import ModuleResourceRepository
from app.repositories.progress_repository import ProgressRepository
from app.schemas.progress import H5PActivityResultCreate

MAX_PACKAGE_BYTES = 50 * 1024 * 1024
MAX_EXPANDED_BYTES = 200 * 1024 * 1024
MAX_PACKAGE_FILES = 5000


class H5PService:
    def __init__(self, session: Session):
        self.session = session
        self.resources = ModuleResourceRepository(session)
        self.progress = ProgressRepository(session)

    def upload(self, module_id: UUID, lesson_id: UUID, file: BinaryIO, filename: str, title: str | None) -> ModuleResource:
        lesson = self.resources.get_lesson(lesson_id)
        if lesson is None or lesson.module_id != module_id:
            raise NotFoundError("Lesson not found")
        if lesson.module.archived_at is not None:
            raise InvalidInputError("Activities cannot be added to an archived module")
        if Path(filename).suffix.lower() != ".h5p":
            raise InvalidInputError("Choose an H5P package with the .h5p extension")
        safe_name = Path(filename.replace("\\", "/")).name[:255] or "training-activity.h5p"
        if title and len(title.strip()) > 200:
            raise InvalidInputError("Activity titles must be 200 characters or fewer")

        activity_id = uuid4()
        storage_key = activity_id.hex
        root = (settings.upload_dir / "h5p").resolve()
        target = root / storage_key
        root.mkdir(parents=True, exist_ok=True)
        total_size = 0
        extracted_size = 0
        count = 0
        found: set[str] = set()
        package = bytearray()
        while chunk := file.read(1024 * 1024):
            total_size += len(chunk)
            if total_size > MAX_PACKAGE_BYTES:
                raise InvalidInputError("H5P packages must be 50 MB or smaller")
            package.extend(chunk)
        try:
            if not package or not zipfile.is_zipfile(BytesIO(package)):
                raise InvalidInputError("The uploaded file is not a valid H5P package")
            with zipfile.ZipFile(BytesIO(package)) as archive:
                for item in archive.infolist():
                    count += 1
                    if count > MAX_PACKAGE_FILES:
                        raise InvalidInputError("H5P packages may contain at most 5,000 files")
                    member = item.filename.replace("\\", "/")
                    path = PurePosixPath(member)
                    if path.is_absolute() or ".." in path.parts or not path.parts:
                        raise InvalidInputError("The H5P package contains an unsafe file path")
                    if item.is_dir():
                        continue
                    if item.external_attr >> 16 & 0o170000 == 0o120000:
                        raise InvalidInputError("The H5P package cannot contain symbolic links")
                    extracted_size += item.file_size
                    if extracted_size > MAX_EXPANDED_BYTES:
                        raise InvalidInputError("Expanded H5P content must be 200 MB or smaller")
                    found.add(path.as_posix())
                if "h5p.json" not in found or "content/content.json" not in found:
                    raise InvalidInputError("H5P packages must include h5p.json and content/content.json")
                if not any(name.startswith("libraries/") for name in found):
                    raise InvalidInputError("Include the required H5P libraries in the package")
                target.mkdir(parents=True, exist_ok=False)
                for item in archive.infolist():
                    member = item.filename.replace("\\", "/")
                    path = (target / Path(*PurePosixPath(member).parts)).resolve()
                    if not path.is_relative_to(target.resolve()):
                        raise InvalidInputError("The H5P package contains an unsafe file path")
                    if item.is_dir():
                        path.mkdir(parents=True, exist_ok=True)
                    else:
                        path.parent.mkdir(parents=True, exist_ok=True)
                        with archive.open(item) as source, path.open("wb") as destination:
                            shutil.copyfileobj(source, destination)

            try:
                manifest = json.loads((target / "h5p.json").read_text(encoding="utf-8"))
                json.loads((target / "content" / "content.json").read_text(encoding="utf-8"))
            except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
                raise InvalidInputError("The H5P package contains invalid metadata or activity content") from error
            if not isinstance(manifest, dict) or not manifest.get("mainLibrary"):
                raise InvalidInputError("The H5P package is missing its main content library")

            resource = ModuleResource(
                id=activity_id,
                lesson_id=lesson_id,
                title=(title or "").strip() or safe_name,
                resource_type="H5P",
                url=None,
                storage_key=storage_key,
                original_filename=safe_name,
                content_type="application/zip",
                file_size=total_size,
                position=self.session.query(ModuleResource.position).filter(ModuleResource.lesson_id == lesson_id).count(),
            )
            self.session.add(resource)
            self.session.commit()
            return resource
        except zipfile.BadZipFile as error:
            self.session.rollback()
            if target.exists():
                shutil.rmtree(target, ignore_errors=True)
            raise InvalidInputError("The uploaded H5P package could not be extracted") from error
        except Exception:
            self.session.rollback()
            if target.exists():
                shutil.rmtree(target, ignore_errors=True)
            raise

    @staticmethod
    def _launch_token(resource_id: UUID, teacher_id: UUID, expires: int) -> str:
        body = f"{resource_id}.{teacher_id}.{expires}"
        secret = settings.jwt_secret_key.get_secret_value().encode()
        signature = hmac.new(secret, body.encode(), hashlib.sha256).hexdigest()
        return f"{teacher_id}.{expires}.{signature}"

    def launch(self, assignment_id: UUID, resource_id: UUID, user: User) -> dict[str, str]:
        assignment = self.progress.get_assignment_for_teacher(assignment_id, user.id)
        resource = self.resources.get(resource_id)
        if assignment is None or assignment.cancelled_at is not None:
            raise NotFoundError("Assignment not found")
        if assignment.status.name == "COMPLETED":
            raise ConflictError("This training module is already completed")
        if resource is None or resource.resource_type != "H5P" or resource.lesson.module_id != assignment.module_id:
            raise NotFoundError("H5P activity not found in this training module")
        if assignment.status == AssignmentStatus.ASSIGNED:
            assignment.status = AssignmentStatus.IN_PROGRESS
            assignment.started_at = datetime.now(timezone.utc)
            self.session.commit()
        expires = int((datetime.now(timezone.utc) + timedelta(minutes=30)).timestamp())
        token = self._launch_token(resource.id, user.id, expires)
        return {"resource_id": str(resource.id), "title": resource.title,
                "content_url": f"/api/v1/h5p-content/{resource.storage_key}/{token}"}

    @staticmethod
    def resolve_content(storage_key: str, token: str, file_path: str) -> Path:
        try:
            teacher_id, expires_text, signature = token.split(".", 2)
            expires = int(expires_text)
            resource_id = UUID(storage_key)
            UUID(teacher_id)
        except (ValueError, AttributeError):
            raise NotFoundError("H5P activity not found")
        if expires < int(datetime.now(timezone.utc).timestamp()):
            raise ForbiddenError("The H5P activity session has expired. Reopen the activity to continue.")
        expected = H5PService._launch_token(resource_id, UUID(teacher_id), expires).rsplit(".", 1)[1]
        if not hmac.compare_digest(signature, expected):
            raise NotFoundError("H5P activity not found")
        root = (settings.upload_dir / "h5p" / resource_id.hex).resolve()
        requested = (root / Path(*PurePosixPath(file_path).parts)).resolve()
        if not requested.is_relative_to(root) or not requested.is_file():
            raise NotFoundError("H5P activity file not found")
        return requested

    def record_completion(self, assignment_id: UUID, resource_id: UUID, teacher_id: UUID, data: H5PActivityResultCreate) -> H5PActivityAttempt:
        assignment = self.progress.get_assignment_for_teacher(assignment_id, teacher_id)
        resource = self.resources.get(resource_id)
        if assignment is None or assignment.cancelled_at is not None:
            raise NotFoundError("Assignment not found")
        if assignment.status.name == "COMPLETED":
            raise ConflictError("This training module is already completed")
        if resource is None or resource.resource_type != "H5P" or resource.lesson.module_id != assignment.module_id:
            raise NotFoundError("H5P activity not found in this training module")
        existing = self.session.query(H5PActivityAttempt).filter_by(
            assignment_id=assignment_id, resource_id=resource_id, statement_id=data.statement_id
        ).first()
        if existing:
            return existing
        attempt = H5PActivityAttempt(
            assignment_id=assignment_id,
            resource_id=resource_id,
            statement_id=data.statement_id,
            score_percentage=data.score_percentage,
            passed=data.passed,
        )
        self.session.add(attempt)
        self.session.commit()
        self.session.refresh(attempt)
        return attempt
