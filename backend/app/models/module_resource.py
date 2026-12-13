from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ModuleResource(Base):
    __tablename__ = "module_resources"
    __table_args__ = (
        CheckConstraint(
            "(url IS NOT NULL AND storage_key IS NULL) OR (url IS NULL AND storage_key IS NOT NULL)",
            name="ck_module_resource_source",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    lesson_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("module_lessons.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(24), nullable=False)
    url: Mapped[str | None] = mapped_column(String(2048))
    transcript_url: Mapped[str | None] = mapped_column(String(2048))
    storage_key: Mapped[str | None] = mapped_column(String(255), unique=True)
    original_filename: Mapped[str | None] = mapped_column(String(255))
    content_type: Mapped[str | None] = mapped_column(String(120))
    file_size: Mapped[int | None] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer, nullable=False)

    lesson: Mapped["ModuleLesson"] = relationship(back_populates="resources")
    h5p_attempts: Mapped[list["H5PActivityAttempt"]] = relationship(back_populates="resource", cascade="all, delete-orphan")
