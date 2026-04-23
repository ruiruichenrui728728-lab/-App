import base64
import io
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from typing import Optional
from pydantic import BaseModel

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

# 生成答案请求和响应模型
class GenerateAnswerRequest(BaseModel):
    question: str
    questionType: Optional[str] = ""
    material: str


class GenerateAnswerResponse(BaseModel):
    answer: str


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


@router.post("/generate-answer", response_model=GenerateAnswerResponse)
async def generate_answer(request: GenerateAnswerRequest):
    """生成题目答案接口"""
    if not request.question or not request.material:
        raise HTTPException(status_code=400, detail="缺少必要参数")
    
    try:
        answer = await qwen_service.generate_answer(
            request.question,
            request.questionType or "",
            request.material
        )
        return GenerateAnswerResponse(answer=answer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"生成答案失败: {str(e)}")


class GenerateQuestionsResponse(BaseModel):
    questions: str


@router.post("/generate-questions", response_model=GenerateQuestionsResponse)
async def generate_questions(material: str = Form(...)):
    """生成练习题接口"""
    if not material:
        raise HTTPException(status_code=400, detail="缺少学习材料")
    
    try:
        questions = await qwen_service.generate_questions(material)
        return GenerateQuestionsResponse(questions=questions)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"生成题目失败: {str(e)}")
