from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    """应用配置"""
    PORT: int = 9091
    DATABASE_PATH: str = "./data/meeting.db"
    JWT_SECRET: str = "your-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_DAYS: int = 7
    
    # 阿里云千问API配置
    DASHSCOPE_API_KEY: str = ""
    
    # 模型配置
    QWEN_TEXT_MODEL: str = "qwen-plus"
    QWEN_VISION_MODEL: str = "qwen-vl-plus"
    
    EXPO_PUBLIC_BACKEND_BASE_URL: str = "http://localhost:9091"
    MAX_UPLOAD_SIZE: int = 50 * 1024 * 1024  # 50MB

    model_config = SettingsConfigDict(env_file=".env")


@lru_cache()
def get_settings() -> Settings:
    return Settings()
