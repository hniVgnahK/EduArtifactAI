"""
Pydantic schemas cho API AI sinh game.
Dam bao tat ca request, response deu qua validation cua Pydantic/FastAPI
theo dung quy dinh trong system.mdc (muc 4 - Python FastAPI).
"""
import json
import logging
from typing import Annotated, List, Optional, Literal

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
    source_refs: list[int] = Field(default_factory=list)
    cognitive_level: Literal["recognition", "understanding", "application"] = Field(default_factory=lambda: "recognition")

    @field_validator("options", mode="after")
    @classmethod
    def validate_options_not_empty(cls, v: List[str]) -> List[str]:
        if not all(opt.strip() for opt in v) or len({opt.strip().casefold() for opt in v}) != 4:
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

    def model_post_init(self, _: object) -> None:
        content = json.loads(self.contentJson)
        if self.artifactType == "SPEED_QUIZ":
            questions = self.questions
            if not questions:
                raise ValueError("Danh sách câu hỏi không được rỗng")
        elif self.artifactType == "MATCHING_PAIR":
            if isinstance(content, dict):
                content = {"title": self.title, **content}
            AIMatchingGameResponse.model_validate(content)
        elif self.artifactType == "CROSSWORD":
            CrosswordPreviewData.model_validate(content)
            if len(content.get("clues", [])) < 2:
                raise ValueError("Crossword phải có ít nhất 2 từ")
        else:
            raise ValueError("Loại game không hợp lệ")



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
    source_refs: list[int] = Field(default_factory=list)


class AIMatchingGameResponse(BaseModel):
    """Response cho Matching Game - theo cau truc yeu cau cua bieu dien de tai."""
    title: str = Field(..., min_length=1, description="Tieu de tro choi")
    artifactType: str = Field(default="MATCHING_PAIR", description="Loai artifact")
    time_limit_seconds: int = Field(default=60, ge=30, le=300, description="Thoi gian tro choi (30-300 giay)")
    pairs: List[MatchingPair] = Field(..., min_length=2, description="Danh sach cap ghep (toi thieu 2)")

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


class CrosswordCell(BaseModel):
    """Mot o trong luoi Crossword."""
    row: int = Field(..., ge=0, description="Vi tri hang (0-indexed)")
    col: int = Field(..., ge=0, description="Vi tri cot (0-indexed)")
    letter: str = Field(..., min_length=1, max_length=1, description="Chu cai (uppercase)")
    clue_id: Optional[int] = Field(default=None, description="ID cua clue gan voi cell nay")
    is_start: bool = Field(default=False, description="Co phai o bat dau cua mot tu khong")

    @field_validator("letter", mode="after")
    @classmethod
    def validate_letter_uppercase(cls, v: str) -> str:
        """Dam bao chu cai la uppercase va chi la ky tu chu cai."""
        if not v.isalpha():
            raise ValueError("Letter phai la ky tu chu cai")
        return v.upper()


class CrosswordClue(BaseModel):
    source_refs: list[int] = Field(default_factory=list)
    """Mot goi y (clue) trong Crossword."""
    id: int = Field(..., ge=1, description="ID duy nhat cua clue")
    direction: str = Field(..., description="Huong cua tu: ACROSS hoac DOWN")
    number: int = Field(..., ge=1, description="So hieu hien thi tren luoi")
    clue: str = Field(..., min_length=5, description="Noi dung goi y")
    answer: str = Field(..., min_length=2, description="Dap an (tu can dien)")
    start_row: int = Field(..., ge=0, description="Vi tri hang bat dau")
    start_col: int = Field(..., ge=0, description="Vi tri cot bat dau")

    @field_validator("direction", mode="after")
    @classmethod
    def validate_direction(cls, v: str) -> str:
        """Chi chap nhan ACROSS hoac DOWN."""
        v_upper = v.upper()
        if v_upper not in ["ACROSS", "DOWN"]:
            raise ValueError("Direction phai la ACROSS hoac DOWN")
        return v_upper

    @field_validator("answer", mode="after")
    @classmethod
    def validate_answer(cls, v: str) -> str:
        """Dam bao answer chi chua chu cai va uppercase."""
        if not v.replace(" ", "").isalpha():
            raise ValueError("Answer chi duoc chua chu cai")
        return v.upper().replace(" ", "")


