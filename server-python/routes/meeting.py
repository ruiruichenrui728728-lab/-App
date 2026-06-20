import os
import json
import uuid
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends, Response
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from typing import Optional

from database import get_db
from models import RecordingRecord, User
from schemas import MessageResponse, ErrorResponse
from config import get_settings
from qwen_service import QwenService

router = APIRouter(prefix="/api/v1/meeting", tags=["会议处理"])
settings = get_settings()
qwen_service = QwenService()
security = HTTPBearer(auto_error=False)


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db=Depends(get_db)
) -> Optional[User]:
    """可选认证：有 token 则解析用户，无 token 则返回 None"""
    if credentials is None:
        return None
    try:
        from routes.auth import get_current_user
        return await get_current_user(credentials, db)
    except Exception:
        return None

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


def save_file_to_local(file_content: bytes, filename: str) -> str:
    """保存文件到本地并返回访问URL"""
    upload_dir = os.path.join(os.getcwd(), "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    
    file_path = os.path.join(upload_dir, filename)
    with open(file_path, "wb") as f:
        f.write(file_content)
    
    base_url = settings.EXPO_PUBLIC_BACKEND_BASE_URL or f"http://localhost:{settings.PORT}"
    return f"{base_url}/uploads/{filename}"


async def sse_generator(events: list):
    """生成SSE响应"""
    for event in events:
        yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
    yield "data: [DONE]\n\n"


@router.post("/segment")
async def recognize_segment(
    file: UploadFile = File(...),
    db=Depends(get_db)
):
    """实时音频片段识别"""
    if not file:
        raise HTTPException(status_code=400, detail="请上传音频文件")
    
    try:
        content = await file.read()
        filename = f"segment_{uuid.uuid4().time}"
        audio_url = save_file_to_local(content, filename)
        
        # ASR识别
        asr_result = await qwen_service.recognize_audio(audio_url)
        
        return {"success": True, "text": asr_result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"处理音频片段失败: {str(e)}")


@router.post("/process")
async def process_meeting(
    file: Optional[UploadFile] = File(None),
    target_language: str = Form("en-US"),
    full_text: Optional[str] = Form(None),
    db=Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """完整处理接口：转文字、提取关键词、翻译（SSE流式响应）"""
    async def generate():
        try:
            text = ""
            
            # 如果有预识别的文本，直接使用；否则进行完整识别
            if full_text and full_text.strip():
                text = full_text
            elif file:
                content = await file.read()
                filename = f"meeting_{uuid.uuid4().time}_{file.filename}"
                audio_url = save_file_to_local(content, filename)
                
                # ASR识别
                text = await qwen_service.recognize_audio(audio_url)
            
            yield f"data: {json.dumps({'type': 'text', 'content': text}, ensure_ascii=False)}\n\n"
            
            # 提取关键词
            keywords = await qwen_service.extract_keywords(text)
            yield f"data: {json.dumps({'type': 'keywords', 'content': keywords}, ensure_ascii=False)}\n\n"
            
            # 生成思维导图
            mindmap_text = ""
            async for chunk in qwen_service.generate_mindmap(text):
                mindmap_text += chunk
                yield f"data: {json.dumps({'type': 'mindmap', 'content': chunk}, ensure_ascii=False)}\n\n"
            
            # 翻译
            translation_text = ""
            target_lang_name = LANGUAGE_NAMES.get(target_language, "英文")
            async for chunk in qwen_service.translate(text, target_lang_name):
                translation_text += chunk
                yield f"data: {json.dumps({'type': 'translation', 'content': chunk}, ensure_ascii=False)}\n\n"
            
            # 保存录音记录到数据库（仅登录用户保存，且绑定 user_id）
            if current_user is not None:
                try:
                    record = RecordingRecord(
                        user_id=current_user.id,
                        text=text,
                        keywords=json.dumps(keywords, ensure_ascii=False),
                        mindmap=mindmap_text,
                        translation=translation_text,
                        target_language=target_language,
                        audio_url="",
                        file_key=""
                    )
                    db.add(record)
                    db.commit()
                    print(f"录音记录已保存到数据库 (用户: {current_user.username})")
                except Exception as db_error:
                    print(f"保存录音记录失败: {db_error}")
            else:
                print("游客模式：录音记录未保存到数据库")
            
            yield "data: [DONE]\n\n"
            
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': '处理失败'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream; charset=utf-8",
        headers={
            "Cache-Control": "no-cache, no-store, no-transform, must-revalidate",
            "Connection": "keep-alive",
        }
    )


@router.post("/transcribe")
async def transcribe(
    audio_url: str,
    db=Depends(get_db)
):
    """转文字接口"""
    async def generate():
        try:
            text = await qwen_service.recognize_audio(audio_url)
            yield f"data: {json.dumps({'type': 'text', 'content': text}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': '转文字失败'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream; charset=utf-8",
        headers={
            "Cache-Control": "no-cache, no-store, no-transform, must-revalidate",
            "Connection": "keep-alive",
        }
    )


@router.post("/translate")
async def translate_meeting(
    text: str,
    target_language: str,
    db=Depends(get_db)
):
    """翻译接口"""
    target_lang_name = LANGUAGE_NAMES.get(target_language, "英文")
    
    async def generate():
        try:
            async for chunk in qwen_service.translate(text, target_lang_name):
                yield f"data: {json.dumps({'type': 'translation', 'content': chunk}, ensure_ascii=False)}\n\n"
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


@router.post("/keywords")
async def extract_keywords_meeting(
    text: str,
    db=Depends(get_db)
):
    """提取关键词接口"""
    async def generate():
        try:
            keywords = await qwen_service.extract_keywords(text)
            yield f"data: {json.dumps({'type': 'keywords', 'content': keywords}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': '提取关键词失败'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream; charset=utf-8",
        headers={
            "Cache-Control": "no-cache, no-store, no-transform, must-revalidate",
            "Connection": "keep-alive",
        }
    )


@router.put("/update/{record_id}")
async def update_meeting_record(
    record_id: int,
    text: Optional[str] = None,
    keywords: Optional[list] = None,
    mindmap: Optional[str] = None,
    translation: Optional[str] = None,
    target_language: Optional[str] = None,
    db=Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    """更新录音记录（仅记录所有者可更新）"""
    record = db.query(RecordingRecord).filter(RecordingRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    # 检查所有权：记录有 user_id 时，仅所有者可更新
    if record.user_id is not None:
        if current_user is None or record.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="无权操作此记录")
    
    if text is not None:
        record.text = text
    if keywords is not None:
        record.keywords = json.dumps(keywords, ensure_ascii=False)
    if mindmap is not None:
        record.mindmap = mindmap
    if translation is not None:
        record.translation = translation
    if target_language is not None:
        record.target_language = target_language
    
    db.commit()
    db.refresh(record)
    
    return {"success": True, "message": "录音记录已更新"}
