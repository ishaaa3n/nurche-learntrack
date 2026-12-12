from datetime import date
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.core.security import hash_password
from app.models import TeacherProfile, User, UserRole
from app.repositories.user_repository import UserRepository
from app.schemas.teacher import TeacherCreate, TeacherUpdate


class TeacherService:
    def __init__(self, session: Session):
        self.session = session
        self.users = UserRepository(session)

    def list_teachers(self, offset: int, limit: int, search: str | None) -> tuple[list[User], int]:
        return self.users.list_teachers(offset, limit, search), self.users.count_teachers(search)

    def get_teacher(self, teacher_id: UUID) -> User:
        teacher = self.users.get_teacher(teacher_id)
        if teacher is None:
            raise NotFoundError("Teacher not found")
        return teacher

    def create_teacher(self, data: TeacherCreate) -> User:
        email = str(data.email).lower()
        if self.users.get_by_email(email):
            raise ConflictError("A user with this email already exists")
        teacher = User(
            full_name=data.full_name.strip(),
            email=email,
            hashed_password=hash_password(data.password),
            role=UserRole.TEACHER,
            is_active=True,
        )
        profile = TeacherProfile(
            user=teacher,
            phone_number=data.phone_number,
            department=data.department,
            joining_date=data.joining_date,
        )
        self.users.add_teacher(teacher, profile)
        try:
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise ConflictError("A user with this email already exists") from exc
        return self.get_teacher(teacher.id)

    def update_teacher(self, teacher_id: UUID, data: TeacherUpdate) -> User:
        teacher = self.get_teacher(teacher_id)
        values = data.model_dump(exclude_unset=True)
        if "email" in values and values["email"] is not None:
            normalized_email = str(values["email"]).lower()
            existing = self.users.get_by_email(normalized_email)
            if existing and existing.id != teacher.id:
                raise ConflictError("A user with this email already exists")
            teacher.email = normalized_email
        if values.get("full_name") is not None:
            teacher.full_name = values["full_name"].strip()
        if "password" in values and values["password"] is not None:
            teacher.hashed_password = hash_password(values["password"])
        if values.get("is_active") is not None:
            teacher.is_active = values["is_active"]

        profile_fields = {"phone_number", "department", "joining_date"}
        if profile_fields.intersection(values):
            profile = teacher.teacher_profile
            if profile is None:
                profile = TeacherProfile(user=teacher)
                self.session.add(profile)
            for field in profile_fields.intersection(values):
                setattr(profile, field, values[field])
        try:
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            raise ConflictError("A user with this email already exists") from exc
        return self.get_teacher(teacher_id)

    def update_own_profile(
        self,
        teacher_id: UUID,
        full_name: str | None,
        phone_number: str | None,
        department: str | None,
        joining_date: date | None,
        changed_fields: set[str],
    ) -> User:
        teacher = self.get_teacher(teacher_id)
        if "full_name" in changed_fields and full_name is not None:
            teacher.full_name = full_name.strip()
        profile_fields = {"phone_number", "department", "joining_date"}
        if profile_fields.intersection(changed_fields):
            profile = teacher.teacher_profile
            if profile is None:
                profile = TeacherProfile(user=teacher)
                self.session.add(profile)
            for field, value in (
                ("phone_number", phone_number),
                ("department", department),
                ("joining_date", joining_date),
            ):
                if field in changed_fields:
                    setattr(profile, field, value)
        self.session.commit()
        return self.get_teacher(teacher_id)