class CrosswordDraftEntry(BaseModel):
    """Cap dap an-goi y do giao vien chinh sua trong HITL editor."""
    answer: str = Field(min_length=3, max_length=12, description="Dap an 3-12 chu cai")
    clue: str = Field(min_length=5, description="Noi dung goi y")
    source_refs: list[int] = Field(default_factory=list)

    @field_validator("answer", mode="before")
    @classmethod
    def normalize_answer(cls, value: str) -> str:
        normalized = "".join(value.strip().upper().split())
        if not normalized.isalpha():
            raise ValueError("Answer chi duoc chua chu cai")
        return normalized

    @field_validator("clue", mode="before")
    @classmethod
    def normalize_clue(cls, value: str) -> str:
        return value.strip()


class CrosswordRebuildRequest(BaseModel):
    """Request dung lai toan bo luoi tu ban nhap hien tai."""
    size: int = Field(description="Kich thuoc luoi 10, 12 hoac 15")
    entries: List[CrosswordDraftEntry] = Field(min_length=2)

    @field_validator("size")
    @classmethod
    def validate_size(cls, value: int) -> int:
        if value not in {10, 12, 15}:
            raise ValueError("Size phai la 10, 12 hoac 15")
        return value

    @field_validator("entries", mode="after")
    @classmethod
    def validate_unique_answers(cls, entries: List[CrosswordDraftEntry]) -> List[CrosswordDraftEntry]:
        answers = [entry.answer for entry in entries]
        if len(answers) != len(set(answers)):
            raise ValueError("Cac answer khong duoc trung nhau")
        return entries


class CrosswordRegenerateEntry(BaseModel):
    """Entry tam; rieng muc dang regenerate co the de trong."""
    answer: str = ""
    clue: str = ""

    @field_validator("answer", mode="before")
    @classmethod
    def normalize_answer(cls, value: str) -> str:
        return "".join(value.strip().upper().split())

    @field_validator("clue", mode="before")
    @classmethod
    def normalize_clue(cls, value: str) -> str:
        return value.strip()


class CrosswordRegenerateRequest(BaseModel):
    """Request tao lai mot cap clue-answer va rebuild preview."""
    size: int
    entries: List[CrosswordRegenerateEntry] = Field(min_length=2)
    entry_index: int = Field(ge=0)
    question_context: str = Field(default="")
    difficulty: str = Field(default="Trung binh")
    language: str = Field(default="Tieng Viet")

    @field_validator("size")
    @classmethod
    def validate_size(cls, value: int) -> int:
        if value not in {10, 12, 15}:
            raise ValueError("Size phai la 10, 12 hoac 15")
        return value

    def model_post_init(self, __context: object) -> None:
        if self.entry_index >= len(self.entries):
            raise ValueError("entry_index nam ngoai danh sach entries")
        validated_answers: List[str] = []
        for index, entry in enumerate(self.entries):
            if index == self.entry_index:
                continue
            validated = CrosswordDraftEntry.model_validate(entry.model_dump())
            self.entries[index] = CrosswordRegenerateEntry(**validated.model_dump())
            validated_answers.append(validated.answer)
        if len(validated_answers) != len(set(validated_answers)):
            raise ValueError("Cac answer khong duoc trung nhau")


class CrosswordPreviewData(BaseModel):
    """Du lieu preview Crossword da duoc strict rebuild."""
    size: int
    grid: List[CrosswordCell]
    clues: List[CrosswordClue]


class CrosswordPreviewResponse(BaseModel):
    """Wrapper response chuan cho cac API preview noi bo."""
    success: bool = True
    message: str
    data: CrosswordPreviewData
    timestamp: str


