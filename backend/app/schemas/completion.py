from pydantic import BaseModel, Field


class CompletionCreate(BaseModel):
    completion_notes: str = Field(min_length=1, max_length=10000)
