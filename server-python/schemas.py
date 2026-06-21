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


class UserProfileUpdate(BaseModel):
    username: Optional[str] = Field(None, min_length=3, description="用户名")
    phone: Optional[str] = Field(None, description="手机号")
    bio: Optional[str] = Field(None, max_length=500, description="简介")
    gender: Optional[str] = Field(None, pattern="^(male|female|other)$", description="性别")
    birthday: Optional[str] = Field(None, description="生日 YYYY-MM-DD")
    location: Optional[str] = Field(None, max_length=100, description="所在地")
    avatar_url: Optional[str] = Field(None, description="头像URL")
    cover_url: Optional[str] = Field(None, description="封面URL")


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    phone: Optional[str] = None
    bio: Optional[str] = None
    gender: Optional[str] = None
    birthday: Optional[date] = None
    location: Optional[str] = None
    avatar_url: Optional[str] = None
    cover_url: Optional[str] = None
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


# ==================== 学习流 Schemas ====================

from datetime import date


# 笔记 Schemas
class NoteBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    source_type: str = Field(default="manual")
    source_url: Optional[str] = None


class NoteCreate(NoteBase):
    pass


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    content: Optional[str] = Field(None, min_length=1)


class NoteResponse(NoteBase):
    id: int
    user_id: int
    summary: Optional[str] = None
    keywords: List[str] = []
    is_processed: bool = False
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class NoteAnalyzeRequest(BaseModel):
    extract_questions: bool = Field(default=True)


class NoteAnalyzeResponse(BaseModel):
    summary: str
    knowledge_points: List[dict]
    keywords: List[str]
    questions: List[dict]
    cards_count: int = 0


class NoteCreateAndAnalyzeResponse(BaseModel):
    """创建笔记并自动分析后，返回笔记 + 生成的卡片"""
    note: NoteResponse
    analysis: NoteAnalyzeResponse
    message: str


# 知识卡片 Schemas
class KnowledgeCardBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    difficulty: int = Field(default=3, ge=1, le=5)
    category: Optional[str] = None


class KnowledgeCardCreate(KnowledgeCardBase):
    note_id: int
    keywords: List[str] = []


class KnowledgeCardUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    difficulty: Optional[int] = Field(None, ge=1, le=5)
    category: Optional[str] = None
    keywords: Optional[List[str]] = None


class KnowledgeCardResponse(KnowledgeCardBase):
    id: int
    note_id: int
    user_id: int
    keywords: List[str] = []
    review_count: int = 0
    last_review_at: Optional[datetime] = None
    next_review_at: Optional[datetime] = None
    created_at: datetime
    is_due: bool = False

    class Config:
        from_attributes = True


class ReviewSubmitRequest(BaseModel):
    result: str = Field(..., pattern="^(again|hard|good|easy)$")


class ReviewSubmitResponse(BaseModel):
    card_id: int
    next_review_at: datetime
    interval_days: int
    message: str


# 错题本 Schemas
class WrongQuestionBase(BaseModel):
    question: str = Field(..., min_length=1)
    answer: str = Field(..., min_length=1)
    wrong_answer: Optional[str] = None
    reason: Optional[str] = None
    category: Optional[str] = None


class WrongQuestionCreate(WrongQuestionBase):
    card_id: Optional[int] = None
    note_id: Optional[int] = None


class WrongQuestionUpdate(BaseModel):
    question: Optional[str] = None
    answer: Optional[str] = None
    wrong_answer: Optional[str] = None
    reason: Optional[str] = None
    category: Optional[str] = None
    mastered: Optional[bool] = None


class WrongQuestionResponse(WrongQuestionBase):
    id: int
    user_id: int
    card_id: Optional[int] = None
    note_id: Optional[int] = None
    times_reviewed: int = 0
    mastered: bool = False
    last_reviewed_at: Optional[datetime] = None
    next_review_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class WrongQuestionReviewRequest(BaseModel):
    was_correct: bool
    confidence: Optional[int] = Field(None, ge=1, le=5)


# 打卡 Schemas
class CheckInBase(BaseModel):
    cards_reviewed: int = 0
    questions_solved: int = 0
    time_spent: int = 0
    notes_count: int = 0
    new_cards_added: int = 0


class CheckInCreate(CheckInBase):
    pass


class CheckInResponse(CheckInBase):
    id: int
    user_id: int
    date: date
    streak_days: int = 0
    status: str = "completed"
    created_at: datetime

    class Config:
        from_attributes = True


class CheckInStatsResponse(BaseModel):
    total_days: int
    current_streak: int
    longest_streak: int
    this_week_days: int
    this_month_days: int
    total_cards_reviewed: int
    total_questions_solved: int


# 复习计划 Schemas
class ReviewPlanBase(BaseModel):
    date: date


class ReviewPlanResponse(ReviewPlanBase):
    id: int
    user_id: int
    cards_to_review: List[int] = []
    questions_to_review: List[int] = []
    cards_completed: int = 0
    questions_completed: int = 0
    status: str = "pending"
    progress: float = 0.0
    total_items: int = 0
    completed_items: int = 0
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ReviewPlanDetailResponse(ReviewPlanResponse):
    cards: List[KnowledgeCardResponse] = []
    questions: List[WrongQuestionResponse] = []


class DailyPlanResponse(BaseModel):
    date: date
    total_cards: int
    total_questions: int
    plan: Optional[ReviewPlanResponse] = None
    check_in: Optional[CheckInResponse] = None
    motivational_message: str


# 学习概览 Schemas
class LearningOverviewResponse(BaseModel):
    today_plan: Optional[ReviewPlanResponse] = None
    today_check_in: Optional[CheckInResponse] = None
    cards_to_review_today: int = 0
    questions_to_review_today: int = 0
    streak_days: int = 0
    total_cards: int = 0
    total_wrong_questions: int = 0
    mastery_rate: float = 0.0
    motivational_message: Optional[str] = None
