"""Business logic helpers used by the AI API routers."""

from app.services.ai_service import (
    generate_crossword_from_text,
    generate_matching_game_from_text,
    generate_minigame_from_text,
)
from app.services.document_service import extract_text_from_file

__all__ = [
    "extract_text_from_file",
    "generate_crossword_from_text",
    "generate_matching_game_from_text",
    "generate_minigame_from_text",
]
