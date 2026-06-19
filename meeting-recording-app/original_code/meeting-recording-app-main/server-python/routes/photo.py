import base64
import io
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from typing import Optional

from schemas import PhotoRecognizeResponse
from qwen_service import QwenService

router = APIRouter(prefix="/api/v1/photo", tags=["图像识别"])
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


@router.post("/recognize", response_model=PhotoRecognizeResponse)
async def recognize_photo(
    file: UploadFile = File(...),
    mode: str = Form("search"),
    target_language: str = Form("en-US")
):
    """图像识别接口 (OCR + 搜题/翻译)"""
    if not file:
        raise HTTPException(status_code=400, detail="请上传图片")
    
    # 读取文件内容并转换为base64
    content = await file.read()
    base64_image = base64.b64encode(content).decode("utf-8")
    mime_type = file.content_type or "image/jpeg"
    data_uri = f"data:{mime_type};base64,{base64_image}"
    
    target_lang_name = LANGUAGE_NAMES.get(target_language, "英文")
    
    try:
        result = await qwen_service.image_recognize(data_uri, mode, target_lang_name)
        
        return PhotoRecognizeResponse(
            ocr_text=result.get("ocr_text", ""),
            search_answer=result.get("search_answer"),
            translation=result.get("translation")
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"识别失败: {str(e)}")
