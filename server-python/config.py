"""
应用配置 - 从环境变量读取
"""
import os
from functools import lru_cache

class Settings:
    """应用配置"""
    # DashScope (阿里云千问) API 配置
    DASHSCOPE_API_KEY: str = os.getenv("DASHSCOPE_API_KEY", "")
    QWEN_TEXT_MODEL: str = os.getenv("QWEN_TEXT_MODEL", "qwen-plus")
    QWEN_VISION_MODEL: str = os.getenv("QWEN_VISION_MODEL", "qwen-vl-plus")

    # 数据库
    DATABASE_PATH: str = os.getenv("DATABASE_PATH", "data/meeting.db")

    # 服务
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "9091"))

    # JWT
    JWT_SECRET: str = os.getenv("JWT_SECRET", "meeting-app-secret-key-change-in-production")
    JWT_ALGORITHM: str = "HS256"

    # 上传
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "uploads")
    MAX_UPLOAD_SIZE: int = 50 * 1024 * 1024  # 50MB


@lru_cache()
def get_settings() -> Settings:
    """获取配置单例"""
    return Settings()
