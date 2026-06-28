"""
运行时 API 配置管理器
优先级：数据库配置 > JSON 文件配置 > .env 环境变量
"""
import json
import os
from database import get_connection

CONFIG_FILE = os.path.join(os.path.dirname(__file__), "data", "api_config.json")

# 缓存配置，避免频繁读文件/DB
_cached_config: dict = None
_cache_dirty: bool = True


def _get_db_config() -> dict:
    """从数据库读取配置"""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT key, value FROM app_config")
        rows = cursor.fetchall()
        conn.close()
        return {row["key"]: row["value"] for row in rows}
    except Exception:
        # 表可能还不存在
        return {}


def _get_json_config() -> dict:
    """从 JSON 文件读取配置"""
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                return json.load(f)
        except Exception:
            pass
    return {}


def _save_json_config(config: dict):
    """保存配置到 JSON 文件"""
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    with open(CONFIG_FILE, "w") as f:
        json.dump(config, f, indent=2)


def get_api_config(force_reload: bool = False) -> dict:
    """
    获取 API 配置
    优先级：DB > JSON 文件 > .env
    """
    global _cached_config, _cache_dirty

    if _cached_config is not None and not force_reload and not _cache_dirty:
        return _cached_config

    config = {}

    # 基础值：.env
    from config import get_settings
    settings = get_settings()
    env_key = settings.DASHSCOPE_API_KEY or ""
    if env_key and env_key.startswith("sk-xxxx"):
        env_key = ""

    config["api_key"] = env_key
    config["text_model"] = settings.QWEN_TEXT_MODEL or "qwen-plus"
    config["vision_model"] = settings.QWEN_VISION_MODEL or "qwen-vl-plus"

    # 覆盖：JSON 文件
    json_config = _get_json_config()
    if json_config.get("api_key"):
        config["api_key"] = json_config["api_key"]
    if json_config.get("text_model"):
        config["text_model"] = json_config["text_model"]
    if json_config.get("vision_model"):
        config["vision_model"] = json_config["vision_model"]

    # 最终覆盖：数据库
    db_config = _get_db_config()
    if db_config.get("api_key"):
        config["api_key"] = db_config["api_key"]
    if db_config.get("text_model"):
        config["text_model"] = db_config["text_model"]
    if db_config.get("vision_model"):
        config["vision_model"] = db_config["vision_model"]

    _cached_config = config
    _cache_dirty = False
    return config


def save_api_config(api_key: str, text_model: str, vision_model: str = None):
    """保存 API 配置（同时写 DB、JSON、清除缓存）"""
    global _cache_dirty

    config = {
        "api_key": api_key.strip(),
        "text_model": text_model.strip() or "qwen-plus",
        "vision_model": (vision_model or "qwen-vl-plus").strip(),
    }

    # 1. 写入数据库
    try:
        conn = get_connection()
        cursor = conn.cursor()
        for key, value in config.items():
            cursor.execute(
                "INSERT OR REPLACE INTO app_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                (key, value),
            )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"[api_config] 数据库写入失败: {e}")

    # 2. 写入 JSON 文件（兜底）
    _save_json_config(config)

    # 3. 清除缓存
    _cache_dirty = True

    print(f"[api_config] 配置已保存: model={config['text_model']}, key={'***' + config['api_key'][-4:] if len(config['api_key']) > 4 else '(empty)'}")


def get_api_key() -> str:
    """获取 API Key（空字符串表示未配置）"""
    config = get_api_config()
    key = config.get("api_key", "")
    if not key or key.startswith("sk-xxxx"):
        return ""
    return key


def get_text_model() -> str:
    """获取文本模型名称"""
    return get_api_config().get("text_model", "qwen-plus")


def get_vision_model() -> str:
    """获取视觉模型名称"""
    return get_api_config().get("vision_model", "qwen-vl-plus")
