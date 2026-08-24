import os
import json
import re           # Import thư viện xử lý chuỗi Regex
import traceback    # Import thư viện in chi tiết lỗi
from google import genai
from google.genai import types

# Khởi tạo Client theo chuẩn SDK mới
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

async def generate_minigame_from_text(
    text: str, num_questions: int, time_per_question: int,
    difficulty: str, language: str, focus_area: str
) -> dict:
    
    prompt = f"""
    Bạn là một chuyên gia thiết kế chương trình giảng dạy và tạo trò chơi giáo dục xuất sắc.
    Hãy đọc kỹ nội dung bài giảng dưới đây và tạo ra một trò chơi trắc nghiệm nhanh (Speed Quiz).
    
    YÊU CẦU CẤU HÌNH:
    - Số lượng câu hỏi: Chính xác {num_questions} câu.
    - Mức độ khó: {difficulty}. (Hãy điều chỉnh từ vựng và độ nhiễu của đáp án cho phù hợp).
    - Ngôn ngữ đầu ra: {language}.
    - Trọng tâm kiến thức: {focus_area}.
    - Thời gian mỗi câu: {time_per_question} giây. (RẤT QUAN TRỌNG: Hãy tinh chỉnh độ dài của câu hỏi và đáp án sao cho người chơi có thể đọc và hiểu kịp trong giới hạn thời gian này).
    
    YÊU CẦU BẮT BUỘC:
    1. Mỗi câu hỏi phải có chính xác 4 lựa chọn (options).
    2. Chỉ định đúng chỉ số của câu trả lời đúng (answer_index từ 0 đến 3).
    3. TRẢ VỀ KẾT QUẢ DƯỚI DẠNG CHUỖI JSON THEO ĐÚNG CẤU TRÚC MẪU SAU (Không thêm bất kỳ văn bản giải thích nào khác):
    {{
        "title": "Tiêu đề trò chơi",
        "questions": [
            {{
                "question": "Nội dung câu hỏi?",
                "options": ["Lựa chọn 1", "Lựa chọn 2", "Lựa chọn 3", "Lựa chọn 4"],
                "answer_index": 0
            }}
        ]
    }}
    
    NỘI DUNG BÀI GIẢNG:
    {text}
    """

    try:
        # 1. Dùng client.aio để gọi API bất đồng bộ chuẩn xác
        response = await client.aio.models.generate_content(
            model='gemini-3.6-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7 
            )
        )
        
        raw_text = response.text
        
        # 2. Làm sạch chuỗi: Cắt bỏ các thẻ markdown ```json nếu AI lỡ thêm vào
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()
            
        # 3. Phân tích chuỗi JSON an toàn
        ai_result = json.loads(raw_text.strip())
        
        final_response = {
            "title": ai_result.get("title", "Speed Quiz"),
            "artifactType": "SPEED_QUIZ",
            "contentJson": json.dumps(ai_result.get("questions", []), ensure_ascii=False)
        }
        
        return final_response
        
    except Exception as e:
        # In toàn bộ chi tiết lỗi ra Terminal để chúng ta dễ dàng bắt bệnh
        traceback.print_exc()
        raise Exception(f"Lỗi khi xử lý AI: {str(e)}")