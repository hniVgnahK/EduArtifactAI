import unittest
from unittest.mock import patch

from pydantic import ValidationError

from app.schemas.ai_schemas import CrosswordRegenerateRequest, CrosswordRebuildRequest
from app.services.ai_service import rebuild_crossword_preview, regenerate_crossword_preview


class _FakeResponse:
    text = '{"answer":"NODE","clue":"Moi truong chay JavaScript phia may chu"}'


class _FakeModels:
    async def generate_content(self, **_: object) -> _FakeResponse:
        return _FakeResponse()


class _FakeClient:
    def __init__(self) -> None:
        self.aio = type("Aio", (), {"models": _FakeModels()})()


class CrosswordHitlTests(unittest.IsolatedAsyncioTestCase):
    def test_normalizes_answers_and_preserves_entry_order(self) -> None:
        request = CrosswordRebuildRequest(
            size=10,
            entries=[
                {"answer": " python ", "clue": "Ngon ngu lap trinh pho bien"},
                {"answer": "to an", "clue": "Mon hoc nghien cuu cac con so"},
            ],
        )
        preview = rebuild_crossword_preview(request)
        self.assertEqual([clue.answer for clue in preview.clues], ["PYTHON", "TOAN"])

    def test_rejects_duplicate_answers(self) -> None:
        with self.assertRaises(ValidationError):
            CrosswordRebuildRequest(
                size=10,
                entries=[
                    {"answer": "PYTHON", "clue": "Ngon ngu lap trinh pho bien"},
                    {"answer": "python", "clue": "Dap an bi trung sau chuan hoa"},
                ],
            )

    def test_strict_rebuild_rejects_unplaceable_word(self) -> None:
        request = CrosswordRebuildRequest(
            size=10,
            entries=[
                {"answer": "ABCDEFGHIJKL", "clue": "Dap an dai hon kich thuoc luoi"},
                {"answer": "TOAN", "clue": "Mon hoc nghien cuu cac con so"},
            ],
        )
        with self.assertRaisesRegex(ValueError, "Khong the dat tat ca"):
            rebuild_crossword_preview(request)

    async def test_regenerate_replaces_one_entry_and_rebuilds_preview(self) -> None:
        request = CrosswordRegenerateRequest(
            size=10,
            entry_index=0,
            entries=[
                {"answer": "PYTHON", "clue": "Ngon ngu lap trinh pho bien"},
                {"answer": "TOAN", "clue": "Mon hoc nghien cuu cac con so"},
            ],
        )
        with patch("app.services.ai_service._get_client", return_value=_FakeClient()):
            preview = await regenerate_crossword_preview("Noi dung bai giang", request)

        self.assertEqual([clue.answer for clue in preview.clues], ["NODE", "TOAN"])

    async def test_regenerate_allows_selected_entry_to_be_empty(self) -> None:
        request = CrosswordRegenerateRequest(
            size=10,
            entry_index=0,
            entries=[
                {"answer": "", "clue": ""},
                {"answer": "TOAN", "clue": "Mon hoc nghien cuu cac con so"},
            ],
        )
        with patch("app.services.ai_service._get_client", return_value=_FakeClient()):
            preview = await regenerate_crossword_preview("Noi dung bai giang", request)

        self.assertEqual([clue.answer for clue in preview.clues], ["NODE", "TOAN"])
