from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models import DifficultyLevel


class ModuleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    learning_objectives: list[str] = Field(min_length=1)
    content: str = Field(min_length=1)
    category: str = Field(min_length=1, max_length=120)
    difficulty_level: DifficultyLevel
    estimated_duration: int = Field(gt=0)


class ModuleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1)
    learning_objectives: list[str] | None = Field(default=None, min_length=1)
    content: str | None = Field(default=None, min_length=1)
    category: str | None = Field(default=None, min_length=1, max_length=120)
    difficulty_level: DifficultyLevel | None = None
    estimated_duration: int | None = Field(default=None, gt=0)


class ModuleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str
    learning_objectives: list[str]
    content: str
    category: str
    difficulty_level: DifficultyLevel
    estimated_duration: int
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class ModuleListRead(BaseModel):
    items: list[ModuleRead]
    total: int
    offset: int
    limit: int
