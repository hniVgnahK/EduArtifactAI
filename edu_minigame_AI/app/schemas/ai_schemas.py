"""
Pydantic schemas cho API AI sinh game.
Dam bao tat ca request, response deu qua validation cua Pydantic/FastAPI
theo dung quy dinh trong system.mdc (muc 4 - Python FastAPI).
"""
import json
import logging
from typing import Annotated, List, Optional

from pydantic import BaseModel, Field, field_validator

logger = logging.getLogger(__name__)


class GenerationConfig(BaseModel):
    """Cau hinh sinh game duoc goi tu Java Backend."""
    num_questions: int = Field(default=5, ge=1, le=50, description="So luong cau hoi (1-50)")
    time_per_question: int = Field(default=15, ge=5, le=120, description="Thoi gian moi cau (5-120 giay)")
    difficulty: str = Field(default="Trung bình", description="Muc do kho")
    language: str = Field(default="Tiếng Việt", description="Ngon ngu dau ra")
    focus_area: str = Field(default="Tổng hợp kiến thức cốt lõi", description="Trong tam kien thuc")

    @field_validator("difficulty")
    @classmethod
    def validate_difficulty(cls, v: str) -> str:
        allowed = {"Dễ", "Trung bình", "Khó", "Rất khó"}
        if v not in allowed:
            logger.warning("Difficulty '%s' khong nam trong danh sach cho phep, chap nhan van.", v)
        return v


class AIQuestion(BaseModel):
    """Mot cau hoi trong bo cau hoi Speed Quiz."""
    question: str = Field(..., min_length=5, description="Noi dung cau hoi")
    options: Annotated[List[str], Field(min_length=4, max_length=4, description="Dung chinh xac 4 lua chon")]
    answer_index: int = Field(..., ge=0, le=3, description="Chi so dap an dung (0-3)")

    @field_validator("options", mode="after")
    @classmethod
    def validate_options_not_empty(cls, v: List[str]) -> List[str]:
        if not all(opt.strip() for opt in v):
            raise ValueError("Cac lua chon khong duoc de trong")
        return v


class AIMinigameResponse(BaseModel):
    """Response chuan tra ve Java Backend - tuong thich voi AiGameResponse.java."""
    title: str = Field(..., min_length=1, description="Tieu de game")
    artifactType: str = Field(default="SPEED_QUIZ", description="Loai artifact (SPEED_QUIZ, MATCHING_PAIR, CROSSWORD)")
    contentJson: str = Field(..., description="Chuoi JSON stringify cua mang cau hoi")

    @property
    def questions(self) -> List[AIQuestion]:
        """Parse contentJson thanh danh sach AIQuestion."""
        parsed = json.loads(self.contentJson)
        # Handle both formats:
        # - Old: [{"question":...}, ...] (raw array)
        # - New: {"questions": [...]} (object wrapper)
        if isinstance(parsed, list):
            return [AIQuestion(**q) for q in parsed]
        elif isinstance(parsed, dict) and "questions" in parsed:
            return [AIQuestion(**q) for q in parsed["questions"]]
        else:
            return []

    def model_post_init(self, _) -> None:
        # Tu dong parse contentJson de validate cau truc khi khoi tao
        try:
            self.questions
        except Exception as e:
            raise ValueError(f"contentJson khong parse duoc thanh danh sach cau hoi: {e}")


class AIErrorResponse(BaseModel):
    """Response loi chuan cho ca 2 man hinh thanh cong va loi."""
    success: bool = Field(default=False)
    message: str = Field(..., description="Noi dung thong bao")
    data: Optional[dict] = Field(default=None, description="Du lieu chi tiet (neu co)")


class MatchingPair(BaseModel):
    """Mot cap ghep trong tro choi Matching (Thuật ngữ - Định nghĩa)."""
    id: int = Field(..., ge=1, description="ID cua cap ghep")
    term: str = Field(..., min_length=1, description="Thuật ngữ cần ghép")
    definition: str = Field(..., min_length=1, description="Định nghĩa tương ứng")


class AIMatchingGameResponse(BaseModel):
    """Response cho Matching Game - theo cau truc yeu cau cua bieu dien de tai."""
    title: str = Field(..., min_length=1, description="Tieu de tro choi")
    artifactType: str = Field(default="MATCHING_PAIR", description="Loai artifact")
    time_limit_seconds: int = Field(default=60, ge=30, le=300, description="Thoi gian tro choi (30-300 giay)")
    pairs: List[MatchingPair] = Field(..., min_length=4, description="Danh sach cap ghep (toi thieu 4)")

    @field_validator("pairs", mode="after")
    @classmethod
    def validate_pairs_unique(cls, v: List[MatchingPair]) -> List[MatchingPair]:
        """Dam bao cac term va definition la duy nhat."""
        terms = [p.term.lower().strip() for p in v]
        definitions = [p.definition.lower().strip() for p in v]
        if len(terms) != len(set(terms)):
            raise ValueError("Cac thuat ngu khong duoc trung nhau")
        if len(definitions) != len(set(definitions)):
            raise ValueError("Cac dinh nghia khong duoc trung nhau")
        return v
