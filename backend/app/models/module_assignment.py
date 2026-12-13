from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, Enum, ForeignKey, Index, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import AssignmentStatus


class ModuleAssignment(Base):
    __tablename__ = "module_assignments"
    __table_args__ = (
        Index("ix_assignments_teacher_status_due", "teacher_id", "status", "due_date"),
        Index(
            "uq_active_teacher_module_assignment",
            "teacher_id",
            "module_id",
            unique=True,
            postgresql_where=text("status IN ('ASSIGNED', 'IN_PROGRESS') AND cancelled_at IS NULL"),
            sqlite_where=text("status IN ('ASSIGNED', 'IN_PROGRESS') AND cancelled_at IS NULL"),
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    teacher_id: Mapped[UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    module_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("training_modules.id", ondelete="RESTRICT"), nullable=False
    )
    assigned_by: Mapped[UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    due_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[AssignmentStatus] = mapped_column(
        Enum(AssignmentStatus, name="assignment_status"), default=AssignmentStatus.ASSIGNED, nullable=False
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    teacher: Mapped["User"] = relationship(back_populates="assignments_received", foreign_keys=[teacher_id])
    assigner: Mapped["User"] = relationship(back_populates="assignments_created", foreign_keys=[assigned_by])
    module: Mapped["TrainingModule"] = relationship(back_populates="assignments")
    completion_records: Mapped[list["CompletionRecord"]] = relationship(back_populates="assignment")
    lesson_progress: Mapped[list["AssignmentLessonProgress"]] = relationship(
        back_populates="assignment", cascade="all, delete-orphan"
    )
    quiz_attempts: Mapped[list["QuizAttempt"]] = relationship(
        back_populates="assignment", cascade="all, delete-orphan", order_by="QuizAttempt.submitted_at"
    )
    h5p_attempts: Mapped[list["H5PActivityAttempt"]] = relationship(
        back_populates="assignment", cascade="all, delete-orphan", order_by="H5PActivityAttempt.submitted_at"
    )
