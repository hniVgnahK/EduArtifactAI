"""Test router cho /speedquiz/regenerate va /matching/regenerate (form fields + parse JSON)."""
import json
import unittest
from typing import Any, Dict, List
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers.ai_router import _parse_existing_items, router
from app.schemas.ai_schemas import (
    AIQuestion,
    MatchingPair,
    MatchingPairRegenerateRequest,
    SpeedQuizRegenerateRequest,
)


def _question(n: int) -> Dict[str, Any]:
    return {
        "question": f"Cau hoi so {n}?",
        "options": ["A", "B", "C", "D"],
        "answer_index": 0,
    }


def _pair(n: int) -> Dict[str, Any]:
    return {"id": n, "term": f"term{n}", "definition": f"definition{n}"}


class ParseExistingItemsTests(unittest.TestCase):
    def test_raw_array(self) -> None:
        self.assertEqual(_parse_existing_items('[{"a":1}]', "questions"), [{"a": 1}])

    def test_wrapped_object(self) -> None:
        raw = json.dumps({"title": "t", "pairs": [_pair(1)]})
        self.assertEqual(_parse_existing_items(raw, "pairs"), [_pair(1)])

    def test_invalid_json_raises_value_error(self) -> None:
        with self.assertRaises(ValueError):
            _parse_existing_items("{not json", "questions")

    def test_missing_wrapper_key_raises_value_error(self) -> None:
        with self.assertRaises(ValueError):
            _parse_existing_items('{"other": []}', "questions")


class RegenerateRouterTests(unittest.TestCase):
    def setUp(self) -> None:
        app = FastAPI()
        app.include_router(router)
        self.client = TestClient(app)
        self.files = {"file": ("lecture.pptx", b"dummy", "application/octet-stream")}

    def _post_speedquiz(self, existing_json: str, index: int = 1) -> Any:
        return self.client.post(
            "/api/ai/speedquiz/regenerate",
            files=self.files,
            data={"question_index": str(index), "existing_questions_json": existing_json},
        )

    def _post_matching(self, existing_json: str, index: int = 1) -> Any:
        return self.client.post(
            "/api/ai/matching/regenerate",
            files=self.files,
            data={"pair_index": str(index), "existing_pairs_json": existing_json},
        )

    def test_speedquiz_accepts_raw_array_and_passes_existing_questions(self) -> None:
        questions: List[Dict[str, Any]] = [_question(1), _question(2), _question(3)]
        new_q = AIQuestion(**_question(9))
        with patch("app.routers.ai_router.extract_text_from_file", AsyncMock(return_value="noi dung")), \
                patch("app.routers.ai_router.regenerate_speedquiz_question", AsyncMock(return_value=new_q)) as mock_regen:
            response = self._post_speedquiz(json.dumps(questions))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["data"]["question"], "Cau hoi so 9?")
        request: SpeedQuizRegenerateRequest = mock_regen.call_args.args[1]
        self.assertEqual(len(request.existing_questions), 3)
        self.assertEqual(request.question_index, 1)

    def test_speedquiz_accepts_wrapped_object(self) -> None:
        wrapped = {"questions": [_question(1), _question(2)]}
        with patch("app.routers.ai_router.extract_text_from_file", AsyncMock(return_value="noi dung")), \
                patch("app.routers.ai_router.regenerate_speedquiz_question",
                      AsyncMock(return_value=AIQuestion(**_question(9)))) as mock_regen:
            response = self._post_speedquiz(json.dumps(wrapped))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mock_regen.call_args.args[1].existing_questions), 2)

    def test_speedquiz_invalid_json_returns_400(self) -> None:
        with patch("app.routers.ai_router.extract_text_from_file", AsyncMock(return_value="noi dung")):
            response = self._post_speedquiz("{not json")
        self.assertEqual(response.status_code, 400)

    def test_speedquiz_index_out_of_range_returns_400(self) -> None:
        with patch("app.routers.ai_router.extract_text_from_file", AsyncMock(return_value="noi dung")):
            response = self._post_speedquiz(json.dumps([_question(1)]), index=5)
        self.assertEqual(response.status_code, 400)

    def test_matching_accepts_wrapped_object_from_java(self) -> None:
        content = {
            "title": "Game",
            "artifactType": "MATCHING_PAIR",
            "time_limit_seconds": 60,
            "pairs": [_pair(1), _pair(2), _pair(3), _pair(4)],
        }
        new_pair = MatchingPair(**_pair(1))
        with patch("app.routers.ai_router.extract_text_from_file", AsyncMock(return_value="noi dung")), \
                patch("app.routers.ai_router.regenerate_matching_pair", AsyncMock(return_value=new_pair)) as mock_regen:
            response = self._post_matching(json.dumps(content), index=2)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["data"]["term"], "term1")
        request: MatchingPairRegenerateRequest = mock_regen.call_args.args[1]
        self.assertEqual(len(request.existing_pairs), 4)
        self.assertEqual(request.pair_index, 2)

    def test_matching_invalid_json_returns_400(self) -> None:
        with patch("app.routers.ai_router.extract_text_from_file", AsyncMock(return_value="noi dung")):
            response = self._post_matching("[[[")
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
