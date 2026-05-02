"""
全链路学习流自动化 - Pydantic Schemas
用于 API 请求/响应的数据验证
"""

from datetime import datetime, date
from typing import List, Optional, Any
from pydantic import BaseModel, Field


# ==================== 笔记 Schemas ====================

class NoteBase(BaseModel):
    """笔记基础 schema"""
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    source_type: str = Field(default="manual")
    source_url: Optional[str] = None


class NoteCreate(NoteBase):
    """创建笔记"""
    pass


class NoteUpdate(BaseModel):
    """更新笔记"""
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    content: Optional[str] = Field(None, min_length=1)


class NoteResponse(NoteBase):
    """笔记响应"""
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
    """AI 分析笔记请求"""
    extract_questions: bool = Field(default=True, description="是否提取可能的问题")


class NoteAnalyzeResponse(BaseModel):
    """AI 分析结果响应"""
    summary: str
    knowledge_points: List[dict]
    keywords: List[str]
    questions: List[dict]


# ==================== 知识卡片 Schemas ====================

class KnowledgeCardBase(BaseModel):
    """知识卡片基础 schema"""
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    difficulty: int = Field(default=3, ge=1, le=5)
    category: Optional[str] = None


class KnowledgeCardCreate(KnowledgeCardBase):
    """创建知识卡片"""
    note_id: int
    keywords: List[str] = []


class KnowledgeCardUpdate(BaseModel):
    """更新知识卡片"""
    title: Optional[str] = None
    content: Optional[str] = None
    difficulty: Optional[int] = Field(None, ge=1, le=5)
    category: Optional[str] = None
    keywords: Optional[List[str]] = None


class KnowledgeCardResponse(KnowledgeCardBase):
    """知识卡片响应"""
    id: int
    note_id: int
    user_id: int
    keywords: List[str] = []
    review_count: int = 0
    last_review_at: Optional[datetime] = None
    next_review_at: Optional[datetime] = None
    created_at: datetime
    is_due: bool = False  # 是否到期复习

    class Config:
        from_attributes = True


class ReviewSubmitRequest(BaseModel):
    """提交复习结果请求"""
    result: str = Field(..., pattern="^(again|hard|good|easy)$")


class ReviewSubmitResponse(BaseModel):
    """复习结果响应"""
    card_id: int
    next_review_at: datetime
    interval_days: int
    message: str


# ==================== 错题本 Schemas ====================

class WrongQuestionBase(BaseModel):
    """错题基础 schema"""
    question: str = Field(..., min_length=1)
    answer: str = Field(..., min_length=1)
    wrong_answer: Optional[str] = None
    reason: Optional[str] = None
    category: Optional[str] = None


class WrongQuestionCreate(WrongQuestionBase):
    """创建错题"""
    card_id: Optional[int] = None
    note_id: Optional[int] = None


class WrongQuestionUpdate(BaseModel):
    """更新错题"""
    question: Optional[str] = None
    answer: Optional[str] = None
    wrong_answer: Optional[str] = None
    reason: Optional[str] = None
    category: Optional[str] = None
    mastered: Optional[bool] = None


class WrongQuestionResponse(WrongQuestionBase):
    """错题响应"""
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
    """错题复习请求"""
    was_correct: bool
    confidence: Optional[int] = Field(None, ge=1, le=5)


# ==================== 打卡 Schemas ====================

class CheckInBase(BaseModel):
    """打卡基础 schema"""
    cards_reviewed: int = 0
    questions_solved: int = 0
    time_spent: int = 0  # 分钟
    notes_count: int = 0
    new_cards_added: int = 0


class CheckInCreate(CheckInBase):
    """创建打卡"""
    pass


class CheckInResponse(CheckInBase):
    """打卡响应"""
    id: int
    user_id: int
    date: date
    streak_days: int = 0
    status: str = "completed"
    created_at: datetime

    class Config:
        from_attributes = True


class CheckInStatsResponse(BaseModel):
    """打卡统计响应"""
    total_days: int
    current_streak: int
    longest_streak: int
    this_week_days: int
    this_month_days: int
    total_cards_reviewed: int
    total_questions_solved: int


# ==================== 复习计划 Schemas ====================

class ReviewPlanBase(BaseModel):
    """复习计划基础 schema"""
    date: date


class ReviewPlanResponse(ReviewPlanBase):
    """复习计划响应"""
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
    """复习计划详情（包含卡片和错题信息）"""
    cards: List[KnowledgeCardResponse] = []
    questions: List[WrongQuestionResponse] = []


class DailyPlanResponse(BaseModel):
    """每日计划概览"""
    date: date
    total_cards: int
    total_questions: int
    plan: Optional[ReviewPlanResponse] = None
    check_in: Optional[CheckInResponse] = None
    motivational_message: str


# ==================== 学习习惯 Schemas ====================

class LearningHabitBase(BaseModel):
    """学习习惯基础 schema"""
    name: str = Field(..., min_length=1, max_length=100)
    target_type: str = Field(..., pattern="^(cards|questions|time)$")
    target_value: int = Field(default=10, ge=1)
    unit: Optional[str] = None


class LearningHabitCreate(LearningHabitBase):
    """创建学习习惯"""
    reminder_enabled: bool = True
    reminder_times: List[str] = ["09:00", "14:00", "19:00"]


class LearningHabitUpdate(BaseModel):
    """更新学习习惯"""
    name: Optional[str] = None
    target_type: Optional[str] = None
    target_value: Optional[int] = None
    unit: Optional[str] = None
    reminder_enabled: Optional[bool] = None
    reminder_times: Optional[List[str]] = None
    is_active: Optional[bool] = None


class LearningHabitResponse(LearningHabitBase):
    """学习习惯响应"""
    id: int
    user_id: int
    reminder_enabled: bool = True
    reminder_times: List[str] = []
    is_active: bool = True
    current_streak: int = 0
    longest_streak: int = 0
    created_at: datetime

    class Config:
        from_attributes = True


# ==================== 学习统计 Schemas ====================

class LearningStatsResponse(BaseModel):
    """学习统计响应"""
    id: int
    user_id: int
    date: date
    notes_created: int = 0
    cards_created: int = 0
    cards_reviewed: int = 0
    questions_solved: int = 0
    questions_mastered: int = 0
    time_spent: int = 0
    achievements: List[str] = []

    class Config:
        from_attributes = True


class LearningOverviewResponse(BaseModel):
    """学习概览响应"""
    today_plan: Optional[ReviewPlanResponse] = None
    today_check_in: Optional[CheckInResponse] = None
    cards_to_review_today: int = 0
    questions_to_review_today: int = 0
    streak_days: int = 0
    total_cards: int = 0
    total_wrong_questions: int = 0
    mastery_rate: float = 0.0  # 掌握率


# ==================== 批量操作 Schemas ====================

class BatchReviewRequest(BaseModel):
    """批量复习请求"""
    card_ids: List[int] = Field(..., min_items=1)
    results: List[str] = Field(..., description="与 card_ids 对应的复习结果")


class BatchCheckInRequest(BaseModel):
    """批量打卡请求"""
    date: date
    records: List[dict]  # [{type: 'card'|'question', id: int}]


# ==================== 通用响应 Schemas ====================

class MessageResponse(BaseModel):
    """通用消息响应"""
    message: str
    success: bool = True


class PaginatedResponse(BaseModel):
    """分页响应"""
    items: List[Any] = []
    total: int
    page: int
    page_size: int
    total_pages: int
