"""
API 配置路由
提供前端设置页面保存/读取 API Key 和模型配置
"""
import json
import os
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/api/v1/config", tags=["配置"])

# 配置文件路径
CONFIG_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
CONFIG_FILE = os.path.join(CONFIG_DIR, "api_config.json")


def _load_config() -> dict:
    """从文件加载 API 配置"""
    os.makedirs(CONFIG_DIR, exist_ok=True)
    if not os.path.exists(CONFIG_FILE):
        return {"dashscope_api_key": "", "dashscope_model": "qwen-plus"}
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return {"dashscope_api_key": "", "dashscope_model": "qwen-plus"}


def _save_config(config: dict) -> None:
    """保存 API 配置到文件"""
    os.makedirs(CONFIG_DIR, exist_ok=True)
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(config, f, ensure_ascii=False, indent=2)


def get_dynamic_api_config() -> dict:
    """
    供其他模块调用的函数，获取当前生效的 API 配置
    优先级：用户保存的配置 > .env 环境变量
    """
    from config import get_settings
    settings = get_settings()

    saved = _load_config()

    # 优先使用用户保存的 key，如果为空则回退到 .env
    api_key = saved.get("dashscope_api_key", "") or settings.DASHSCOPE_API_KEY
    model = saved.get("dashscope_model", "") or settings.QWEN_TEXT_MODEL or "qwen-plus"

    return {
        "dashscope_api_key": api_key,
        "dashscope_model": model,
    }


def _mask_key(key: str) -> str:
    """遮盖 API Key，只显示前4位和后4位"""
    if not key or len(key) < 8:
        return key if key else ""
    return key[:4] + "****" + key[-4:]


# ==================== Pydantic Schema ====================

class ApiConfigSaveRequest(BaseModel):
    """保存 API 配置的请求"""
    api_key: str
    model: str = "qwen-plus"


class ApiConfigResponse(BaseModel):
    """API 配置响应"""
    dashscope_api_key: str  # 遮盖后的 key
    dashscope_model: str
    has_config: bool  # 是否已配置真实 key


# ==================== API 路由 ====================

@router.get("/", response_model=ApiConfigResponse)
async def get_config():
    """
    获取当前 API 配置
    返回遮盖后的 API Key（只显示前4后4位）
    """
    saved = _load_config()
    from config import get_settings
    env_settings = get_settings()

    # 实际生效的 key
    actual_key = saved.get("dashscope_api_key", "") or env_settings.DASHSCOPE_API_KEY
    model = saved.get("dashscope_model", "") or env_settings.QWEN_TEXT_MODEL or "qwen-plus"

    return ApiConfigResponse(
        dashscope_api_key=_mask_key(actual_key),
        dashscope_model=model,
        has_config=bool(actual_key and actual_key.strip()),
    )


@router.post("/api", response_model=dict)
async def save_api_config(request: ApiConfigSaveRequest):
    """
    保存 API 配置
    将用户输入的 API Key 和模型名保存到本地配置
    """
    if not request.api_key or not request.api_key.strip():
        raise HTTPException(status_code=400, detail="API Key 不能为空")

    config = {
        "dashscope_api_key": request.api_key.strip(),
        "dashscope_model": (request.model or "qwen-plus").strip(),
    }

    _save_config(config)

    return {
        "message": "API 配置已保存",
        "dashscope_model": config["dashscope_model"],
        "has_config": True,
    }
