import logging
import os
import re
import json
from google import genai
from google.genai import types

from app.schemas.ai_schemas import (
    AIMinigameResponse,
    AIQuestion,
    AIMatchingGameResponse,
    MatchingPair,
    AICrosswordResponse,
    CrosswordDraftEntry,
    CrosswordPreviewData,
    CrosswordRegenerateRequest,
    CrosswordRebuildRequest,
    SpeedQuizRegenerateRequest,
    MatchingPairRegenerateRequest,
)
from app.services.crossword_algorithm import generate_crossword_grid, generate_crossword_grid_strict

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


async def generate_crossword_from_text(
    text: str, grid_size: int, difficulty: str, language: str, focus_area: str
) -> dict:
    """
    Sinh Crossword Game tu van ban bai giang.
    Tra ve dict tuong thich voi AiGameResponse.java:
        {"title", "artifactType", "contentJson"}
    
    Args:
        text: Noi dung bai giang
        grid_size: Kich thuoc luoi (10, 12, 15)
        difficulty: Muc do kho
        language: Ngon ngu
        focus_area: Trong tam kien thuc
    
    Returns:
        dict voi cau truc AiGameResponse
    """
    # Tinh so tu dua tren grid size
    num_words_map = {
        10: 8,   # Grid 10x10 -> 8 tu
        12: 10,  # Grid 12x12 -> 10 tu
        15: 12   # Grid 15x15 -> 12 tu
    }
    num_words = num_words_map.get(grid_size, 10)
    
    prompt = f"""
    Ban la mot chuyen gia thiet ke chuong trinh giang day va tao tro choi giao duc xuat sac.
    Hay doc ky noi dung bai giang duoi day va tao ra mot tro choi o chu (Crossword).

    YEU CAU CAU HINH:
    - So luong tu: Chinh xac {num_words} tu.
    - Muc do kho: {difficulty}. (Hay dieu chinh do dai va do phuc tap cua cac tu cho phu hop).
    - Ngon ngu dau ra: {language}.
    - Trong tam kien thuc: {focus_area}.
    - Do dai tu: Toi thieu 3 ky tu, toi da 12 ky tu.

    YEU CAU BAT BUOC:
    1. Moi tu phai co chinh xac 1 goi y (clue) mo ta ro rang.
    2. Cac tu khong duoc trung lap.
    3. Chi su dung chu cai, khong co dau cach, so, hoac ky tu dac biet trong tu.
    4. Goi y phai chi tiet, giup nguoi choi tim ra tu de dang.
    5. TRA VE KET QUA DUOI DANG CHUOI JSON THEO DUNG CAU TRUC MAU SAU (Khong them bat ky van ban giai thich nao khac):
    {{
        "title": "Tieu de Crossword",
        "words": [
            {{
                "word": "PYTHON",
                "clue": "Ngon ngu lap trinh duoc dat ten theo loai ran"
            }},
            {{
                "word": "DATABASE",
                "clue": "He thong luu tru du lieu co cau truc"
            }}
        ]
    }}

    NOI DUNG BAI GIANG:
    {text}
    """

    logger.info(
        "Bat dau goi Gemini cho Crossword - grid_size=%d, num_words=%d, difficulty=%s, language=%s",
        grid_size, num_words, difficulty, language,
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
        logger.debug("Raw AI response for Crossword (first 200 chars): %s", raw_text[:200])

        # Lam sach chuoi
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()

        ai_result = json.loads(raw_text.strip())

        # Extract words va clues
        words_data = ai_result.get("words", [])
        if len(words_data) < 2:
            raise ValueError(f"AI tra ve qua it tu: {len(words_data)}")
        
        # Chuyen thanh format (word, clue) tuples
        words_with_clues = [(w["word"].upper().replace(" ", ""), w["clue"]) for w in words_data]
        
        # Validate words chi chua chu cai
        for word, _ in words_with_clues:
            if not word.isalpha():
                raise ValueError(f"Tu '{word}' chua ky tu khong hop le")
        
        logger.info("Gemini tra ve %d tu hop le", len(words_with_clues))

        # Generate crossword grid bang algorithm
        crossword_grid = generate_crossword_grid(words_with_clues, grid_size)
        
        if crossword_grid is None:
            raise Exception("Khong the tao crossword grid tu cac tu AI tra ve")
        
        # Chuyen grid thanh cell list
        grid_cells = crossword_grid.to_cell_list()
        
        # Chuyen placements thanh clue list
        clues = []
        for placement in crossword_grid.placements:
            clues.append({
                "id": placement.number,
                "direction": placement.direction,
                "number": placement.number,
                "clue": placement.clue,
                "answer": placement.word,
                "start_row": placement.start_row,
                "start_col": placement.start_col
            })
        
        # Tao contentJson
        content_json = json.dumps({
            "size": grid_size,
            "grid": grid_cells,
            "clues": clues
        }, ensure_ascii=False)
        
        logger.info("Crossword generated: size=%d, cells=%d, clues=%d", 
                   grid_size, len(grid_cells), len(clues))

        # Tra ve format tuong thich voi Java AiGameResponse
        return {
            "title": ai_result.get("title", "Crossword Game"),
            "artifactType": "CROSSWORD",
            "contentJson": content_json
        }

    except Exception as e:
        logger.exception("Loi khi xu ly Crossword AI: %s", e)
        raise Exception(f"Loi khi xu ly Crossword AI: {e}") from e


def rebuild_crossword_preview(request: CrosswordRebuildRequest) -> CrosswordPreviewData:
    """Dung lai preview va tu choi neu bat ky dap an nao khong dat duoc."""
    words_with_clues = [(entry.answer, entry.clue) for entry in request.entries]
    grid = generate_crossword_grid_strict(words_with_clues, request.size)
    placement_by_answer = {placement.word: placement for placement in grid.placements}
    clues = []
    for entry in request.entries:
        placement = placement_by_answer[entry.answer]
        clues.append({
            "id": placement.number,
            "direction": placement.direction,
            "number": placement.number,
            "clue": placement.clue,
            "answer": placement.word,
            "start_row": placement.start_row,
            "start_col": placement.start_col,
        })
    return CrosswordPreviewData(
        size=request.size,
        grid=grid.to_cell_list(),
        clues=clues,
    )


async def regenerate_crossword_preview(
    text: str,
    request: CrosswordRegenerateRequest,
) -> CrosswordPreviewData:
    """Tao lai mot clue-answer va rebuild toan bo preview tu ban nhap hien tai."""
    existing_answers = [
        entry.answer for index, entry in enumerate(request.entries)
        if index != request.entry_index
    ]
    prompt = f"""
    Ban la chuyen gia tao tro choi o chu giao duc.
    Tu noi dung bai giang, hay tao CHINH XAC mot dap an va mot goi y moi.

    YEU CAU:
    - Muc do kho: {request.difficulty}.
    - Ngon ngu: {request.language}.
    - Trong tam bo sung: {request.question_context or 'Noi dung cot loi cua bai giang'}.
    - Dap an dai 3-12 chu cai, chi gom chu cai, khong dau cach, khong so, khong ky tu dac biet.
    - Khong trung cac dap an: {existing_answers}.
    - Goi y ro rang, toi thieu 5 ky tu.
    - Chi tra ve JSON: {{"answer": "DAPAN", "clue": "Noi dung goi y"}}.

    NOI DUNG BAI GIANG:
    {text}
    """
    logger.info(
        "Bat dau regenerate Crossword entry index=%d, size=%d",
        request.entry_index,
        request.size,
    )
    try:
        response = await _get_client().aio.models.generate_content(
            model="gemini-3.6-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7,
            ),
        )
        raw_text = response.text
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()
        regenerated = CrosswordDraftEntry(**json.loads(raw_text.strip()))
        if regenerated.answer in existing_answers:
            raise ValueError("AI tra ve dap an trung voi ban nhap hien tai")

        updated_entries = [
            regenerated if index == request.entry_index
            else CrosswordDraftEntry.model_validate(entry.model_dump())
            for index, entry in enumerate(request.entries)
        ]
        rebuild_request = CrosswordRebuildRequest(
            size=request.size,
            entries=updated_entries,
        )
        return rebuild_crossword_preview(rebuild_request)
    except Exception as exc:
        logger.exception("Loi regenerate Crossword entry: %s", exc)
        raise ValueError(f"Khong the regenerate Crossword: {exc}") from exc


