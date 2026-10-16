"""Unit tests cho regenerate functions - Speed Quiz va Matching Pair."""
import unittest
from unittest.mock import patch, MagicMock
from pydantic import ValidationError

from app.schemas.ai_schemas import (
    AIQuestion,
    MatchingPair,
    SpeedQuizRegenerateRequest,
    MatchingPairRegenerateRequest,
)
from app.services.ai_service import (
    regenerate_speedquiz_question,
    regenerate_matching_pair,
)


class _FakeResponse:
    """Mock response tu Gemini API."""
    def __init__(self, text: str):
        self.text = text


class _FakeModels:
    """Mock models object co method generate_content."""
    def __init__(self, response_text: str):
        self.response_text = response_text
    
    async def generate_content(self, **_: object) -> _FakeResponse:
        return _FakeResponse(self.response_text)


class _FakeClient:
    """Mock Gemini client."""
    def __init__(self, response_text: str):
        self.aio = type("Aio", (), {"models": _FakeModels(response_text)})()


class SpeedQuizRegenerateTests(unittest.IsolatedAsyncioTestCase):
    """Test cases cho regenerate Speed Quiz question."""

    def test_speedquiz_regenerate_request_validates_index(self) -> None:
        """Test phai reject question_index vuot qua danh sach."""
        existing_questions = [
            AIQuestion(
                question="Cau 1?",
                options=["A", "B", "C", "D"],
                answer_index=0,
            ),
        ]
        
        with self.assertRaises(ValueError):
            SpeedQuizRegenerateRequest(
                question_index=5,  # Vuot qua so cau hien co
                existing_questions=existing_questions,
            )

    def test_speedquiz_regenerate_request_accepts_valid_index(self) -> None:
        """Test accept valid question_index trong pham vi."""
        existing_questions = [
            AIQuestion(question="Cau 1?", options=["A", "B", "C", "D"], answer_index=0),
            AIQuestion(question="Cau 2?", options=["A", "B", "C", "D"], answer_index=1),
        ]
        
        request = SpeedQuizRegenerateRequest(
            question_index=0,
            existing_questions=existing_questions,
        )
        self.assertEqual(request.question_index, 0)

    async def test_regenerate_speedquiz_question_success(self) -> None:
        """Test regenerate tao cau hoi moi thanh cong."""
        existing_questions = [
            AIQuestion(
                question="What is Python?",
                options=["A language", "A snake", "A tool", "A library"],
                answer_index=0,
            ),
        ]
        
        response_text = '{"question":"What is Java?","options":["A language","A coffee","A tool","An island"],"answer_index":0}'
        
        request = SpeedQuizRegenerateRequest(
            question_index=0,
            existing_questions=existing_questions,
            difficulty="De",
            language="Tieng Anh",
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            question = await regenerate_speedquiz_question("Lecture text", request)
        
        self.assertEqual(question.question, "What is Java?")
        self.assertEqual(len(question.options), 4)
        self.assertEqual(question.answer_index, 0)

    async def test_regenerate_speedquiz_handles_markdown_json(self) -> None:
        """Test parse JSON wrap trong markdown code block."""
        existing_questions = [
            AIQuestion(question="Cau 1?", options=["A", "B", "C", "D"], answer_index=0),
        ]
        
        # Response co markdown wrapper
        response_text = '''```json
{"question":"Cau hoi moi?","options":["Tuy chon 1","Tuy chon 2","Tuy chon 3","Tuy chon 4"],"answer_index":2}
```'''
        
        request = SpeedQuizRegenerateRequest(
            question_index=0,
            existing_questions=existing_questions,
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            question = await regenerate_speedquiz_question("Noi dung bai giang", request)
        
        self.assertEqual(question.question, "Cau hoi moi?")
        self.assertEqual(question.answer_index, 2)

    async def test_regenerate_speedquiz_invalid_json_raises_error(self) -> None:
        """Test raise error khi Gemini tra ve JSON invalid."""
        existing_questions = [
            AIQuestion(question="Cau 1?", options=["A", "B", "C", "D"], answer_index=0),
        ]
        
        # Response JSON invalid
        response_text = '{"invalid": "json", "missing_required_fields": true}'
        
        request = SpeedQuizRegenerateRequest(
            question_index=0,
            existing_questions=existing_questions,
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            with self.assertRaises(ValueError):
                await regenerate_speedquiz_question("Noi dung bai giang", request)


class MatchingPairRegenerateTests(unittest.IsolatedAsyncioTestCase):
    """Test cases cho regenerate Matching Pair."""

    def test_matching_regenerate_request_validates_index(self) -> None:
        """Test phai reject pair_index vuot qua danh sach."""
        existing_pairs = [
            MatchingPair(id=1, term="Term 1", definition="Dinh nghia 1"),
        ]
        
        with self.assertRaises(ValueError):
            MatchingPairRegenerateRequest(
                pair_index=5,  # Vuot qua so cap hien co
                existing_pairs=existing_pairs,
            )

    def test_matching_regenerate_request_accepts_valid_index(self) -> None:
        """Test accept valid pair_index trong pham vi."""
        existing_pairs = [
            MatchingPair(id=1, term="Term 1", definition="Dinh nghia 1"),
            MatchingPair(id=2, term="Term 2", definition="Dinh nghia 2"),
        ]
        
        request = MatchingPairRegenerateRequest(
            pair_index=0,
            existing_pairs=existing_pairs,
        )
        self.assertEqual(request.pair_index, 0)

    async def test_regenerate_matching_pair_success(self) -> None:
        """Test regenerate tao cap tu moi thanh cong."""
        existing_pairs = [
            MatchingPair(id=1, term="Python", definition="Ngon ngu lap trinh"),
        ]
        
        response_text = '{"id":2,"term":"Java","definition":"Ngon ngu lap trinh huong doi tuong"}'
        
        request = MatchingPairRegenerateRequest(
            pair_index=0,
            existing_pairs=existing_pairs,
            difficulty="Trung binh",
            language="Tieng Viet",
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            pair = await regenerate_matching_pair("Lecture text", request)
        
        self.assertEqual(pair.term, "Java")
        self.assertIn("lap trinh", pair.definition)

    async def test_regenerate_matching_pair_handles_markdown(self) -> None:
        """Test parse JSON wrap trong markdown code block."""
        existing_pairs = [
            MatchingPair(id=1, term="AI", definition="Tri tue nhan tao"),
        ]
        
        # Response co markdown wrapper
        response_text = '''```json
{"id":2,"term":"ML","definition":"Hoc may - phan nhanh cua AI"}
```'''
        
        request = MatchingPairRegenerateRequest(
            pair_index=0,
            existing_pairs=existing_pairs,
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            pair = await regenerate_matching_pair("Noi dung bai giang", request)
        
        self.assertEqual(pair.term, "ML")
        self.assertIn("AI", pair.definition)

    async def test_regenerate_matching_rejects_duplicate_term(self) -> None:
        """Test reject neu term trung voi existing."""
        existing_pairs = [
            MatchingPair(id=1, term="Python", definition="Ngon ngu lap trinh"),
            MatchingPair(id=2, term="Java", definition="Ngon ngu khac"),
        ]
        
        # AI tra ve term trung voi existing
        response_text = '{"id":3,"term":"Python","definition":"Co so du lieu moi"}'
        
        request = MatchingPairRegenerateRequest(
            pair_index=0,
            existing_pairs=existing_pairs,
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            with self.assertRaises(ValueError) as ctx:
                await regenerate_matching_pair("Noi dung bai giang", request)
            
            self.assertIn("trung", str(ctx.exception).lower())

    async def test_regenerate_matching_invalid_json_raises_error(self) -> None:
        """Test raise error khi Gemini tra ve JSON invalid."""
        existing_pairs = [
            MatchingPair(id=1, term="Term 1", definition="Dinh nghia 1"),
        ]
        
        # Response JSON invalid
        response_text = '{"id":2,"term":"Term 2"}'  # Missing definition
        
        request = MatchingPairRegenerateRequest(
            pair_index=0,
            existing_pairs=existing_pairs,
        )
        
        with patch("app.services.ai_service._get_client", return_value=_FakeClient(response_text)):
            with self.assertRaises(ValueError):
                await regenerate_matching_pair("Noi dung bai giang", request)


if __name__ == "__main__":
    unittest.main()