class AICrosswordResponse(BaseModel):
    """Response cho Crossword Game - tuong thich voi AiGameResponse.java."""
    title: str = Field(..., min_length=1, description="Tieu de Crossword")
    artifactType: str = Field(default="CROSSWORD", description="Loai artifact")
    contentJson: str = Field(..., description="Chuoi JSON stringify cua grid + clues")

    @property
    def parsed_content(self) -> dict[str, object]:
        """Parse contentJson thanh dict."""
        return json.loads(self.contentJson)

    def model_post_init(self, _: object) -> None:
        """Validate cau truc contentJson khi khoi tao."""
        try:
            content = self.parsed_content
            if "size" not in content or "grid" not in content or "clues" not in content:
                raise ValueError("contentJson phai chua size, grid, va clues")
            
            # Validate grid cells
            grid_data = content["grid"]
            if not isinstance(grid_data, list):
                raise ValueError("grid phai la list")
            
            # Validate clues
            clues_data = content["clues"]
            if not isinstance(clues_data, list) or len(clues_data) < 2:
                raise ValueError("clues phai la list va co it nhat 2 clue")
            
            logger.info("AICrosswordResponse validated: size=%d, grid_cells=%d, clues=%d",
                       content["size"], len(grid_data), len(clues_data))
        except json.JSONDecodeError as e:
            raise ValueError(f"contentJson khong phai JSON hop le: {e}")
        except Exception as e:
            raise ValueError(f"Loi validate contentJson: {e}")


class DraftQuizQuestion(BaseModel):
    """Only the item being regenerated may be incomplete."""
    question: str = ""
    options: list[str] = Field(default_factory=list)
    answer_index: int = 0


class DraftMatchingPair(BaseModel):
    id: int = 1
    term: str = ""
    definition: str = ""


class SpeedQuizRegenerateRequest(BaseModel):
    """Request regenerate 1 cau hoi Speed Quiz."""
    question_index: int = Field(..., ge=0, description="Vi tri cau hoi can regenerate")
    existing_questions: List[AIQuestion | DraftQuizQuestion] = Field(..., min_length=1, description="Danh sach cau hoi hien co")
    question_context: Optional[str] = Field(default=None, description="Context bo sung tu giao vien")
    difficulty: str = Field(default="Trung binh", description="Muc do kho")
    language: str = Field(default="Tieng Viet", description="Ngon ngu")

    def model_post_init(self, __context: object) -> None:
        """Validate question_index nam trong pham vi existing_questions."""
        for index, item in enumerate(self.existing_questions):
            if index != self.question_index:
                self.existing_questions[index] = AIQuestion.model_validate(item.model_dump())
        if self.question_index >= len(self.existing_questions):
            raise ValueError(f"question_index {self.question_index} vuot qua so cau hien co ({len(self.existing_questions)})")

    @field_validator("difficulty")
    @classmethod
    def validate_difficulty(cls, v: str) -> str:
        allowed = {"De", "Trung binh", "Kho", "Rat kho"}
        if v not in allowed:
            logger.warning("Difficulty '%s' khong nam trong danh sach, chap nhan van.", v)
        return v


class MatchingPairRegenerateRequest(BaseModel):
    """Request regenerate 1 cap tu Matching Pair."""
    pair_index: int = Field(..., ge=0, description="Vi tri cap can regenerate")
    existing_pairs: List[MatchingPair | DraftMatchingPair] = Field(..., min_length=1, description="Danh sach cap hien co")
    question_context: Optional[str] = Field(default=None, description="Context bo sung tu giao vien")
    difficulty: str = Field(default="Trung binh", description="Muc do kho")
    language: str = Field(default="Tieng Viet", description="Ngon ngu")

    def model_post_init(self, __context: object) -> None:
        """Validate pair_index nam trong pham vi existing_pairs."""
        for index, item in enumerate(self.existing_pairs):
            if index != self.pair_index:
                self.existing_pairs[index] = MatchingPair.model_validate(item.model_dump())
        if self.pair_index >= len(self.existing_pairs):
            raise ValueError(f"pair_index {self.pair_index} vuot qua so cap hien co ({len(self.existing_pairs)})")

    @field_validator("difficulty")
    @classmethod
    def validate_difficulty(cls, v: str) -> str:
        allowed = {"De", "Trung binh", "Kho", "Rat kho"}
        if v not in allowed:
            logger.warning("Difficulty '%s' khong nam trong danh sach, chap nhan van.", v)
        return v
