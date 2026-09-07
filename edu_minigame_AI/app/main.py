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

# Khởi tạo endpoint kiểm tra (Health Check)
@app.get("/")
async def root():
    logger.info("Health check endpoint called")
    return {
        "status": "success",
        "message": "EduArtifact AI Python Service đang hoạt động!",
        "environment": os.getenv("ENVIRONMENT", "unknown")
    }