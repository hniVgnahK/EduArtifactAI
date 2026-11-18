import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Annotated, Any, List

from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from pydantic import ValidationError

from app.schemas.contracts import ApiResponse
from app.schemas.ai_schemas import (
    AIMinigameResponse,
    CrosswordPreviewResponse,
    CrosswordRegenerateRequest,
    CrosswordRebuildRequest,
    SpeedQuizRegenerateRequest,
    MatchingPairRegenerateRequest,
    AIQuestion,
    MatchingPair,
)
from app.services.ai_service import (
    GeminiRequestError,
    generate_minigame_from_text,
    generate_matching_game_from_text,
    generate_crossword_from_text,
    rebuild_crossword_preview,
    regenerate_crossword_preview,
    regenerate_speedquiz_question,
    regenerate_matching_pair,
)
from app.services.document_service import DocumentError, extract_text_from_file

logger = logging.getLogger(__name__)

# Khoi tao bo dieu huong API
router = APIRouter(prefix="/api/ai", tags=["AI Generation"])


def _parse_existing_items(raw_json: str, wrapper_key: str) -> List[Any]:
    """
    Parse contentJson cua artifact thanh danh sach phan tu.

    Java gui nguyen contentJson nen chap nhan ca 2 dang: mang tho `[...]`
    hoac object boc ngoai `{"<wrapper_key>": [...]}`.
    """
    try:
        parsed: Any = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        raise ValueError(f"JSON danh sach hien co khong hop le: {str(exc)}") from exc

    if isinstance(parsed, list):
        return parsed
    if isinstance(parsed, dict) and isinstance(parsed.get(wrapper_key), list):
        return parsed[wrapper_key]
    raise ValueError(f"JSON danh sach hien co phai la mang hoac object co key '{wrapper_key}'")


@router.post("/generate", response_model=ApiResponse[AIMinigameResponse])
async def generate_artifact(
    file: UploadFile = File(...),
    # Nhan them cac bien Form tu may chu Java gui sang (kem gia tri mac dinh an toan)
    num_questions: int = Form(5),
    time_per_question: int = Form(15),
    difficulty: str = Form("Trung bình"),
    language: str = Form("Tiếng Việt"),
    focus_area: str = Form("Tổng hợp kiến thức cốt lõi")
) -> ApiResponse[AIMinigameResponse]:
    """
    API nhan file bai giang va cac cau hinh tuy chon de tao Speed Quiz.

    Response se duoc Pydantic tu dong validate theo schema AIMinigameResponse.
    """
    logger.info(
        "Nhan yeu cau /api/ai/generate - filename=%s, num_questions=%d, difficulty=%s, language=%s",
        file.filename, num_questions, difficulty, language,
    )

    try:
        # 1. Trich xuat van ban tu file PDF/PPTX
        text_content = await extract_text_from_file(file)

        if not text_content or text_content.isspace():
            raise ValueError("Khong the trich xuat van ban. Hay dam bao file co chua chu.")

        # 2. Gui van ban va cac tuy chon cau hinh cho Gemini AI
        ai_result = await generate_minigame_from_text(
            text=text_content,
            num_questions=num_questions,
            time_per_question=time_per_question,
            difficulty=difficulty,
            language=language,
            focus_area=focus_area,
        )
        return ApiResponse(message="Tạo game thành công", data=AIMinigameResponse(**ai_result))

    except (GeminiRequestError, DocumentError):
        raise
    except ValueError as ve:
        logger.warning("Validation loi: %s", ve)
        raise HTTPException(status_code=400, detail=str(ve))

    except Exception as e:
        logger.exception("Loi khi xu ly AI: %s", e)
        raise HTTPException(status_code=500, detail="Dịch vụ AI không xử lý được yêu cầu")


