"""Run preflight or measure live generation on a reproducible 30/50-page corpus."""
import argparse
import asyncio
import io
import json
import logging
import os
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotenv import load_dotenv
import pymupdf
from fastapi import UploadFile
from app.services.ai_service import _get_client, generate_minigame_from_text, generate_matching_game_from_text, generate_crossword_from_text
from app.services.document_service import extract_text_from_file

logger = logging.getLogger(__name__)
CORPUS = (
    "TCP is a connection-oriented protocol providing reliable ordered delivery. "
    "UDP is a connectionless datagram protocol. A ROUTER forwards packets between networks. "
    "A SERVER provides services to a CLIENT. A SOCKET is an endpoint for network communication. "
    "A PACKET carries a portion of network data. A NETWORK connects devices. "
    "PYTHON is a programming language often used to build network services. "
    "A DATABASE stores structured information. A CACHE stores frequently accessed data. "
    "A PROXY forwards requests to another server. HTTP transfers web resources. "
    "A PORT identifies a service on a host. DNS resolves names to addresses."
)


async def run(preflight: bool) -> dict[str, object]:
    """Only publish status codes and timings, never credentials or raw upstream errors."""
    report: dict[str, object] = {"model": os.getenv("GEMINI_MODEL", "gemini-3.6-flash"), "thinkingLevel": os.getenv("GEMINI_THINKING_LEVEL", "minimal"), "preflight": False, "measurements": []}
    try:
        await asyncio.wait_for(_get_client().aio.models.get(model=str(report["model"])), timeout=20)
        report["preflight"] = True
    except Exception as exc:
        report["blocker"] = {"type": type(exc).__name__, "code": getattr(exc, "code", None)}
        return report
    if preflight:
        return report
    measurements: list[dict[str, object]] = []
    for count in (30, 50):
        with pymupdf.open() as document:
            for index in range(count):
                page = document.new_page()
                page.insert_textbox((40, 40, 550, 780), f"Networking lecture page {index + 1}\n{CORPUS}")
            data = document.tobytes()
        started = time.monotonic()
        text = await extract_text_from_file(UploadFile(filename="networking.pdf", file=io.BytesIO(data)))
        extraction = time.monotonic() - started
        calls = {
            "SPEED_QUIZ": lambda: generate_minigame_from_text(text, 5, 15, "medium", "en", "Networking"),
            "MATCHING_PAIR": lambda: generate_matching_game_from_text(text, 6, "medium", "en", "Networking"),
            "CROSSWORD": lambda: generate_crossword_from_text(text, 10, "medium", "en", "Networking"),
        }
        for game, call in calls.items():
            started = time.monotonic()
            result: dict[str, object] = {"pages": count, "game": game, "extractionSeconds": round(extraction, 3)}
            try:
                await call()
                result["success"] = True
            except Exception as exc:
                result.update(success=False, errorType=type(exc).__name__, errorCode=getattr(exc, "code", None))
            result["generationSeconds"] = round(time.monotonic() - started, 3)
            result["totalSeconds"] = round(float(result["generationSeconds"]) + extraction, 3)
            result["within15Seconds"] = bool(result["success"]) and float(result["totalSeconds"]) <= 15
            measurements.append(result)
    report["measurements"] = measurements
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--preflight", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    logging.basicConfig(level=logging.WARNING)
    result = asyncio.run(run(args.preflight))
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    logger.warning("Benchmark preflight=%s measurements=%d blocker=%s", result["preflight"], len(result["measurements"]), result.get("blocker"))
