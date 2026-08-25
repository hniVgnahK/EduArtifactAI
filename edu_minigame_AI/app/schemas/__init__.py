# Package chua Pydantic schemas cho cac request, response va AI output.
from app.schemas.ai_schemas import (
    GenerationConfig,
    AIQuestion,
    AIMinigameResponse,
    AIErrorResponse,
)

__all__ = [
    "GenerationConfig",
    "AIQuestion",
    "AIMinigameResponse",
    "AIErrorResponse",
]
