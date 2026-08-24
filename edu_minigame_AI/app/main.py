from fastapi import FastAPI
from dotenv import load_dotenv
import os

# Tải các biến môi trường từ file .env
load_dotenv()

from app.routers import ai_router

# Khởi tạo ứng dụng FastAPI
app = FastAPI(
    title="EduArtifact AI - Python Service",
    description="Dịch vụ AI xử lý bài giảng và sinh Minigame",
    version="1.0.0"
)

app.include_router(ai_router.router)  # Đăng ký router cho các endpoint AI

# Khởi tạo endpoint kiểm tra (Health Check)
@app.get("/")
async def root():
    return {
        "status": "success",
        "message": "EduArtifact AI Python Service đang hoạt động!",
        "environment": os.getenv("ENVIRONMENT", "unknown")
    }