@router.post("/generate/matching", response_model=ApiResponse[AIMinigameResponse])
async def generate_matching_artifact(
    file: UploadFile = File(...),
    num_pairs: int = Form(6),
    difficulty: str = Form("Trung bình"),
    language: str = Form("Tiếng Việt"),
    focus_area: str = Form("Tổng hợp kiến thức cốt lõi")
) -> ApiResponse[AIMinigameResponse]:
    """
    API nhan file bai giang de tao Matching Game (Ghep cap Thuật ngữ - Định nghĩa).

    Response tra ve format chuan AIMinigameResponse voi artifactType="MATCHING_PAIR".
    """
    logger.info(
        "Nhan yeu cau /api/ai/generate/matching - filename=%s, num_pairs=%d, difficulty=%s",
        file.filename, num_pairs, difficulty,
    )

    try:
        # 1. Trich xuat van ban tu file PDF/PPTX
        text_content = await extract_text_from_file(file)

        if not text_content or text_content.isspace():
            raise ValueError("Khong the trich xuat van ban. Hay dam bao file co chua chu.")

        # 2. Gui van ban va cau hinh cho Gemini AI
        ai_result = await generate_matching_game_from_text(
            text=text_content,
            num_pairs=num_pairs,
            difficulty=difficulty,
            language=language,
            focus_area=focus_area,
        )
        return ApiResponse(message="Tạo game thành công", data=AIMinigameResponse(**ai_result))

    except (GeminiRequestError, DocumentError):
        raise
    except ValueError as ve:
        logger.warning("Validation loi: %s", ve)
        raise HTTPException(status_code=400, detail=str(ve))

    except Exception as e:
        logger.exception("Loi khi xu ly Matching Game AI: %s", e)
        raise HTTPException(status_code=500, detail="Dịch vụ AI không xử lý được yêu cầu")


@router.post("/generate/crossword", response_model=ApiResponse[AIMinigameResponse])
async def generate_crossword_artifact(
    file: UploadFile = File(...),
    grid_size: int = Form(10),
    difficulty: str = Form("Trung bình"),
    language: str = Form("Tiếng Việt"),
    focus_area: str = Form("Tổng hợp kiến thức cốt lõi")
) -> ApiResponse[AIMinigameResponse]:
    """
    API nhan file bai giang de tao Crossword Game (O chu).

    Response tra ve format chuan AIMinigameResponse voi artifactType="CROSSWORD".
    
    Args:
        file: File bai giang (PDF/PPTX)
        grid_size: Kich thuoc luoi (10, 12, 15)
        difficulty: Muc do kho
        language: Ngon ngu
        focus_area: Trong tam kien thuc
    """
    logger.info(
        "Nhan yeu cau /api/ai/generate/crossword - filename=%s, grid_size=%d, difficulty=%s",
        file.filename, grid_size, difficulty,
    )

    try:
        # Validate grid_size
        if grid_size not in [10, 12, 15]:
            raise ValueError("grid_size phai la 10, 12, hoac 15")
        
        # 1. Trich xuat van ban tu file PDF/PPTX
        text_content = await extract_text_from_file(file)

        if not text_content or text_content.isspace():
            raise ValueError("Khong the trich xuat van ban. Hay dam bao file co chua chu.")

        # 2. Gui van ban va cau hinh cho Gemini AI
        ai_result = await generate_crossword_from_text(
            text=text_content,
            grid_size=grid_size,
            difficulty=difficulty,
            language=language,
            focus_area=focus_area,
        )
        return ApiResponse(message="Tạo game thành công", data=AIMinigameResponse(**ai_result))

    except (GeminiRequestError, DocumentError):
        raise
    except ValueError as ve:
        logger.warning("Validation loi: %s", ve)
        raise HTTPException(status_code=400, detail=str(ve))

    except Exception as e:
        logger.exception("Loi khi xu ly Crossword AI: %s", e)
        raise HTTPException(status_code=500, detail="Dịch vụ AI không xử lý được yêu cầu")


