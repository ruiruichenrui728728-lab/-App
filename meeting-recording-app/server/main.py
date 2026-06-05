"""
会议录音应用 - Python FastAPI 后端
"""
import os
import json
import uuid
from datetime import datetime
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel

from database import get_db, init_db, RecordingRecord
from dashscope import extract_keywords, translate_text, generate_mindmap, transcribe_audio
from auth import router as auth_router

# 初始化数据库
init_db()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时
    print("Server starting...")
    yield
    # 关闭时
    print("Server shutdown")


app = FastAPI(title="会议录音 API", lifespan=lifespan)

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "http://localhost:5000", "http://127.0.0.1:8081", "http://127.0.0.1:5000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(auth_router)


# ============== Pydantic 模型 ==============

class ProcessRequest(BaseModel):
    text: str = ""
    target_language: str = "en-US"


class RecordCreate(BaseModel):
    text: str = ""
    keywords: list = []
    mindmap: str = ""
    translation: str = ""
    target_language: str = "en-US"
    source_language: Optional[str] = None
    duration: Optional[float] = None
    audio_url: str = ""
    file_key: str = ""


class RecordUpdate(BaseModel):
    text: Optional[str] = None
    keywords: Optional[list] = None
    mindmap: Optional[str] = None
    translation: Optional[str] = None
    target_language: Optional[str] = None


# ============== 健康检查 ==============

@app.get("/api/v1/health")
async def health_check():
    return {"status": "ok"}


# ============== 文件下载 ==============

@app.get("/api/v1/downloads/{file_key}")
async def download_file(file_key: str):
    """下载录音文件"""
    file_path = f"./uploads/{file_key}"
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="文件不存在")
    return FileResponse(file_path)


# ============== 录音记录 CRUD ==============

@app.get("/api/v1/records")
async def get_all_records(db: Session = Depends(get_db)):
    """获取所有录音记录"""
    records = db.query(RecordingRecord).order_by(RecordingRecord.created_at.desc()).all()
    return {
        "success": True,
        "data": [_record_to_dict(r) for r in records]
    }


@app.get("/api/v1/records/{record_id}")
async def get_record(record_id: int, db: Session = Depends(get_db)):
    """获取单条录音记录"""
    record = db.query(RecordingRecord).filter(RecordingRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    return {"success": True, "data": _record_to_dict(record)}


@app.post("/api/v1/records")
async def create_record(record: RecordCreate, db: Session = Depends(get_db)):
    """创建录音记录"""
    db_record = RecordingRecord(
        text=record.text,
        keywords=json.dumps(record.keywords, ensure_ascii=False),
        mindmap=record.mindmap,
        translation=record.translation,
        target_language=record.target_language,
        source_language=record.source_language,
        duration=record.duration,
        audio_url=record.audio_url,
        file_key=record.file_key,
    )
    db.add(db_record)
    db.commit()
    db.refresh(db_record)
    return {"success": True, "data": _record_to_dict(db_record)}


@app.put("/api/v1/records/{record_id}")
async def update_record(record_id: int, record: RecordUpdate, db: Session = Depends(get_db)):
    """更新录音记录"""
    db_record = db.query(RecordingRecord).filter(RecordingRecord.id == record_id).first()
    if not db_record:
        raise HTTPException(status_code=404, detail="记录不存在")

    if record.text is not None:
        db_record.text = record.text
    if record.keywords is not None:
        db_record.keywords = json.dumps(record.keywords, ensure_ascii=False)
    if record.mindmap is not None:
        db_record.mindmap = record.mindmap
    if record.translation is not None:
        db_record.translation = record.translation
    if record.target_language is not None:
        db_record.target_language = record.target_language

    db_record.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_record)
    return {"success": True, "data": _record_to_dict(db_record)}


