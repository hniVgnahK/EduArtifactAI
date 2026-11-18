from fastapi import FastAPI
from dotenv import load_dotenv
import os
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

# Tải các biến môi trường từ file .env
load_dotenv()

# Configure logging
LOG_DIR = Path("logs")
LOG_DIR.mkdir(exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        RotatingFileHandler(
            LOG_DIR / "app.log",
            maxBytes=10*1024*1024,  # 10MB
            backupCount=5
        )
    ]
)

logger = logging.getLogger(__name__)

from app.routers import ai_router

# Khởi tạo ứng dụng FastAPI
app = FastAPI(
    title="EduArtifact AI - Python Service",
    description="Dịch vụ AI xử lý bài giảng và sinh Minigame",
    version="1.0.0"
)

logger.info("FastAPI application starting...")
logger.info(f"Environment: {os.getenv('ENVIRONMENT', 'development')}")

app.include_router(ai_router.router)  # Đăng ký router cho các endpoint AI

from fastapi.exceptions import RequestValidationError
from fastapi import Request
from starlette.exceptions import HTTPException
from starlette.responses import Response
import asyncio
from typing import Callable, Awaitable
from fastapi.responses import JSONResponse
from app.schemas.contracts import ApiResponse, HealthData
from app.services.ai_service import GEMINI_TIMEOUT_MESSAGE, METRICS, GeminiRequestError
from app.services.document_service import DocumentError


@app.middleware("http")
async def bounded_request(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    """Cap the complete AI request, including extraction and retry time."""
    try:
        async with asyncio.timeout(120):
            return await call_next(request)
    except TimeoutError:
        return JSONResponse(status_code=504, content=ApiResponse(success=False, message=GEMINI_TIMEOUT_MESSAGE, data=None).model_dump())


@app.exception_handler(GeminiRequestError)
async def gemini_error(request: Request, exc: GeminiRequestError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content=ApiResponse(success=False, message=str(exc), data=None).model_dump())


@app.exception_handler(DocumentError)
async def document_error(request: Request, exc: DocumentError) -> JSONResponse:
    return JSONResponse(status_code=400, headers={"X-Document-Error": "true"},
                        content=ApiResponse(success=False, message=str(exc), data=None).model_dump())


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    """Keep error bodies identical to the Java API envelope."""
    return JSONResponse(status_code=exc.status_code, content=ApiResponse(success=False, message=str(exc.detail), data=None).model_dump())


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content=ApiResponse(success=False, message="Dữ liệu yêu cầu không hợp lệ", data=None).model_dump())


@app.exception_handler(Exception)
async def internal_error(request: Request, exc: Exception) -> JSONResponse:
    logger.error("Request failed path=%s type=%s", request.url.path, type(exc).__name__)
    return JSONResponse(status_code=500, content=ApiResponse(success=False, message="Dịch vụ AI gặp lỗi", data=None).model_dump())


@app.get("/", response_model=ApiResponse[HealthData])
async def root() -> ApiResponse[HealthData]:
    """Report service status without exposing secrets or document content."""
    count = int(METRICS["requests"])
    return ApiResponse(message="AI service", data=HealthData(
        keyConfigured=bool(os.getenv("GEMINI_API_KEY")), model=os.getenv("GEMINI_MODEL", "gemini-3.6-flash"),
        requests=count, failures=int(METRICS["failures"]), averageGenerationMs=METRICS["totalMs"] / max(1, count)))
