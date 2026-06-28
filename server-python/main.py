"""
Meeting Recording App - Python Backend
基于 FastAPI 的会议录音应用后端服务
"""
import os
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from database import create_tables
from routes.ai_builder import router as ai_builder_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期"""
    # 启动时：确保数据库表和上传目录存在
    create_tables()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    yield
    # 关闭时清理


app = FastAPI(
    title="会议录音应用 API",
    description="Meeting Recording App Backend with AI capabilities",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(ai_builder_router)

# 静态文件服务
if os.path.isdir(settings.UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/")
async def root():
    return {"message": "会议录音应用 API 服务运行中", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    """健康检查"""
    return {
        "status": "ok",
        "ai_enabled": bool(settings.DASHSCOPE_API_KEY and not settings.DASHSCOPE_API_KEY.startswith("sk-xxxx")),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=True,
    )
