"""
API 配置路由
前端可在此设置 AI API Key 和模型类型
"""
from fastapi import APIRouter
from pydantic import BaseModel
from api_config_manager import get_api_config, save_api_config

router = APIRouter(prefix="/api/v1/config", tags=["config"])


class SaveApiConfigRequest(BaseModel):
    api_key: str
    text_model: str = "qwen-plus"
    vision_model: str = "qwen-vl-plus"


@router.get("/")
async def get_config():
    """
    获取当前 API 配置
    返回脱敏后的 API Key
    """
    config = get_api_config(force_reload=True)
    raw_key = config.get("api_key", "")

    # 脱敏：只显示前4后4位
    masked_key = ""
    if raw_key and not raw_key.startswith("sk-xxxx") and len(raw_key) > 8:
        masked_key = raw_key[:4] + "****" + raw_key[-4:]
    elif raw_key and not raw_key.startswith("sk-xxxx"):
        masked_key = raw_key[:4] + "****"

    return {
        "success": True,
        "data": {
            "api_key_masked": masked_key,
            "has_api_key": bool(raw_key and not raw_key.startswith("sk-xxxx")),
            "text_model": config.get("text_model", "qwen-plus"),
            "vision_model": config.get("vision_model", "qwen-vl-plus"),
        },
    }


@router.post("/api")
async def save_config(req: SaveApiConfigRequest):
    """
    保存 API 配置
    """
    if not req.api_key or not req.api_key.strip():
        return {"success": False, "message": "API Key 不能为空"}

    save_api_config(
        api_key=req.api_key.strip(),
        text_model=req.text_model.strip(),
        vision_model=req.vision_model.strip(),
    )

    return {"success": True, "message": "API 配置已保存"}


# 可用模型列表（供前端展示）
AVAILABLE_MODELS = {
    "text": [
        {"value": "qwen-turbo", "label": "Qwen Turbo（速度优先）"},
        {"value": "qwen-plus", "label": "Qwen Plus（平衡）"},
        {"value": "qwen-max", "label": "Qwen Max（效果优先）"},
        {"value": "qwen-turbo-latest", "label": "Qwen Turbo Latest"},
        {"value": "qwen-plus-latest", "label": "Qwen Plus Latest"},
        {"value": "qwen-max-latest", "label": "Qwen Max Latest"},
    ],
    "vision": [
        {"value": "qwen-vl-plus", "label": "Qwen VL Plus"},
        {"value": "qwen-vl-max", "label": "Qwen VL Max"},
    ],
}


@router.get("/models")
async def get_available_models():
    """获取可用模型列表"""
    return {"success": True, "data": AVAILABLE_MODELS}
