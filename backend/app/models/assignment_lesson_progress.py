from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Uuid, func, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class AssignmentLessonProgress(Base):
    __tablename__ = "assignment_lesson_progress"
    __table_args__ = (UniqueConstraint("assignment_id", "lesson_id", name="uq_assignment_lesson_progress"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    assignment_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("module_assignments.id", ondelete="CASCADE"), nullable=False
    )
    lesson_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("module_lessons.id", ondelete="CASCADE"), nullable=False
    )
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    assignment: Mapped["ModuleAssignment"] = relationship(back_populates="lesson_progress")
    lesson: Mapped["ModuleLesson"] = relationship()
