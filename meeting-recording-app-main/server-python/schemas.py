from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Any
from datetime import datetime


# ============== 用户相关 ==============
class UserBase(BaseModel):
    username: str = Field(..., min_length=3, description="用户名")
    email: EmailStr = Field(..., description="邮箱")
    phone: Optional[str] = Field(None, description="手机号")


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, description="密码")


class UserLogin(BaseModel):
    email: EmailStr = Field(..., description="邮箱")
    password: str = Field(..., min_length=1, description="密码")


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    phone: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    recording_count: int = 0

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    success: bool = True
    message: str
    token: Optional[str] = None
    user: Optional[UserResponse] = None


# ============== 录音记录相关 ==============
class RecordingRecordBase(BaseModel):
    text: Optional[str] = None
    keywords: Optional[List[str]] = None
    mindmap: Optional[str] = None
    translation: Optional[str] = None
    target_language: Optional[str] = "en-US"
    source_language: Optional[str] = None
    duration: Optional[int] = None
    audio_url: str
    file_key: Optional[str] = None


class RecordingRecordCreate(BaseModel):
    text: Optional[str] = None
    keywords: Optional[List[str]] = None
    mindmap: Optional[str] = None
    translation: Optional[str] = None
    target_language: Optional[str] = "en-US"
    source_language: Optional[str] = None
    duration: Optional[int] = None
    audio_url: str
    file_key: Optional[str] = None


class RecordingRecordUpdate(BaseModel):
    text: Optional[str] = None
    keywords: Optional[List[str]] = None
    mindmap: Optional[str] = None
    translation: Optional[str] = None
    target_language: Optional[str] = None


class RecordingRecordResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    audio_url: str
    file_key: Optional[str] = None
    text: Optional[str] = None
    keywords: Optional[List[str]] = None
    mindmap: Optional[str] = None
    translation: Optional[str] = None
    target_language: Optional[str] = None
    source_language: Optional[str] = None
    duration: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class RecordingRecordListResponse(BaseModel):
    success: bool = True
    data: List[RecordingRecordResponse]


class MessageResponse(BaseModel):
    success: bool = True
    message: str
    data: Optional[Any] = None


class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None


# ============== AI处理相关 ==============
class ProcessRequest(BaseModel):
    target_language: str = "en-US"
    full_text: Optional[str] = None


class TranslateRequest(BaseModel):
    text: str
    target_language: str


class KeywordsRequest(BaseModel):
    text: str


class TranscribeRequest(BaseModel):
    audio_url: str


# ============== 图像识别相关 ==============
class PhotoRecognizeRequest(BaseModel):
    mode: str = "search"  # "search" 或 "translate"
    target_language: Optional[str] = "en-US"


class PhotoRecognizeResponse(BaseModel):
    ocr_text: str
    search_answer: Optional[str] = None
    translation: Optional[str] = None
