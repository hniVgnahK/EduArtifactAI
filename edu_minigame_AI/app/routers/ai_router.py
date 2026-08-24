from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from app.services.document_service import extract_text_from_file
from app.services.ai_service import generate_minigame_from_text

# Khởi tạo bộ điều hướng API
router = APIRouter(prefix="/api/ai", tags=["AI Generation"])

@router.post("/generate")
async def generate_artifact(
    file: UploadFile = File(...),
    # Nhận thêm các biến Form từ máy chủ Java gửi sang (kèm giá trị mặc định an toàn)
    num_questions: int = Form(5),
    time_per_question: int = Form(15),
    difficulty: str = Form("Trung bình"),
    language: str = Form("Tiếng Việt"),
    focus_area: str = Form("Tổng hợp kiến thức cốt lõi")
):
    """
    API nhận file bài giảng và các cấu hình tùy chọn để tạo trò chơi trắc nghiệm.
    """
    try:
        # 1. Bóc tách chữ
        text_content = await extract_text_from_file(file)
        
        if not text_content or text_content.isspace():
            raise ValueError("Không thể trích xuất văn bản. Hãy đảm bảo file có chứa chữ.")
            
        # 2. Gửi văn bản và các tùy chọn cấu hình cho Gemini AI
        ai_result = await generate_minigame_from_text(
            text=text_content,
            num_questions=num_questions,
            time_per_question=time_per_question,
            difficulty=difficulty,
            language=language,
            focus_area=focus_area
        )
        
        # 3. Trả kết quả JSON
        return ai_result

    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi khi xử lý AI: {str(e)}")