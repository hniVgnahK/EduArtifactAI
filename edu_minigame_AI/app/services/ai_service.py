import logging
import os
import re
import json
from google import genai
from google.genai import types

from app.schemas.ai_schemas import AIMinigameResponse, AIQuestion, AIMatchingGameResponse, MatchingPair

logger = logging.getLogger(__name__)

# Khoi tao Client theo chuan SDK moi (lazy load de tranh loi import khi test)
_client: genai.Client | None = None


def _get_client() -> genai.Client:
    """Lazy load Gemini client de tranh loi khi test don vi khong can API."""
    global _client
    if _client is None:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY chua duoc set trong bien moi truong")
        _client = genai.Client(api_key=api_key)
    return _client


async def generate_minigame_from_text(
    text: str, num_questions: int, time_per_question: int,
    difficulty: str, language: str, focus_area: str
) -> dict:
    """
    Sinh Speed Quiz (SPEED_QUIZ) tu van ban bai giang.
    Tra ve dict tuong thich voi AiGameResponse.java:
        {"title", "artifactType", "contentJson"}
    """
    prompt = f"""
    Ban la mot chuyen gia thiet ke chuong trinh giang day va tao tro choi giao duc xuat sac.
    Hay doc ky noi dung bai giang duoi day va tao ra mot tro choi trac nghiem nhanh (Speed Quiz).

    YEU CAU CAU HINH:
    - So luong cau hoi: Chinh xac {num_questions} cau.
    - Muc do kho: {difficulty}. (Hay dieu chinh tu vung va do nhieu cua dap an cho phu hop).
    - Ngon ngu dau ra: {language}.
    - Trong tam kien thuc: {focus_area}.
    - Thoi gian moi cau: {time_per_question} giay. (RAT QUAN TRONG: Hay tinh chinh do dai cua cau hoi va dap an sao cho nguoi choi co the doc va hieu kip trong gioi han thoi gian nay).

    YEU CAU BAT BUOC:
    1. Moi cau hoi phai co chinh xac 4 lua chon (options).
    2. Chi dinh dung chi so cua cau tra loi dung (answer_index tu 0 den 3).
    3. TRA VE KET QUA DUOI DANG CHUOI JSON THEO DUNG CAU TRUC MAU SAU (Khong them bat ky van ban giai thich nao khac):
    {{
        "title": "Tieu de tro choi",
        "questions": [
            {{
                "question": "Noi dung cau hoi?",
                "options": ["Lua chon 1", "Lua chon 2", "Lua chon 3", "Lua chon 4"],
                "answer_index": 0
            }}
        ]
    }}

    NOI DUNG BAI GIANG:
    {text}
    """

    logger.info(
        "Bat dau goi Gemini - num_questions=%d, difficulty=%s, language=%s, do dai text=%d ky tu",
        num_questions, difficulty, language, len(text),
    )

    try:
        # Dung client.aio de goi API bat dong bo
        response = await _get_client().aio.models.generate_content(
            model='gemini-3.6-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7
            )
        )

        raw_text = response.text
        logger.debug("Raw AI response (first 200 chars): %s", raw_text[:200])

        # Lam sach chuoi: Cat bo cac the markdown ```json neu AI lo them vao
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()

        ai_result = json.loads(raw_text.strip())

        # Validate danh sach cau hoi qua Pydantic (Pydantic se nem ValidationError neu loi)
        questions_data = ai_result.get("questions", [])
        validated_questions = [AIQuestion(**q) for q in questions_data]
        logger.info("Gemini tra ve %d cau hoi hop le", len(validated_questions))

        # Validate toan bo response qua Pydantic model
        # Wrap questions trong object {questions: [...]} de nhat quan voi Matching Pair
        response_model = AIMinigameResponse(
            title=ai_result.get("title", "Speed Quiz"),
            artifactType="SPEED_QUIZ",
            contentJson=json.dumps(
                {"questions": [q.model_dump() for q in validated_questions]}, ensure_ascii=False
            ),
        )
        return response_model.model_dump()

    except Exception as e:
        logger.exception("Loi khi xu ly AI: %s", e)
        raise Exception(f"Loi khi xu ly AI: {e}") from e


