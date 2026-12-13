from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, Enum, ForeignKey, Integer, JSON, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import DifficultyLevel


class TrainingModule(Base):
    __tablename__ = "training_modules"
    __table_args__ = (CheckConstraint("estimated_duration > 0", name="ck_module_duration_positive"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    learning_objectives: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(120), nullable=False)
    difficulty_level: Mapped[DifficultyLevel] = mapped_column(
        Enum(DifficultyLevel, name="difficulty_level"), nullable=False
    )
    estimated_duration: Mapped[int] = mapped_column(Integer, nullable=False)
    passing_score: Mapped[int] = mapped_column(Integer, default=70, nullable=False)
    practice_prompt: Mapped[str | None] = mapped_column(Text)
    reflection_prompt: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    creator: Mapped["User"] = relationship(back_populates="created_modules")
    assignments: Mapped[list["ModuleAssignment"]] = relationship(back_populates="module")
    lessons: Mapped[list["ModuleLesson"]] = relationship(
        back_populates="module", cascade="all, delete-orphan", order_by="ModuleLesson.position"
    )
    questions: Mapped[list["ModuleQuestion"]] = relationship(
        back_populates="module", cascade="all, delete-orphan", order_by="ModuleQuestion.position"
    )