@app.delete("/api/v1/records/{record_id}")
async def delete_record(record_id: int, db: Session = Depends(get_db)):
    """删除录音记录"""
    record = db.query(RecordingRecord).filter(RecordingRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    db.delete(record)
    db.commit()
    return {"success": True, "message": "记录已删除"}


# ============== AI 处理接口（SSE 流式返回） ==============

async def sse_generator(async_gen):
    """将异步生成器转换为 SSE 格式"""
    async for chunk in async_gen:
        yield f"data: {json.dumps({'type': 'text', 'content': chunk})}\n\n"
    yield "data: [DONE]\n\n"


@app.post("/api/v1/meeting/keywords")
async def api_extract_keywords():
    """提取关键词 - SSE 流式返回"""
    # 这里需要从请求体获取 text，但 FastAPI SSE 处理较复杂
    # 使用简化的同步方式
    async def generate():
        yield f"data: {json.dumps({'type': 'error', 'message': '请使用 /meeting/process 接口处理'})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@app.post("/api/v1/meeting/translate")
async def api_translate():
    """翻译 - SSE 流式返回"""
    async def generate():
        yield f"data: {json.dumps({'type': 'error', 'message': '请使用 /meeting/process 接口处理'})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@app.post("/api/v1/meeting/process")
async def process_meeting(request: Request):
    """
    一站式处理会议内容：提取关键词、翻译、生成思维导图
    SSE 流式返回
    支持 JSON body
    """
    # 尝试解析 JSON body
    try:
        body = await request.json()
        text = body.get("text", "")
        target_language = body.get("target_language", "en-US")
    except Exception:
        # 尝试解析 Form data
        form_data = await request.form()
        text = form_data.get("text", "")
        target_language = form_data.get("target_language", "en-US")
    
    # 如果 text 为空，返回错误
    if not text or text.strip() == "":
        async def generate():
            yield f"data: {json.dumps({'type': 'error', 'content': 'text 参数不能为空'})}\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(generate(), media_type="text/event-stream")
    
    async def generate():
        # 1. 提取关键词
        yield f"data: {json.dumps({'type': 'status', 'content': '正在提取关键词...'})}\n\n"
        keywords_text = ""
        try:
            async for chunk in extract_keywords(text):
                keywords_text += chunk
                yield f"data: {json.dumps({'type': 'keywords', 'content': chunk})}\n\n"
        except Exception as e:
            print(f"关键词提取失败: {e}")
            keywords_text = "关键词提取失败"
        yield f"data: {json.dumps({'type': 'keywords_done', 'content': keywords_text})}\n\n"

        # 2. 翻译
        yield f"data: {json.dumps({'type': 'status', 'content': '正在翻译...'})}\n\n"
        translation_text = ""
        try:
            async for chunk in translate_text(text, target_language):
                translation_text += chunk
                yield f"data: {json.dumps({'type': 'translation', 'content': chunk})}\n\n"
        except Exception as e:
            print(f"翻译失败: {e}")
            translation_text = "翻译失败"
        yield f"data: {json.dumps({'type': 'translation_done', 'content': translation_text})}\n\n"

        # 3. 生成思维导图
        yield f"data: {json.dumps({'type': 'status', 'content': '正在生成思维导图...'})}\n\n"
        mindmap_text = ""
        try:
            async for chunk in generate_mindmap(text):
                mindmap_text += chunk
                yield f"data: {json.dumps({'type': 'mindmap', 'content': chunk})}\n\n"
        except Exception as e:
            print(f"思维导图生成失败: {e}")
            mindmap_text = "思维导图生成失败"
        yield f"data: {json.dumps({'type': 'mindmap_done', 'content': mindmap_text, 'keywords': keywords_text})}\n\n"

        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@app.post("/api/v1/meeting/transcribe")
async def api_transcribe(audio_url: str = Form(...)):
    """转文字"""
    async def generate():
        async for chunk in transcribe_audio(audio_url):
            yield f"data: {json.dumps({'type': 'text', 'content': chunk})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@app.post("/api/v1/meeting/segment")
async def upload_segment(file: UploadFile = File(...)):
    """接收音频片段并保存"""
    # 生成唯一文件名
    file_ext = file.filename.split(".")[-1] if "." in file.filename else "webm"
    file_key = f"{uuid.uuid4()}.{file_ext}"
    file_path = f"./uploads/{file_key}"

    os.makedirs("./uploads", exist_ok=True)

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    return {
        "success": True,
        "data": {
            "file_key": file_key,
            "audio_url": f"/uploads/{file_key}",
        }
    }


# ============== 辅助函数 ==============

def _record_to_dict(record: RecordingRecord) -> dict:
    """将数据库记录转换为字典"""
    keywords = []
    try:
        keywords = json.loads(record.keywords) if record.keywords else []
    except json.JSONDecodeError:
        keywords = []

    return {
        "id": record.id,
        "userId": record.user_id,
        "audioUrl": record.audio_url,
        "fileKey": record.file_key,
        "text": record.text,
        "keywords": keywords,
        "mindmap": record.mindmap,
        "translation": record.translation,
        "targetLanguage": record.target_language,
        "sourceLanguage": record.source_language,
        "duration": record.duration,
        "createdAt": record.created_at.isoformat() if record.created_at else None,
        "updatedAt": record.updated_at.isoformat() if record.updated_at else None,
    }


# ============== 启动 ==============

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "9091"))
    uvicorn.run(app, host="0.0.0.0", port=port)
