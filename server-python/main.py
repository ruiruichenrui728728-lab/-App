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
from routes.meeting import router as meeting_router
from routes.config import router as config_router
from routes.auth import router as auth_router
from routes.records import router as records_router
from routes.cards import router as cards_router
from routes.learning import router as learning_router
from routes.ai_settings import router as ai_settings_router
from routes.backup import router as backup_router
from routes.habit import router as habit_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期"""
    # 启动时：确保数据库表和上传目录存在
    create_tables()
    from routes.ai_settings import init_table as init_ai_settings_table
    from routes.backup import init_table as init_backup_table
    init_ai_settings_table()
    init_backup_table()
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
app.include_router(meeting_router)
app.include_router(config_router)
app.include_router(auth_router)
app.include_router(records_router)
app.include_router(cards_router)
app.include_router(learning_router)
app.include_router(ai_settings_router)
app.include_router(backup_router)
app.include_router(habit_router)

# 静态文件服务
if os.path.isdir(settings.UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/")
async def root():
    return {"message": "会议录音应用 API 服务运行中", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    """健康检查"""
    from api_config_manager import get_api_key
    return {
        "status": "ok",
        "ai_enabled": bool(get_api_key()),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=True,
    )
