from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class TeacherCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=160)
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    phone_number: str | None = Field(default=None, max_length=32)
    department: str | None = Field(default=None, max_length=120)
    joining_date: date | None = None


class TeacherUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=160)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=12, max_length=128)
    is_active: bool | None = None
    phone_number: str | None = Field(default=None, max_length=32)
    department: str | None = Field(default=None, max_length=120)
    joining_date: date | None = None


class TeacherRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: EmailStr
    is_active: bool
    created_at: datetime
    phone_number: str | None = None
    department: str | None = None
    joining_date: date | None = None


class TeacherListRead(BaseModel):
    items: list[TeacherRead]
    total: int
    offset: int
    limit: int
