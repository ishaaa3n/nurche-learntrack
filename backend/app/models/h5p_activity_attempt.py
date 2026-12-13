from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class H5PActivityAttempt(Base):
    __tablename__ = "h5p_activity_attempts"
    __table_args__ = (UniqueConstraint("assignment_id", "resource_id", "statement_id", name="uq_h5p_attempt_statement"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    assignment_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("module_assignments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    resource_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("module_resources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    statement_id: Mapped[str] = mapped_column(String(80), nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    score_percentage: Mapped[float | None] = mapped_column(Float)
    passed: Mapped[bool | None] = mapped_column(Boolean)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    assignment: Mapped["ModuleAssignment"] = relationship(back_populates="h5p_attempts")
    resource: Mapped["ModuleResource"] = relationship(back_populates="h5p_attempts")
