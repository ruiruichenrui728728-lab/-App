"""
AI 模型设置路由
支持前端配置多款 AI 大模型、参数调节、功能开关
"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from database import get_connection
import json

router = APIRouter(prefix="/api/v1/ai-settings", tags=["ai-settings"])


class AiSettingsRequest(BaseModel):
    model_name: str = "qwen-plus"
    temperature: float = 0.7
    max_tokens: int = 2000
    summary_precision: str = "medium"  # low / medium / high
    auto_transcribe: bool = True
    realtime_subtitle: bool = False
    smart_summary: bool = True
    api_key: Optional[str] = None


# 初始化表（在 main.py lifespan 中调用）
def init_table():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ai_settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            model_name TEXT DEFAULT 'qwen-plus',
            temperature REAL DEFAULT 0.7,
            max_tokens INTEGER DEFAULT 2000,
            summary_precision TEXT DEFAULT 'medium',
            auto_transcribe INTEGER DEFAULT 1,
            realtime_subtitle INTEGER DEFAULT 0,
            smart_summary INTEGER DEFAULT 1,
            api_key TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


@router.get("/")
async def get_settings():
    """获取当前 AI 设置"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM ai_settings ORDER BY id DESC LIMIT 1")
    row = cursor.fetchone()
    conn.close()
    if not row:
        return {"success": True, "data": {
            "model_name": "qwen-plus",
            "temperature": 0.7,
            "max_tokens": 2000,
            "summary_precision": "medium",
            "auto_transcribe": True,
            "realtime_subtitle": False,
            "smart_summary": True,
            "api_key": "",
        }}
    return {"success": True, "data": {
        "id": row["id"],
        "model_name": row["model_name"],
        "temperature": row["temperature"],
        "max_tokens": row["max_tokens"],
        "summary_precision": row["summary_precision"],
        "auto_transcribe": bool(row["auto_transcribe"]),
        "realtime_subtitle": bool(row["realtime_subtitle"]),
        "smart_summary": bool(row["smart_summary"]),
        "api_key": (row["api_key"][:4] + "****" + row["api_key"][-4:]) if row["api_key"] and len(row["api_key"]) > 8 else "",
        "has_api_key": bool(row["api_key"] and len(row["api_key"]) > 0),
    }}


@router.post("/")
async def save_settings(req: AiSettingsRequest):
    """保存 AI 设置"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO ai_settings (model_name, temperature, max_tokens, summary_precision,
                                  auto_transcribe, realtime_subtitle, smart_summary, api_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        req.model_name,
        req.temperature,
        req.max_tokens,
        req.summary_precision,
        1 if req.auto_transcribe else 0,
        1 if req.realtime_subtitle else 0,
        1 if req.smart_summary else 0,
        req.api_key or "",
    ))
    conn.commit()
    conn.close()
    return {"success": True, "message": "AI 设置已保存"}


@router.post("/reset")
async def reset_settings():
    """重置 AI 设置为默认值"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM ai_settings")
    cursor.execute("""
        INSERT INTO ai_settings (model_name, temperature, max_tokens, summary_precision,
                                  auto_transcribe, realtime_subtitle, smart_summary)
        VALUES ('qwen-plus', 0.7, 2000, 'medium', 1, 0, 1)
    """)
    conn.commit()
    conn.close()
    return {"success": True, "message": "AI 设置已恢复默认"}


# 可用模型列表
AVAILABLE_MODELS = [
    {"value": "qwen-turbo", "label": "Qwen Turbo", "desc": "速度最快，适合实时场景"},
    {"value": "qwen-plus", "label": "Qwen Plus", "desc": "性能与速度均衡"},
    {"value": "qwen-max", "label": "Qwen Max", "desc": "最强理解能力"},
    {"value": "deepseek-chat", "label": "DeepSeek Chat", "desc": "高性价比选择"},
    {"value": "gpt-4o", "label": "GPT-4o", "desc": "OpenAI 多模态旗舰"},
    {"value": "claude-3.5-sonnet", "label": "Claude 3.5 Sonnet", "desc": "长文本理解出色"},
    {"value": "gemini-2.0-flash", "label": "Gemini 2.0 Flash", "desc": "Google 最新模型"},
    {"value": "moonshot-v1", "label": "Moonshot v1", "desc": "超长上下文处理"},
]


@router.get("/models")
async def get_models():
    """获取可用 AI 模型列表"""
    return {"success": True, "data": AVAILABLE_MODELS}