async def generate_matching_game_from_text(
    text: str, num_pairs: int, difficulty: str, language: str, focus_area: str
) -> dict:
    """
    Sinh Matching Game (MATCHING_PAIR) tu van ban bai giang.
    Tra ve dict tuong thich voi AiGameResponse.java:
        {"title", "artifactType", "contentJson"}

    Moi cap ghep gom: id, term (thuat ngu), definition (dinh nghia).
    """
    prompt = f"""
    Ban la mot chuyen gia thiet ke chuong trinh giang day va tao tro choi giao duc xuat sac.
    Hay doc ky noi dung bai giang duoi day va tao ra mot tro choi ghep cap (Matching Game).

    Tro choi nay yeu cau nguoi choi ghep cac the thuat ngu (Term) voi dinh nghia (Definition) tuong ung.

    YEU CAU CAU HINH:
    - So luong cap ghep: Chinh xac {num_pairs} cap.
    - Muc do kho: {difficulty}.
    - Ngon ngu dau ra: {language}.
    - Trong tam kien thuc: {focus_area}.

    YEU CAU BAT BUOC:
    1. Moi cap ghep phai co: id, term (thuat ngu), definition (dinh nghia).
    2. Cac thuat ngu va dinh nghia phai la duy nhat, khong trung nhau.
    3. Dac biet chu y: cac dinh nghia phai chi tiet, day du, giai thich ro rang y nghia cua thuat ngu.
    4. TRA VE KET QUA DUOI DANG CHUOI JSON THEO DUNG CAU TRUC MAU SAU (Khong them bat ky van ban giai thich nao khac):
    {{
        "title": "Tieu de tro choi ghep cap",
        "time_limit_seconds": 60,
        "pairs": [
            {{
                "id": 1,
                "term": "Thuật ngữ 1",
                "definition": "Định nghĩa đầy đủ của thuật ngữ 1"
            }},
            {{
                "id": 2,
                "term": "Thuật ngữ 2",
                "definition": "Định nghĩa đầy đủ của thuật ngữ 2"
            }}
        ]
    }}

    NOI DUNG BAI GIANG:
    {text}
    """

    logger.info(
        "Bat dau goi Gemini cho Matching Game - num_pairs=%d, difficulty=%s, language=%s, do dai text=%d ky tu",
        num_pairs, difficulty, language, len(text),
    )

    try:
        response = await _get_client().aio.models.generate_content(
            model='gemini-3.6-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7
            )
        )

        raw_text = response.text
        logger.debug("Raw AI response for Matching Game (first 200 chars): %s", raw_text[:200])

        # Lam sach chuoi: cat bo cac the markdown neu AI lo them vao
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()

        ai_result = json.loads(raw_text.strip())

        # Validate pairs qua Pydantic
        pairs_data = ai_result.get("pairs", [])
        validated_pairs = [MatchingPair(**p) for p in pairs_data]
        logger.info("Gemini tra ve %d cap ghep hop le", len(validated_pairs))

        # Chuyen thanh chuoi JSON de luu vao contentJson
        content_json = json.dumps({
            "title": ai_result.get("title", "Matching Game"),
            "time_limit_seconds": ai_result.get("time_limit_seconds", 60),
            "pairs": [p.model_dump() for p in validated_pairs]
        }, ensure_ascii=False)

        # Tra ve format tuong thich voi Java AiGameResponse
        return {
            "title": ai_result.get("title", "Matching Game"),
            "artifactType": "MATCHING_PAIR",
            "contentJson": content_json
        }

    except Exception as e:
        logger.exception("Loi khi xu ly Matching Game AI: %s", e)
        raise Exception(f"Loi khi xu ly Matching Game AI: {e}") from e
