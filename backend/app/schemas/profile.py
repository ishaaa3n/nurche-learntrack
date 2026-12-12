from datetime import date

from pydantic import BaseModel, Field


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=160)
    phone_number: str | None = Field(default=None, max_length=32)
    department: str | None = Field(default=None, max_length=120)
    joining_date: date | None = None