async def regenerate_speedquiz_question(
    text: str,
    request: SpeedQuizRegenerateRequest,
) -> AIQuestion:
    """
    Regenerate 1 cau hoi Speed Quiz.
    
    Tao lai 1 cau hoi moi khong trung voi cac cau hoi hien co.
    Tra ve: AIQuestion object
    """
    existing_questions_text = "\n".join(
        [f"- {q.question}" for q in request.existing_questions]
    )
    
    prompt = f"""
    Ban la mot chuyen gia thiet ke chuong trinh giang day va tao tro choi giao duc xuat sac.
    Tu noi dung bai giang, hay tao CHINH XAC mot cau hoi trac nghiem moi cho tro choi Speed Quiz.

    YEU CAU:
    - Muc do kho: {request.difficulty}.
    - Ngon ngu: {request.language}.
    - Trong tam bo sung: {request.question_context or 'Noi dung cot loi cua bai giang'}.
    - Cau hoi KHONG duoc trung lap voi cac cau hoi hien co duoi day:
    {existing_questions_text}
    - Cau hoi phai co chinh xac 4 lua chon.
    - Dap an phai la dung va ro rang.
    - Thoi gian doc va suy nghi: Toi da 15 giay (do dai cau + cac lua chon phai vua phai).

    YEU CAU OUTPUT:
    - Chi tra ve JSON: {{"question": "Noi dung cau hoi?", "options": ["Lua chon 1", "Lua chon 2", "Lua chon 3", "Lua chon 4"], "answer_index": 0}}.
    - answer_index la chi so cua dap an dung (0-3).
    - Khong them bat ky van ban giai thich nao khac.

    NOI DUNG BAI GIANG:
    {text}
    """
    
    logger.info(
        "Bat dau regenerate Speed Quiz question - index=%d, existing=%d",
        request.question_index,
        len(request.existing_questions),
    )
    
    try:
        response = await _get_client().aio.models.generate_content(
            model="gemini-3.6-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7,
            ),
        )
        
        raw_text = response.text
        logger.debug("Raw AI response for Speed Quiz regenerate (first 200 chars): %s", raw_text[:200])
        
        # Lam sach chuoi: Cat bo cac the markdown neu AI lo them vao
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()
        
        regenerated_dict = json.loads(raw_text.strip())
        regenerated_question = AIQuestion(**regenerated_dict)
        
        logger.info("Speed Quiz question regenerated successfully: %s", regenerated_question.question[:50])
        return regenerated_question
        
    except Exception as exc:
        logger.exception("Loi regenerate Speed Quiz question: %s", exc)
        raise ValueError(f"Khong the regenerate Speed Quiz question: {exc}") from exc


