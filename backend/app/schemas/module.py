from datetime import datetime
from uuid import UUID

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

from app.models import DifficultyLevel


class ModuleResourceCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    resource_type: Literal["VIDEO", "PDF", "PRESENTATION", "LINK", "H5P"]
    url: HttpUrl
    transcript_url: HttpUrl | None = None


class ModuleResourceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    resource_type: Literal["VIDEO", "PDF", "PRESENTATION", "LINK", "H5P"]
    url: str | None
    transcript_url: str | None
    original_filename: str | None
    content_type: str | None
    file_size: int | None
    position: int


class ModuleLessonCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1)
    resources: list[ModuleResourceCreate] = Field(default_factory=list, max_length=10)


class ModuleLessonRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    content: str
    position: int
    resources: list[ModuleResourceRead]


class ModuleQuestionCreate(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    options: list[str] = Field(min_length=2, max_length=6)
    correct_option: int = Field(ge=0)
    explanation: str = Field(min_length=1, max_length=2000)

    @model_validator(mode="after")
    def validate_correct_option(self):
        if self.correct_option >= len(self.options):
            raise ValueError("correct_option must refer to an available option")
        if any(not option.strip() for option in self.options):
            raise ValueError("options cannot be empty")
        return self


class ModuleResourceUpdate(ModuleResourceCreate):
    id: UUID | None = None


class ModuleLessonUpdate(ModuleLessonCreate):
    id: UUID | None = None
    resources: list[ModuleResourceUpdate] = Field(default_factory=list, max_length=10)


class ModuleQuestionUpdate(ModuleQuestionCreate):
    id: UUID | None = None


class ModuleQuestionRead(ModuleQuestionCreate):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    position: int


class ModuleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    learning_objectives: list[str] = Field(min_length=1)
    content: str = Field(min_length=1)
    category: str = Field(min_length=1, max_length=120)
    difficulty_level: DifficultyLevel
    estimated_duration: int = Field(gt=0)
    lessons: list[ModuleLessonCreate] = Field(default_factory=list, max_length=30)
    questions: list[ModuleQuestionCreate] = Field(default_factory=list, max_length=30)
    passing_score: int = Field(default=70, ge=1, le=100)
    practice_prompt: str | None = Field(default=None, max_length=5000)
    reflection_prompt: str | None = Field(default=None, max_length=2000)


class ModuleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1)
    learning_objectives: list[str] | None = Field(default=None, min_length=1)
    content: str | None = Field(default=None, min_length=1)
    category: str | None = Field(default=None, min_length=1, max_length=120)
    difficulty_level: DifficultyLevel | None = None
    estimated_duration: int | None = Field(default=None, gt=0)
    lessons: list[ModuleLessonUpdate] | None = Field(default=None, max_length=30)
    questions: list[ModuleQuestionUpdate] | None = Field(default=None, max_length=30)
    passing_score: int | None = Field(default=None, ge=1, le=100)
    practice_prompt: str | None = Field(default=None, max_length=5000)
    reflection_prompt: str | None = Field(default=None, max_length=2000)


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
    lessons: list[ModuleLessonRead] = Field(default_factory=list)
    questions: list[ModuleQuestionRead] = Field(default_factory=list)
    passing_score: int = 70
    practice_prompt: str | None = None
    reflection_prompt: str | None = None


class ModuleListRead(BaseModel):
    items: list[ModuleRead]
    total: int
    offset: int
    limit: int
