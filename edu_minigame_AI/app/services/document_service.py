"""Bounded, page-labelled extraction without blocking the ASGI event loop."""
import asyncio
import io
import logging
from pathlib import Path

import pymupdf
from fastapi import UploadFile
from pptx import Presentation

logger = logging.getLogger(__name__)
MAX_PAGES = 50
MAX_BYTES = 50 * 1024 * 1024


async def extract_text_from_file(file: UploadFile) -> str:
    """Read PDF/PPTX including notes; reject unsupported or oversized documents."""
    extension = Path(file.filename or "").suffix.lower()
    if extension not in {".pdf", ".pptx"}:
        raise ValueError("Chỉ hỗ trợ PDF và PPTX, không hỗ trợ PPT cũ hoặc OCR")
    content = await file.read(MAX_BYTES + 1)
    if not content or len(content) > MAX_BYTES:
        raise ValueError("Tài liệu phải có dung lượng từ 1 byte đến 50 MB")
    logger.info("Extract document type=%s bytes=%d", extension, len(content))
    try:
        text = await asyncio.to_thread(_extract_from_pdf if extension == ".pdf" else _extract_from_pptx, content)
    except ValueError:
        raise
    except Exception as exc:
        logger.warning("Invalid document type=%s error=%s", extension, type(exc).__name__)
        raise ValueError("Không đọc được tài liệu. Hãy kiểm tra định dạng hoặc tải file khác.") from exc
    if not text.strip():
        raise ValueError("Tài liệu không có văn bản có thể trích xuất; chưa hỗ trợ OCR")
    return text


def _extract_from_pdf(content: bytes) -> str:
    with pymupdf.open(stream=content, filetype="pdf") as document:
        if document.is_encrypted:
            raise ValueError("PDF có mật khẩu không được hỗ trợ")
        if len(document) > MAX_PAGES:
            raise ValueError("Tài liệu vượt giới hạn 50 trang; hãy chia nhỏ tài liệu")
        pages = [(index + 1, page.get_text()) for index, page in enumerate(document)]
        return "\n".join(f"[PAGE {index}]\n{text}" for index, text in pages if text.strip())


def _extract_from_pptx(content: bytes) -> str:
    presentation = Presentation(io.BytesIO(content))
    if len(presentation.slides) > MAX_PAGES:
        raise ValueError("Tài liệu vượt giới hạn 50 slide; hãy chia nhỏ tài liệu")
    parts: list[str] = []
    for index, slide in enumerate(presentation.slides, 1):
        texts = [shape.text for shape in slide.shapes if shape.has_text_frame]
        if slide.has_notes_slide:
            notes = slide.notes_slide.notes_text_frame
            if notes is not None:
                texts.append(notes.text)
        text = "\n".join(texts)
        if text.strip():
            parts.append(f"[PAGE {index}]\n{text}")
    return "\n".join(parts)
