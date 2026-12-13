"""Bounded, page-labelled extraction without blocking the ASGI event loop."""
import asyncio
import io
import logging
from pathlib import Path
from zipfile import ZipFile

import pymupdf
from fastapi import UploadFile
from lxml import etree
from pptx import Presentation

logger = logging.getLogger(__name__)
MAX_PAGES = 50
MAX_BYTES = 50 * 1024 * 1024
MAX_WORD_EXPANDED = 100 * 1024 * 1024
MAX_WORD_XML = 20 * 1024 * 1024
WORD_PART_LENGTH = 4000
WORD_NAMESPACES = {
    "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "http://purl.oclc.org/ooxml/wordprocessingml/main",
}


class DocumentError(ValueError):
    pass


async def extract_text_from_file(file: UploadFile) -> str:
    """Read text from PDF, PPTX (including notes), or DOCX."""
    extension = Path(file.filename or "").suffix.lower()
    extractors = {".pdf": _extract_from_pdf, ".pptx": _extract_from_pptx, ".docx": _extract_from_docx}
    if extension not in extractors:
        raise DocumentError("Chỉ hỗ trợ PDF, PPTX và DOCX. Hãy lưu lại tệp .ppt hoặc .doc bằng định dạng mới.")
    content = await file.read(MAX_BYTES + 1)
    if not content or len(content) > MAX_BYTES:
        raise DocumentError("Tài liệu phải có dung lượng từ 1 byte đến 50 MB")
    logger.info("Extract document type=%s bytes=%d", extension, len(content))
    try:
        text = await asyncio.to_thread(extractors[extension], content)
    except DocumentError:
        raise
    except Exception as exc:
        logger.warning("Invalid document type=%s error=%s", extension, type(exc).__name__)
        raise DocumentError("Không đọc được tài liệu. Hãy kiểm tra định dạng hoặc tải tệp khác.") from exc
    if not text.strip():
        raise DocumentError("Tài liệu không có văn bản có thể trích xuất. Với bản scan, hãy nhận dạng chữ (OCR) trước khi tải lên.")
    return text


def _extract_from_pdf(content: bytes) -> str:
    with pymupdf.open(stream=content, filetype="pdf") as document:
        if document.is_encrypted:
            raise DocumentError("PDF có mật khẩu không được hỗ trợ")
        if len(document) > MAX_PAGES:
            raise DocumentError("Tài liệu vượt giới hạn 50 trang. Hãy chia nhỏ tài liệu.")
        pages = [(index + 1, page.get_text()) for index, page in enumerate(document)]
        return "\n".join(f"[PAGE {index}]\n{text}" for index, text in pages if text.strip())


def _extract_from_pptx(content: bytes) -> str:
    presentation = Presentation(io.BytesIO(content))
    if len(presentation.slides) > MAX_PAGES:
        raise DocumentError("Tài liệu vượt giới hạn 50 slide. Hãy chia nhỏ tài liệu.")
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


def _extract_from_docx(content: bytes) -> str:
    with ZipFile(io.BytesIO(content)) as archive:
        entries = archive.infolist()
        if len(entries) > 10000 or sum(entry.file_size for entry in entries) > MAX_WORD_EXPANDED:
            raise DocumentError("Tệp Word vượt giới hạn dung lượng giải nén. Hãy chia nhỏ tài liệu.")
        archive.getinfo("[Content_Types].xml")
        document = archive.getinfo("word/document.xml")
        if document.file_size > MAX_WORD_XML:
            raise DocumentError("Phần văn bản Word quá lớn. Hãy chia nhỏ tài liệu.")
        with archive.open(document) as stream:
            xml = stream.read(MAX_WORD_XML + 1)
        if len(xml) > MAX_WORD_XML:
            raise DocumentError("Phần văn bản Word quá lớn. Hãy chia nhỏ tài liệu.")

    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True)
    root = etree.fromstring(xml, parser)
    name = etree.QName(root)
    if name.localname != "document" or name.namespace not in WORD_NAMESPACES:
        raise DocumentError("Không đọc được cấu trúc của tệp Word.")
    namespace = f"{{{name.namespace}}}"
    body = root.find(namespace + "body")
    if root.getroottree().docinfo.doctype or body is None:
        raise DocumentError("Không đọc được cấu trúc của tệp Word.")

    # Word body traversal preserves the order of paragraphs and table cells.
    text = "\n".join(
        paragraph for node in body.iter(namespace + "p")
        if (paragraph := "".join(part.text or "" for part in node.iter(namespace + "t")).strip())
    )
    parts = []
    cursor = 0
    while cursor < len(text):
        if len(parts) >= MAX_PAGES:
            raise DocumentError("Tài liệu Word vượt giới hạn 50 phần. Hãy chia nhỏ tài liệu.")
        end = min(cursor + WORD_PART_LENGTH, len(text))
        if end < len(text) and not text[end].isspace():
            boundary = max(text.rfind(" ", cursor, end), text.rfind("\n", cursor, end))
            if boundary > cursor + WORD_PART_LENGTH // 2:
                end = boundary
        parts.append(f"[PAGE {len(parts) + 1}]\n{text[cursor:end].strip()}")
        cursor = end
        while cursor < len(text) and text[cursor].isspace():
            cursor += 1
    return "\n".join(parts)
