"""
会议录音处理路由
- 录音结束后异步处理：转写、摘要、关键词、思维导图、翻译
"""
import asyncio
import json
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import StreamingResponse
from typing import Optional
from qwen_service import (
    generate_summary,
    extract_keywords,
    generate_mindmap,
    translate,
    chat_about_content,
    asr_transcribe,
)

router = APIRouter(prefix="/api/v1/meeting", tags=["meeting"])


async def sse_stream(segments: list):
    """将处理结果列表转换为 SSE 流"""
    for segment in segments:
        yield f"data: {json.dumps(segment, ensure_ascii=False)}\n\n"
        await asyncio.sleep(0.1)
    yield "data: [DONE]\n\n"


@router.post("/process")
async def process_meeting(
    file: UploadFile = File(...),
    fullText: Optional[str] = Form(None),
    targetLanguage: Optional[str] = Form("en-US"),
):
    """
    录音结束后全量处理会议音频
    SSE 流式返回：text → summary → keywords → mindmap → translation
    """
    segments = []
    text_content = ""

    # 1. 如果没有传入 fullText，对音频做 ASR
    if not fullText or not fullText.strip():
        try:
            audio_bytes = await file.read()
            asr_result = await asr_transcribe(audio_bytes)
            text_content = asr_result.get("text", "")
        except Exception as e:
            text_content = f"[ASR 识别失败: {str(e)}]"
    else:
        text_content = fullText.strip()

    # 发送转写文本
    segments.append({"type": "text", "content": text_content})

    # 2. 生成摘要
    try:
        summary = await generate_summary(text_content)
        segments.append({"type": "summary", "content": summary})
    except Exception:
        pass

    # 3. 提取关键词
    try:
        keywords = await extract_keywords(text_content)
        segments.append({"type": "keywords", "content": keywords})
    except Exception:
        segments.append({"type": "keywords", "content": []})

    # 4. 生成思维导图
    try:
        mindmap = await generate_mindmap(text_content)
        # 流式发送思维导图（大文本分块）
        chunk_size = 50
        for i in range(0, len(mindmap), chunk_size):
            chunk = mindmap[i:i + chunk_size]
            segments.append({"type": "mindmap", "content": chunk})
    except Exception:
        segments.append({"type": "mindmap", "content": ""})

    # 5. 翻译（如果目标语言非中文）
    if targetLanguage and not targetLanguage.startswith("zh"):
        try:
            translation = await translate(text_content, targetLanguage)
            chunk_size = 50
            for i in range(0, len(translation), chunk_size):
                chunk = translation[i:i + chunk_size]
                segments.append({"type": "translation", "content": chunk})
        except Exception:
            pass

    return StreamingResponse(
        sse_stream(segments),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/chat")
async def chat_with_meeting(request: dict):
    """
    AI 对话：针对会议内容问答
    """
    text = request.get("text", "")
    question = request.get("question", "")
    history = request.get("history", [])

    if not text or not question:
        raise HTTPException(status_code=400, detail="text and question required")

    try:
        answer = await chat_about_content(text, question, history)
        return {"success": True, "answer": answer}
    except Exception as e:
        return {"success": False, "answer": f"回答失败: {str(e)}"}


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
):
    """
    单独转写音频（在记录详情页使用）
    """
    try:
        audio_bytes = await file.read()
        result = await asr_transcribe(audio_bytes)
        text = result.get("text", "")
        segments = [
            {"type": "text", "content": text},
        ]
        return StreamingResponse(
            sse_stream(segments),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/keywords")
async def extract_keywords_endpoint(request: dict):
    """提取关键词"""
    text = request.get("text", "")
    if not text:
        raise HTTPException(status_code=400, detail="text required")

    try:
        keywords = await extract_keywords(text)
        segments = [
            {"type": "keywords", "content": keywords},
        ]
        return StreamingResponse(
            sse_stream(segments),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/translate")
async def translate_text(request: dict):
    """翻译文本"""
    text = request.get("text", "")
    target_language = request.get("targetLanguage", "en-US")

    if not text:
        raise HTTPException(status_code=400, detail="text required")

    try:
        translation = await translate(text, target_language)
        segments = [
            {"type": "translation", "content": translation},
        ]
        return StreamingResponse(
            sse_stream(segments),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
