"""Shared API envelopes and structured generation payloads."""
from datetime import datetime, timezone
from typing import Generic, Literal, TypeVar
from pydantic import BaseModel, Field
from app.schemas.ai_schemas import AIQuestion, MatchingPair, CrosswordDraftEntry

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    success: bool = True
    message: str
    data: T | None
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class HealthData(BaseModel):
    status: str = "ok"
    keyConfigured: bool
    model: str
    requests: int = 0
    failures: int = 0
    averageGenerationMs: float = 0


class QuizGeneration(BaseModel):
    title: str = Field(min_length=1)
    questions: list[AIQuestion] = Field(min_length=1, max_length=50)


class MatchingGeneration(BaseModel):
    title: str = Field(min_length=1)
    pairs: list[MatchingPair] = Field(min_length=2, max_length=50)


class SourcedCrosswordEntry(CrosswordDraftEntry):
    source_refs: list[int] = Field(default_factory=list)


class CrosswordGeneration(BaseModel):
    title: str = Field(min_length=1)
    entries: list[SourcedCrosswordEntry] = Field(min_length=2, max_length=12)


class GenerationOptions(BaseModel):
    count: int = Field(ge=1, le=50)
    seconds: int = Field(default=15, ge=5, le=600)
    difficulty: Literal["easy", "medium", "hard", "very_hard"]
    language: Literal["vi", "en"]
    focus_area: str = Field(min_length=1, max_length=2000)