async def regenerate_matching_pair(
    text: str,
    request: MatchingPairRegenerateRequest,
) -> MatchingPair:
    """
    Regenerate 1 cap tu Matching Pair.
    
    Tao lai 1 cap term-definition moi khong trung voi cac cap hien co.
    Tra ve: MatchingPair object
    """
    existing_terms = [p.term.lower() for p in request.existing_pairs]
    existing_definitions = [p.definition.lower() for p in request.existing_pairs]
    
    prompt = f"""
    Ban la mot chuyen gia thiet ke chuong trinh giang day va tao tro choi giao duc xuat sac.
    Tu noi dung bai giang, hay tao CHINH XAC mot cap ghep (term - definition) moi cho tro choi Matching Pair.

    YEU CAU:
    - Muc do kho: {request.difficulty}.
    - Ngon ngu: {request.language}.
    - Trong tam bo sung: {request.question_context or 'Noi dung cot loi cua bai giang'}.
    - Thuat ngu KHONG duoc trung lap voi cac thuat ngu hien co:
      {', '.join(existing_terms[:5])}
    - Dinh nghia KHONG duoc trung lap va PHAI KHAC biet voi cac dinh nghia hien co.
    - Dinh nghia PHAI chi tiet, day du, giai thich ro rang y nghia cua thuat ngu.
    - Cap ghep phai la duy nhat va khong co moi quan he voi cac cap khac.

    YEU CAU OUTPUT:
    - Chi tra ve JSON: {{"id": 1, "term": "Thuật ngữ mới", "definition": "Định nghĩa đầy đủ của thuật ngữ"}}.
    - id la 1 (chi la so hieu tam thoi, Java backend se cap nhat lai).
    - Khong them bat ky van ban giai thich nao khac.

    NOI DUNG BAI GIANG:
    {text}
    """
    
    logger.info(
        "Bat dau regenerate Matching Pair - index=%d, existing=%d",
        request.pair_index,
        len(request.existing_pairs),
    )
    
    try:
        response = await _get_client().aio.models.generate_content(
            model="gemini-3.6-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7,
            ),
        )
        
        raw_text = response.text
        logger.debug("Raw AI response for Matching Pair regenerate (first 200 chars): %s", raw_text[:200])
        
        # Lam sach chuoi: Cat bo cac the markdown neu AI lo them vao
        match = re.search(r"```(?:json)?(.*?)```", raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()
        
        regenerated_dict = json.loads(raw_text.strip())
        
        # Validate term va definition khong trung
        new_term = regenerated_dict.get("term", "").lower()
        new_definition = regenerated_dict.get("definition", "").lower()
        
        if new_term in existing_terms:
            raise ValueError(f"AI tra ve thuat ngu '{new_term}' trung voi ban nhap hien tai")
        if new_definition in existing_definitions:
            raise ValueError(f"AI tra ve dinh nghia trung voi ban nhap hien tai")
        
        regenerated_pair = MatchingPair(**regenerated_dict)
        
        logger.info("Matching Pair regenerated successfully: term=%s", regenerated_pair.term)
        return regenerated_pair
        
    except Exception as exc:
        logger.exception("Loi regenerate Matching Pair: %s", exc)
        raise ValueError(f"Khong the regenerate Matching Pair: {exc}") from exc
