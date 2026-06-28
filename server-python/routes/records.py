"""
录音记录路由 - CRUD
"""
import json
import os
import uuid
from fastapi import APIRouter, HTTPException, Depends, Header, UploadFile, File
from pydantic import BaseModel
from config import get_settings
from database import get_connection
from routes.auth import get_current_user_id

router = APIRouter(prefix="/api/v1/records", tags=["records"])


class SaveRecordRequest(BaseModel):
    """保存录音记录请求体"""
    title: str = ""
    text: str = ""
    keywords: list = []
    mindmap: str = ""
    translation: str = ""
    targetLanguage: str = "en-US"
    sourceLanguage: str = "zh-CN"
    duration: int = 0
    audioFileKey: str = ""  # 音频文件上传后返回的 key


def _safe_get(row, key, default=None):
    """安全获取 row 中的字段（兼容旧表结构缺失字段）"""
    try:
        val = row[key]
        return val if val is not None else default
    except (KeyError, IndexError):
        return default


def row_to_record(row) -> dict:
    """将数据库行转为前端 RecordingRecord 对象"""
    keywords_raw = _safe_get(row, "keywords", "[]") or "[]"
    try:
        keywords = json.loads(keywords_raw) if isinstance(keywords_raw, str) else keywords_raw
    except Exception:
        keywords = []
    audio_path = _safe_get(row, "audio_path") or ""
    return {
        "id": row["id"],
        "text": _safe_get(row, "text", ""),
        "keywords": keywords,
        "mindmap": _safe_get(row, "mindmap", ""),
        "translation": _safe_get(row, "translation", ""),
        "targetLanguage": _safe_get(row, "target_language", "en-US"),
        "sourceLanguage": _safe_get(row, "source_language", "zh-CN"),
        "duration": _safe_get(row, "duration", 0),
        "audioUrl": audio_path,
        "fileKey": audio_path,  # 前端播放器依赖此字段
        "createdAt": _safe_get(row, "created_at"),
        "updatedAt": _safe_get(row, "updated_at"),
    }


@router.post("/upload-audio")
async def upload_audio(
    file: UploadFile = File(...),
    user_id: int = Depends(get_current_user_id),
):
    """上传录音音频文件，返回 fileKey"""
    settings = get_settings()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    # 生成唯一文件名
    ext = os.path.splitext(file.filename or "recording.webm")[1] or ".webm"
    if ext not in (".m4a", ".mp3", ".wav", ".webm", ".ogg", ".mp4", ".aac"):
        ext = ".webm"
    file_key = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, file_key)

    # 写入文件
    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    return {"success": True, "fileKey": file_key}


@router.post("")
async def save_record(req: SaveRecordRequest, user_id: int = Depends(get_current_user_id)):
    """保存一条新的录音记录"""
    import traceback
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO meetings
            (user_id, title, text, keywords, mindmap, translation,
             target_language, source_language, duration, audio_path, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')""",
            (
                user_id,
                req.title or "",
                req.text,
                json.dumps(req.keywords, ensure_ascii=False),
                req.mindmap,
                req.translation,
                req.targetLanguage,
                req.sourceLanguage,
                req.duration,
                req.audioFileKey or "",
            ),
        )
        conn.commit()
        record_id = cursor.lastrowid

        cursor.execute("SELECT * FROM meetings WHERE id = ?", (record_id,))
        row = cursor.fetchone()
        conn.close()

        return {"success": True, "data": row_to_record(row)}
    except Exception as e:
        conn.close()
        print(f"[records.save_record] ERROR: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"保存失败: {str(e)}")


@router.get("")
async def list_records(user_id: int = Depends(get_current_user_id)):
    """获取当前用户的所有录音记录（按时间倒序）"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM meetings WHERE user_id = ? ORDER BY created_at DESC",
        (user_id,),
    )
    rows = cursor.fetchall()
    conn.close()
    return {"success": True, "data": [row_to_record(r) for r in rows]}


@router.get("/{record_id}")
async def get_record(record_id: int, user_id: int = Depends(get_current_user_id)):
    """获取单条录音记录详情"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM meetings WHERE id = ? AND user_id = ?", (record_id, user_id))
    row = cursor.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="记录不存在")
    return {"success": True, "data": row_to_record(row)}


@router.delete("/{record_id}")
async def delete_record(record_id: int, user_id: int = Depends(get_current_user_id)):
    """删除一条录音记录"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM meetings WHERE id = ? AND user_id = ?", (record_id, user_id))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="记录不存在")
    cursor.execute("DELETE FROM meetings WHERE id = ? AND user_id = ?", (record_id, user_id))
    conn.commit()
    conn.close()
    return {"success": True, "message": "已删除"}
