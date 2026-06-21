"""
Meeting Recording App - Python Backend
基于 FastAPI 的会议录音应用后端服务
"""
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from database import create_tables

# 导入路由
from routes.auth import router as auth_router
from routes.meeting import router as meeting_router
from routes.records import router as records_router
from routes.photo import router as photo_router

# 学习流路由
from routes.notes import router as notes_router
from routes.cards import router as cards_router
from routes.wrong_questions import router as wrong_questions_router
from routes.check_in import router as check_in_router
from routes.plans import router as plans_router
from routes.learning import router as learning_router

# AI Builder 路由
from routes.ai_builder import router as ai_builder_router

# Config 路由
from routes.config import router as config_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    # 启动时
    print("[INFO] Starting meeting recording app backend...")
    
    # 确保上传目录存在
    upload_dir = os.path.join(os.getcwd(), "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    
    # 确保数据目录存在
    data_dir = os.path.dirname(settings.DATABASE_PATH)
    if data_dir:
        os.makedirs(data_dir, exist_ok=True)
    
    # 创建数据库表
    create_tables()
    print(f"[INFO] Database initialized: {settings.DATABASE_PATH}")
    
    yield
    
    # 关闭时
    print("[INFO] Shutting down meeting recording app backend...")


# 创建 FastAPI 应用
app = FastAPI(
    title="会议录音应用 API",
    description="""
## 会议录音应用后端服务

### 主要功能
- **用户认证** - 注册/登录 (JWT)
- **录音功能** - 录制音频并识别
- **语音识别 (ASR)** - 音频转文字 (Coze SDK)
- **关键词提取** - AI分析提取关键词
- **思维导图** - AI生成Markdown格式导图
- **翻译** - 支持12种语言翻译
- **图像识别** - OCR + 搜题/翻译
- **记录管理** - 查看/删除历史记录

### 学习流功能 (全链路学习流自动化)
- **笔记中心** - 创建/管理学习笔记
- **AI 分析** - 自动分析笔记提取知识点
- **知识卡片** - 生成可复习的知识卡片
- **艾宾浩斯复习** - 基于遗忘曲线安排复习
- **错题本** - 记录和巩固错题
- **每日打卡** - 学习打卡和连续激励

### 认证方式
除 `/api/v1/auth/register` 和 `/api/v1/auth/login` 外，所有API都需要Bearer Token认证。
""",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# 根路径
@app.get("/")
async def root():
    return {
        "message": "会议录音应用 API",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc"
    }

# 配置CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 开发环境允许所有域名
    allow_credentials=False,  # 配合通配符必须设为 False
    allow_methods=["*"],
    allow_headers=["*"],
)

# 挂载静态文件目录
upload_dir = os.path.join(os.getcwd(), "uploads")
os.makedirs(upload_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

# 注册路由
app.include_router(auth_router)
app.include_router(meeting_router)
app.include_router(records_router)
app.include_router(photo_router)

# 注册学习流路由
app.include_router(notes_router)
app.include_router(cards_router)
app.include_router(wrong_questions_router)
app.include_router(check_in_router)
app.include_router(plans_router)
app.include_router(learning_router)

# 注册 AI Builder 路由
app.include_router(ai_builder_router)

# 注册 Config 路由
app.include_router(config_router)


@app.get("/api/v1/health", tags=["健康检查"])
async def health_check():
    """健康检查接口"""
    print("Health check success")
    return JSONResponse(content={"status": "ok"})


@app.get("/", tags=["首页"])
async def root():
    """首页"""
    return {
        "name": "会议录音应用 API",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=True,
    )
