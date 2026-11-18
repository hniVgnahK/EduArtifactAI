"""Regression coverage for extraction limits, structured output and public envelopes."""
import io
import json
import unittest
from zipfile import ZIP_DEFLATED, ZipFile
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pymupdf
from fastapi import UploadFile
from fastapi.testclient import TestClient
from google.genai import errors
from httpx import ReadTimeout
from pptx import Presentation
from app.main import app
from app.services.document_service import extract_text_from_file
from app.services.ai_service import generate_minigame_from_text, generate_matching_game_from_text
from app.services.ai_service import _provider_schema
from app.schemas.contracts import QuizGeneration
from app.schemas.ai_schemas import SpeedQuizRegenerateRequest


def word_document(body: str) -> bytes:
    output = io.BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", "<Types/>")
        archive.writestr("word/document.xml",
                         '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                         f"<w:body>{body}</w:body></w:document>")
    return output.getvalue()


class FakeModels:
    def __init__(self, payload: dict[str, object]) -> None:
        self.payload = payload
        self.config: object | None = None

    async def generate_content(self, **kwargs: object) -> object:
        self.config = kwargs["config"]
        return type("Response", (), {"text": json.dumps(self.payload)})()


class ExtractionTests(unittest.IsolatedAsyncioTestCase):
    async def test_reads_every_page_including_page_fifty(self) -> None:
        for count in (1, 20, 30, 50):
            with self.subTest(count=count), pymupdf.open() as document:
                for page in range(count):
                    document.new_page().insert_text((40, 40), f"Slide content {page + 1}")
                upload = UploadFile(filename="lecture.pdf", file=io.BytesIO(document.tobytes()))
                text = await extract_text_from_file(upload)
                self.assertIn(f"[PAGE {count}]", text)
                self.assertIn(f"Slide content {count}", text)

    async def test_rejects_over_limit_instead_of_truncating(self) -> None:
        with pymupdf.open() as document:
            for _ in range(51):
                document.new_page().insert_text((40, 40), "Network protocols")
            with self.assertRaisesRegex(ValueError, "50"):
                await extract_text_from_file(UploadFile(filename="lecture.pdf", file=io.BytesIO(document.tobytes())))

    async def test_powerpoint_notes_are_extracted(self) -> None:
        presentation = Presentation()
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        slide.notes_slide.notes_text_frame.text = "Special concept only in speaker notes"
        output = io.BytesIO()
        presentation.save(output)
        text = await extract_text_from_file(UploadFile(filename="lecture.pptx", file=io.BytesIO(output.getvalue())))
        self.assertIn("Special concept only in speaker notes", text)

    async def test_rejects_corrupt_file_and_old_powerpoint(self) -> None:
        for filename in ("bad.pdf", "old.ppt", "bad.docx"):
            with self.assertRaises(ValueError):
                await extract_text_from_file(UploadFile(filename=filename, file=io.BytesIO(b"invalid")))

    async def test_word_keeps_paragraphs_and_tables_in_order(self) -> None:
        content = word_document("<w:p><w:r><w:t>Trước bảng</w:t></w:r></w:p>"
                                "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Nội dung bảng</w:t></w:r></w:p></w:tc></w:tr></w:tbl>"
                                "<w:p><w:r><w:t>Sau bảng</w:t></w:r></w:p>")
        extracted = await extract_text_from_file(UploadFile(filename="lesson.DOCX", file=io.BytesIO(content)))
        self.assertEqual("[PAGE 1]\nTrước bảng\nNội dung bảng\nSau bảng", extracted)

    async def test_word_rejects_empty_text_and_both_expansion_limits(self) -> None:
        with self.assertRaisesRegex(ValueError, "không có văn bản"):
            await extract_text_from_file(UploadFile(filename="empty.docx", file=io.BytesIO(word_document("<w:p/>"))))
        content = word_document("<w:p><w:r><w:t>" + "a" * 4001 + "</w:t></w:r></w:p>")
        for setting, limit, message in (("MAX_WORD_EXPANDED", 4000, "giải nén"), ("MAX_PAGES", 1, "50 phần")):
            with self.subTest(setting=setting), patch("app.services.document_service." + setting, limit):
                with self.assertRaisesRegex(ValueError, message):
                    await extract_text_from_file(UploadFile(filename="long.docx", file=io.BytesIO(content)))


class StructuredGenerationTests(unittest.IsolatedAsyncioTestCase):
    def test_provider_schema_keeps_structure_without_complex_numeric_bounds(self) -> None:
        schema = _provider_schema(QuizGeneration)
        question = schema["properties"]["questions"]["items"]
        self.assertIn("options", question["properties"])
        self.assertIn("answer_index", question["required"])
        self.assertNotIn("maximum", question["properties"]["answer_index"])

    def test_only_the_selected_draft_question_may_be_empty(self) -> None:
        request = SpeedQuizRegenerateRequest(question_index=0, existing_questions=[{"question": "", "options": [], "answer_index": 0}])
        self.assertEqual(0, request.question_index)
        with self.assertRaises(ValueError):
            SpeedQuizRegenerateRequest(question_index=0, existing_questions=[{"question": "", "options": []}, {"question": "", "options": []}])

    async def test_generation_uses_schema_and_preserves_config_and_sources(self) -> None:
        models = FakeModels({"title": "Quiz", "questions": [{"question": "What is TCP?", "options": ["Reliable", "Disk", "CPU", "GPU"], "answer_index": 0, "source_refs": [30], "cognitive_level": "understanding"}]})
        client = type("Client", (), {"aio": type("Aio", (), {"models": models})()})()
        with patch("app.services.ai_service._get_client", return_value=client):
            response = await generate_minigame_from_text("[PAGE 30]\nTCP is reliable", 1, 42, "Trung bình", "Tiếng Việt", "Protocols")
        content = json.loads(response["contentJson"])
        self.assertEqual(42, content["timePerQuestion"])
        self.assertEqual([30], content["questions"][0]["source_refs"])
        self.assertEqual("medium", content["difficulty"])
        self.assertIsNotNone(models.config.response_schema)

    async def test_duplicate_ids_are_not_accepted_from_ai(self) -> None:
        models = FakeModels({"title": "Pairs", "pairs": [{"id": 1, "term": "TCP", "definition": "Reliable"}, {"id": 1, "term": "UDP", "definition": "Datagram"}]})
        client = type("Client", (), {"aio": type("Aio", (), {"models": models})()})()
        with patch("app.services.ai_service._get_client", return_value=client), self.assertRaises(ValueError):
            await generate_matching_game_from_text("Network protocols", 2, "easy", "en", "Networking")


class EnvelopeTests(unittest.TestCase):
    def test_word_generation_and_regeneration_share_extraction(self) -> None:
        content = word_document("<w:p><w:r><w:t>TCP offers reliable delivery.</w:t></w:r></w:p>")
        old = {"question": "Old question", "options": ["A", "B", "C", "D"], "answer_index": 0}
        item = {"question": "What does TCP offer?", "options": ["Reliability", "GPU", "Disk", "DNS"],
                "answer_index": 0, "source_refs": [1], "cognitive_level": "understanding"}
        models = FakeModels({"title": "Protocols", "questions": [item]})
        ai_client = SimpleNamespace(aio=SimpleNamespace(models=models))
        with TestClient(app) as client, patch("app.services.ai_service._get_client", return_value=ai_client):
            generated = client.post("/api/ai/generate", data={"num_questions": 1}, files={"file": ("lecture.docx", content)})
            self.assertEqual(200, generated.status_code)
            models.payload = item
            regenerated = client.post("/api/ai/speedquiz/regenerate",
                data={"question_index": 0, "existing_questions_json": json.dumps([old])},
                files={"file": ("lecture.docx", content)})
            self.assertEqual(200, regenerated.status_code)
            self.assertEqual([1], regenerated.json()["data"]["source_refs"])
            broken = client.post("/api/ai/generate", files={"file": ("bad.docx", b"invalid")})
            self.assertEqual(400, broken.status_code)
            self.assertEqual("true", broken.headers["X-Document-Error"])

    def test_gemini_failures_reach_generation_and_regeneration_clients(self) -> None:
        old_question = {"question": "What is UDP?", "options": ["A", "B", "C", "D"], "answer_index": 0}
        cases = [
            ("/api/ai/generate", {}, errors.ServerError(503, {"message": "internal detail"}), 503, "quá tải"),
            ("/api/ai/generate", {}, errors.ClientError(429, {"message": "internal detail"}), 429, "giới hạn"),
            ("/api/ai/speedquiz/regenerate", {"question_index": 0, "existing_questions_json": json.dumps([old_question])},
             ReadTimeout("internal detail"), 504, "quá nhiều thời gian"),
        ]
        with TestClient(app) as client, patch("app.routers.ai_router.extract_text_from_file", return_value="[PAGE 1]\nTCP and UDP"):
            for endpoint, form, error, status, message in cases:
                with self.subTest(status=status, endpoint=endpoint):
                    generate = AsyncMock(side_effect=error)
                    ai_client = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=generate)))
                    with patch("app.services.ai_service._get_client", return_value=ai_client):
                        response = client.post(endpoint, data=form, files={"file": ("lecture.pdf", b"PDF")})
                    self.assertEqual(status, response.status_code)
                    self.assertEqual(2, generate.await_count)
                    self.assertFalse(response.json()["success"])
                    self.assertIn(message, response.json()["message"])
                    self.assertNotIn("internal detail", response.json()["message"])

    def test_matching_route_accepts_title_from_response_envelope(self) -> None:
        models = FakeModels({
            "title": "Network protocols",
            "pairs": [
                {"id": 1, "term": "TCP", "definition": "Reliable delivery", "source_refs": [1]},
                {"id": 2, "term": "UDP", "definition": "Connectionless datagrams", "source_refs": [1]},
            ],
        })
        ai_client = type("Client", (), {"aio": type("Aio", (), {"models": models})()})()
        with pymupdf.open() as document:
            document.new_page().insert_text((40, 40), "TCP is reliable. UDP sends datagrams.")
            lecture = document.tobytes()

        with TestClient(app) as client, patch("app.services.ai_service._get_client", return_value=ai_client):
            response = client.post(
                "/api/ai/generate/matching",
                data={"num_pairs": 2},
                files={"file": ("lecture.pdf", lecture, "application/pdf")},
            )

        self.assertEqual(200, response.status_code)
        data = response.json()["data"]
        self.assertEqual("Network protocols", data["title"])
        self.assertEqual(["TCP", "UDP"], [pair["term"] for pair in json.loads(data["contentJson"])["pairs"]])

    def test_health_and_errors_share_the_same_envelope(self) -> None:
        with TestClient(app) as client:
            for response in (client.get("/"), client.get("/does-not-exist"), client.post("/api/ai/generate")):
                self.assertEqual({"success", "message", "data", "timestamp"}, set(response.json()))
            self.assertFalse(client.get("/does-not-exist").json()["success"])
