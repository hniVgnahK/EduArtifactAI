import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Form

from app.schemas.ai_schemas import AIMinigameResponse
from app.services.ai_service import generate_minigame_from_text, generate_matching_game_from_text
from app.services.document_service import extract_text_from_file

logger = logging.getLogger(__name__)

# Khoi tao bo dieu huong API
router = APIRouter(prefix="/api/ai", tags=["AI Generation"])


@router.post("/generate", response_model=AIMinigameResponse)
async def generate_artifact(
    file: UploadFile = File(...),
    # Nhan them cac bien Form tu may chu Java gui sang (kem gia tri mac dinh an toan)
    num_questions: int = Form(5),
    time_per_question: int = Form(15),
    difficulty: str = Form("Trung bình"),
    language: str = Form("Tiếng Việt"),
    focus_area: str = Form("Tổng hợp kiến thức cốt lõi")
):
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
        return ai_result

    except ValueError as ve:
        logger.warning("Validation loi: %s", ve)
        raise HTTPException(status_code=400, detail=str(ve))

    except Exception as e:
        logger.exception("Loi khi xu ly AI: %s", e)
        raise HTTPException(status_code=500, detail=f"Loi khi xu ly AI: {str(e)}")


@router.post("/generate/matching", response_model=AIMinigameResponse)
async def generate_matching_artifact(
    file: UploadFile = File(...),
    num_pairs: int = Form(6),
    difficulty: str = Form("Trung bình"),
    language: str = Form("Tiếng Việt"),
    focus_area: str = Form("Tổng hợp kiến thức cốt lõi")
):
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
        return ai_result

    except ValueError as ve:
        logger.warning("Validation loi: %s", ve)
        raise HTTPException(status_code=400, detail=str(ve))

    except Exception as e:
        logger.exception("Loi khi xu ly Matching Game AI: %s", e)
        raise HTTPException(status_code=500, detail=f"Loi khi xu ly AI: {str(e)}")