@router.post("/crossword/rebuild", response_model=CrosswordPreviewResponse)
async def rebuild_crossword_artifact(
    request: CrosswordRebuildRequest,
) -> CrosswordPreviewResponse:
    """Dung lai toan bo Crossword va chi tra ve khi moi dap an deu duoc dat."""
    logger.info(
        "Nhan yeu cau strict rebuild Crossword - size=%d, entries=%d",
        request.size,
        len(request.entries),
    )
    try:
        preview = await asyncio.to_thread(rebuild_crossword_preview, request)
        return CrosswordPreviewResponse(
            message="Dung lai Crossword thanh cong",
            data=preview,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
    except ValueError as exc:
        logger.warning("Strict rebuild Crossword that bai: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/crossword/regenerate", response_model=CrosswordPreviewResponse)
async def regenerate_crossword_artifact(
    file: Annotated[UploadFile, File()],
    draft_json: Annotated[str, Form()],
) -> CrosswordPreviewResponse:
    """Tao lai mot clue-answer tu Lecture va strict rebuild ban preview."""
    logger.info("Nhan yeu cau regenerate Crossword - filename=%s", file.filename)
    try:
        request = CrosswordRegenerateRequest.model_validate_json(draft_json)
        text_content = await extract_text_from_file(file)
        if not text_content or text_content.isspace():
            raise ValueError("Khong the trich xuat noi dung Lecture")
        preview = await regenerate_crossword_preview(text_content, request)
        return CrosswordPreviewResponse(
            message="Regenerate Crossword thanh cong",
            data=preview,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
    except (GeminiRequestError, DocumentError):
        raise
    except (ValidationError, ValueError) as exc:
        logger.warning("Regenerate Crossword khong hop le: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Loi khi regenerate Crossword: %s", exc)
        raise HTTPException(status_code=500, detail="Khong the regenerate Crossword") from exc


@router.post("/speedquiz/regenerate", response_model=ApiResponse[AIQuestion])
async def regenerate_speedquiz_question_endpoint(
    file: Annotated[UploadFile, File()],
    question_index: Annotated[int, Form()],
    existing_questions_json: Annotated[str, Form()],
    question_context: Annotated[str, Form()] = "",
    difficulty: Annotated[str, Form()] = "Trung binh",
    language: Annotated[str, Form()] = "Tieng Viet",
) -> ApiResponse[AIQuestion]:
    """
    Regenerate 1 cau hoi Speed Quiz tu Lecture.
    
    Form params:
    - file: PDF/PPTX bai giang
    - question_index: Vi tri cau hoi can regenerate
    - existing_questions_json: JSON string danh sach cac cau hoi hien co
    - question_context: Context them tu giao vien (optional)
    - difficulty: Muc do (default: "Trung binh")
    - language: Ngon ngu (default: "Tieng Viet")
    
    Response: AIQuestion object (truc tiep, khong wrap)
    """
    logger.info("Nhan yeu cau regenerate Speed Quiz - filename=%s, index=%d", file.filename, question_index)
    try:
        text_content = await extract_text_from_file(file)
        
        if not text_content or text_content.isspace():
            raise ValueError("Khong the trich xuat noi dung Lecture")
        
        # Xay dung request object
        request = SpeedQuizRegenerateRequest(
            question_index=question_index,
            existing_questions=_parse_existing_items(existing_questions_json, "questions"),
            question_context=question_context if question_context.strip() else None,
            difficulty=difficulty,
            language=language,
        )
        
        question = await regenerate_speedquiz_question(text_content, request)
        return ApiResponse(message="Sinh lại thành công", data=question)
        
    except (GeminiRequestError, DocumentError):
        raise
    except (ValidationError, ValueError) as exc:
        logger.warning("Regenerate Speed Quiz khong hop le: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Loi khi regenerate Speed Quiz: %s", exc)
        raise HTTPException(status_code=500, detail="Khong the regenerate Speed Quiz question") from exc


@router.post("/matching/regenerate", response_model=ApiResponse[MatchingPair])
async def regenerate_matching_pair_endpoint(
    file: Annotated[UploadFile, File()],
    pair_index: Annotated[int, Form()],
    existing_pairs_json: Annotated[str, Form()],
    question_context: Annotated[str, Form()] = "",
    difficulty: Annotated[str, Form()] = "Trung binh",
    language: Annotated[str, Form()] = "Tieng Viet",
) -> ApiResponse[MatchingPair]:
    """
    Regenerate 1 cap tu Matching Pair tu Lecture.
    
    Form params:
    - file: PDF/PPTX bai giang
    - pair_index: Vi tri cap tu can regenerate
    - existing_pairs_json: JSON string danh sach cac cap hien co
    - question_context: Context them tu giao vien (optional)
    - difficulty: Muc do (default: "Trung binh")
    - language: Ngon ngu (default: "Tieng Viet")
    
    Response: MatchingPair object (truc tiep, khong wrap)
    """
    logger.info("Nhan yeu cau regenerate Matching Pair - filename=%s, index=%d", file.filename, pair_index)
    try:
        text_content = await extract_text_from_file(file)
        
        if not text_content or text_content.isspace():
            raise ValueError("Khong the trich xuat noi dung Lecture")
        
        # Xay dung request object
        request = MatchingPairRegenerateRequest(
            pair_index=pair_index,
            existing_pairs=_parse_existing_items(existing_pairs_json, "pairs"),
            question_context=question_context if question_context.strip() else None,
            difficulty=difficulty,
            language=language,
        )
        
        pair = await regenerate_matching_pair(text_content, request)
        return ApiResponse(message="Sinh lại thành công", data=pair)
        
    except (GeminiRequestError, DocumentError):
        raise
    except (ValidationError, ValueError) as exc:
        logger.warning("Regenerate Matching Pair khong hop le: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Loi khi regenerate Matching Pair: %s", exc)
        raise HTTPException(status_code=500, detail="Khong the regenerate Matching Pair") from exc
