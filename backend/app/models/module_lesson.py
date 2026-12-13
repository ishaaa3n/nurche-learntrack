from uuid import UUID, uuid4

from sqlalchemy import ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ModuleLesson(Base):
    __tablename__ = "module_lessons"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    module_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("training_modules.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False)

    module: Mapped["TrainingModule"] = relationship(back_populates="lessons")
    resources: Mapped[list["ModuleResource"]] = relationship(
        back_populates="lesson", cascade="all, delete-orphan", order_by="ModuleResource.position"
    )
