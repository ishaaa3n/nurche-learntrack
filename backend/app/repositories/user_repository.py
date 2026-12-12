from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import TeacherProfile, User, UserRole


class UserRepository:
    def __init__(self, session: Session):
        self.session = session

    def get_by_email(self, email: str) -> User | None:
        return self.session.scalar(select(User).where(func.lower(User.email) == email.lower()))

    def get_by_id(self, user_id: UUID) -> User | None:
        return self.session.get(User, user_id)

    def get_teacher(self, user_id: UUID) -> User | None:
        return self.session.scalar(
            select(User)
            .options(joinedload(User.teacher_profile))
            .where(User.id == user_id, User.role == UserRole.TEACHER)
        )

    def list_teachers(self, offset: int, limit: int, search: str | None) -> list[User]:
        query = (
            select(User)
            .options(joinedload(User.teacher_profile))
            .where(User.role == UserRole.TEACHER)
            .order_by(User.created_at.desc(), User.id)
            .offset(offset)
            .limit(limit)
        )
        if search:
            query = query.where(func.lower(User.full_name).contains(search.lower()))
        return list(self.session.scalars(query).unique())

    def count_teachers(self, search: str | None) -> int:
        query = select(func.count()).select_from(User).where(User.role == UserRole.TEACHER)
        if search:
            query = query.where(func.lower(User.full_name).contains(search.lower()))
        return self.session.scalar(query) or 0

    def add_teacher(self, user: User, profile: TeacherProfile) -> None:
        self.session.add_all([user, profile])

