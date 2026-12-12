from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import TrainingModule


class ModuleRepository:
    def __init__(self, session: Session):
        self.session = session

    def get(self, module_id: UUID) -> TrainingModule | None:
        return self.session.get(TrainingModule, module_id)

    def list(
        self,
        offset: int,
        limit: int,
        search: str | None,
        category: str | None,
        include_archived: bool,
    ) -> list[TrainingModule]:
        query = select(TrainingModule).order_by(TrainingModule.created_at.desc(), TrainingModule.id)
        if not include_archived:
            query = query.where(TrainingModule.archived_at.is_(None))
        if search:
            query = query.where(func.lower(TrainingModule.title).contains(search.lower()))
        if category:
            query = query.where(func.lower(TrainingModule.category) == category.lower())
        return list(self.session.scalars(query.offset(offset).limit(limit)))

    def count(self, search: str | None, category: str | None, include_archived: bool) -> int:
        query = select(func.count()).select_from(TrainingModule)
        if not include_archived:
            query = query.where(TrainingModule.archived_at.is_(None))
        if search:
            query = query.where(func.lower(TrainingModule.title).contains(search.lower()))
        if category:
            query = query.where(func.lower(TrainingModule.category) == category.lower())
        return self.session.scalar(query) or 0
