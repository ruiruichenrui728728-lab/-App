import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional

from database import get_db
from models import RecordingRecord
from schemas import (
    RecordingRecordCreate, RecordingRecordUpdate,
    RecordingRecordResponse, RecordingRecordListResponse,
    MessageResponse
)
from routes.auth import get_current_user
from models import User
from config import get_settings
from qwen_service import QwenService

router = APIRouter(prefix="/api/v1/records", tags=["录音记录"])
settings = get_settings()
qwen_service = QwenService()

# 语言名称映射
LANGUAGE_NAMES = {
    "zh-CN": "中文",
    "en-US": "英语",
    "ja-JP": "日语",
    "ko-KR": "韩语",
    "es-ES": "西班牙语",
    "fr-FR": "法语",
    "de-DE": "德语",
    "it-IT": "意大利语",
    "ru-RU": "俄语",
    "pt-BR": "葡萄牙语",
    "ar-SA": "阿拉伯语",
    "hi-IN": "印地语",
}


def parse_keywords(keywords_field) -> List[str]:
    """解析keywords字段"""
    if not keywords_field:
        return []
    if isinstance(keywords_field, list):
        return keywords_field
    try:
        return json.loads(keywords_field)
    except (json.JSONDecodeError, TypeError):
        return []


def record_to_response(record: RecordingRecord) -> RecordingRecordResponse:
    """将数据库记录转换为响应模型"""
    return RecordingRecordResponse(
        id=record.id,
        user_id=record.user_id,
        audio_url=record.audio_url,
        file_key=record.file_key,
        text=record.text,
        keywords=parse_keywords(record.keywords),
        mindmap=record.mindmap,
        translation=record.translation,
        target_language=record.target_language,
        source_language=record.source_language,
        duration=record.duration,
        created_at=record.created_at,
        updated_at=record.updated_at
    )


@router.get("/", response_model=RecordingRecordListResponse)
async def get_all_records(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取所有录音记录"""
    records = db.query(RecordingRecord).filter(
        RecordingRecord.user_id == current_user.id
    ).order_by(RecordingRecord.created_at.desc()).all()
    
    return RecordingRecordListResponse(
        success=True,
        data=[record_to_response(r) for r in records]
    )


@router.get("/{record_id}", response_model=MessageResponse)
async def get_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """根据ID获取录音记录"""
    record = db.query(RecordingRecord).filter(
        RecordingRecord.id == record_id,
        RecordingRecord.user_id == current_user.id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    return MessageResponse(
        success=True,
        message="获取成功",
        data=record_to_response(record)
    )


@router.post("/", response_model=MessageResponse)
async def create_record(
    record_data: RecordingRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """创建录音记录"""
    if not record_data.audio_url:
        raise HTTPException(status_code=400, detail="缺少audioUrl字段")
    
    keywords_json = None
    if record_data.keywords:
        keywords_json = json.dumps(record_data.keywords, ensure_ascii=False)
    
    record = RecordingRecord(
        user_id=current_user.id,
        audio_url=record_data.audio_url,
        file_key=record_data.file_key,
        text=record_data.text,
        keywords=keywords_json,
        mindmap=record_data.mindmap,
        translation=record_data.translation,
        target_language=record_data.target_language,
        source_language=record_data.source_language,
        duration=record_data.duration
    )
    
    db.add(record)
    db.commit()
    db.refresh(record)
    
    return MessageResponse(
        success=True,
        message="创建成功",
        data=record_to_response(record)
    )


@router.put("/{record_id}", response_model=MessageResponse)
async def update_record(
    record_id: int,
    record_data: RecordingRecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """更新录音记录"""
    record = db.query(RecordingRecord).filter(
        RecordingRecord.id == record_id,
        RecordingRecord.user_id == current_user.id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    if record_data.text is not None:
        record.text = record_data.text
    if record_data.keywords is not None:
        record.keywords = json.dumps(record_data.keywords, ensure_ascii=False)
    if record_data.mindmap is not None:
        record.mindmap = record_data.mindmap
    if record_data.translation is not None:
        record.translation = record_data.translation
    if record_data.target_language is not None:
        record.target_language = record_data.target_language
    
    db.commit()
    db.refresh(record)
    
    return MessageResponse(
        success=True,
        message="更新成功",
        data=record_to_response(record)
    )


@router.delete("/{record_id}", response_model=MessageResponse)
async def delete_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """删除录音记录"""
    record = db.query(RecordingRecord).filter(
        RecordingRecord.id == record_id,
        RecordingRecord.user_id == current_user.id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    db.delete(record)
    db.commit()
    
    return MessageResponse(
        success=True,
        message="记录已删除"
    )


@router.post("/{record_id}/translate")
async def retranslate_record(
    record_id: int,
    target_language: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """重新翻译录音记录"""
    if not target_language:
        raise HTTPException(status_code=400, detail="缺少目标语言")
    
    record = db.query(RecordingRecord).filter(
        RecordingRecord.id == record_id,
        RecordingRecord.user_id == current_user.id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    target_lang_name = LANGUAGE_NAMES.get(target_language, "英文")
    text = record.text or ""
    
    async def generate():
        try:
            async for chunk in qwen_service.translate(text, target_lang_name):
                yield f"data: {json.dumps({'type': 'translation', 'content': chunk}, ensure_ascii=False)}\n\n"
            
            # 更新记录中的翻译
            full_translation = await qwen_service.chat([
                {"role": "system", "content": f"你是一个翻译助手。请将以下会议记录翻译成{target_lang_name}。"},
                {"role": "user", "content": text}
            ])
            
            record.translation = full_translation
            record.target_language = target_language
            db.commit()
            
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': '翻译失败'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream; charset=utf-8",
        headers={
            "Cache-Control": "no-cache, no-store, no-transform, must-revalidate",
            "Connection": "keep-alive",
        }
    )
