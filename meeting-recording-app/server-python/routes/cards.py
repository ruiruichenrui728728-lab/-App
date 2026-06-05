"""
全链路学习流 - 知识卡片模块 API
提供知识卡片的 CRUD 和复习功能
"""

from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models import KnowledgeCard, ReviewRecord, Note
from schemas import (
    KnowledgeCardCreate, KnowledgeCardUpdate, KnowledgeCardResponse,
    ReviewSubmitRequest, ReviewSubmitResponse
)
from qwen_learning_service import LearningAIService
from routes.auth import get_current_user
from models import User

router = APIRouter(prefix="/api/v1/cards", tags=["知识卡片模块"])


# 艾宾浩斯遗忘曲线复习间隔（天数）
REVIEW_INTERVALS = {
    0: 1,   # 首次复习
    1: 3,   # 第2次复习
    2: 7,   # 第3次复习
    3: 15,  # 第4次复习
    4: 30,  # 第5次复习
}


def calculate_next_review(review_count: int, result: str, current_interval: int = None) -> tuple:
    """
    根据复习结果计算下次复习时间和间隔
    
    Args:
        review_count: 当前复习次数
        result: 复习结果 (again/hard/good/easy)
        current_interval: 当前间隔
    
    Returns:
        (next_review_at, interval_days)
    """
    # 基础间隔
    base_interval = REVIEW_INTERVALS.get(review_count, 30)
    
    # 根据结果调整间隔倍数
    multipliers = {
        'again': 0.5,   # 完全忘记，缩短间隔
        'hard': 0.7,    # 困难，略微缩短
        'good': 1.0,    # 一般，正常间隔
        'easy': 1.5,    # 简单，延长间隔
    }
    
    multiplier = multipliers.get(result, 1.0)
    interval_days = max(1, int(base_interval * multiplier))
    
    next_review_at = datetime.utcnow() + timedelta(days=interval_days)
    
    return next_review_at, interval_days


@router.post("", response_model=KnowledgeCardResponse, summary="创建知识卡片")
def create_card(
    card_data: KnowledgeCardCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """手动创建知识卡片"""
    # 验证关联的笔记存在
    note = db.query(Note).filter(
        Note.id == card_data.note_id,
        Note.user_id == current_user.id
    ).first()
    
    if not note:
        raise HTTPException(status_code=404, detail="关联的笔记不存在")
    
    card = KnowledgeCard(
        note_id=card_data.note_id,
        user_id=current_user.id,
        title=card_data.title,
        content=card_data.content,
        keywords=card_data.keywords,
        difficulty=card_data.difficulty,
        category=card_data.category,
        next_review_at=datetime.utcnow(),  # 新卡片立即可复习
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    
    return card


@router.get("", response_model=List[KnowledgeCardResponse], summary="获取知识卡片列表")
def get_cards(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    category: Optional[str] = None,
    difficulty: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取当前用户的所有知识卡片"""
    query = db.query(KnowledgeCard).filter(KnowledgeCard.user_id == current_user.id)
    
    if category:
        query = query.filter(KnowledgeCard.category == category)
    if difficulty:
        query = query.filter(KnowledgeCard.difficulty == difficulty)
    
    cards = query.order_by(KnowledgeCard.created_at.desc()).offset(skip).limit(limit).all()
    
    return [
        KnowledgeCardResponse(
            id=card.id,
            note_id=card.note_id,
            user_id=card.user_id,
            title=card.title,
            content=card.content,
            difficulty=card.difficulty,
            category=card.category,
            keywords=card.keywords or [],
            review_count=card.review_count,
            last_review_at=card.last_review_at,
            next_review_at=card.next_review_at,
            created_at=card.created_at,
            is_due=card.is_due_for_review if hasattr(card, 'is_due_for_review') else False,
        )
        for card in cards
    ]


@router.get("/today", response_model=List[KnowledgeCardResponse], summary="获取今日待复习卡片")
def get_today_cards(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取今日需要复习的知识卡片"""
    now = datetime.utcnow()
    
    # 查询到期复习的卡片
    cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        (KnowledgeCard.next_review_at == None) | (KnowledgeCard.next_review_at <= now)
    ).order_by(KnowledgeCard.next_review_at.asc().nullsfirst()).limit(20).all()
    
    return [
        KnowledgeCardResponse(
            id=card.id,
            note_id=card.note_id,
            user_id=card.user_id,
            title=card.title,
            content=card.content,
            difficulty=card.difficulty,
            category=card.category,
            keywords=card.keywords or [],
            review_count=card.review_count,
            last_review_at=card.last_review_at,
            next_review_at=card.next_review_at,
            created_at=card.created_at,
            is_due=True,
        )
        for card in cards
    ]


@router.get("/due-count", summary="获取待复习卡片数量")
def get_due_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取今日到期复习的卡片数量"""
    now = datetime.utcnow()
    
    count = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        (KnowledgeCard.next_review_at == None) | (KnowledgeCard.next_review_at <= now)
    ).count()
    
    return {"count": count}


@router.get("/{card_id}", response_model=KnowledgeCardResponse, summary="获取卡片详情")
def get_card(
    card_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取指定知识卡片的详细信息"""
    card = db.query(KnowledgeCard).filter(
        KnowledgeCard.id == card_id,
        KnowledgeCard.user_id == current_user.id
    ).first()
    
    if not card:
        raise HTTPException(status_code=404, detail="知识卡片不存在")
    
    return card


@router.put("/{card_id}", response_model=KnowledgeCardResponse, summary="更新知识卡片")
def update_card(
    card_id: int,
    card_data: KnowledgeCardUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """更新知识卡片内容"""
    card = db.query(KnowledgeCard).filter(
        KnowledgeCard.id == card_id,
        KnowledgeCard.user_id == current_user.id
    ).first()
    
    if not card:
        raise HTTPException(status_code=404, detail="知识卡片不存在")
    
    # 更新字段
    update_data = card_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(card, field, value)
    
    card.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(card)
    
    return card


@router.delete("/{card_id}", summary="删除知识卡片")
def delete_card(
    card_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """删除知识卡片"""
    card = db.query(KnowledgeCard).filter(
        KnowledgeCard.id == card_id,
        KnowledgeCard.user_id == current_user.id
    ).first()
    
    if not card:
        raise HTTPException(status_code=404, detail="知识卡片不存在")
    
    db.delete(card)
    db.commit()
    return {"message": "知识卡片删除成功"}


@router.post("/{card_id}/review", response_model=ReviewSubmitResponse, summary="提交复习结果")
def submit_review(
    card_id: int,
    review_data: ReviewSubmitRequest,
    time_spent: int = Query(0, ge=0, description="复习用时（秒）"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """提交卡片复习结果，计算下次复习时间"""
    card = db.query(KnowledgeCard).filter(
        KnowledgeCard.id == card_id,
        KnowledgeCard.user_id == current_user.id
    ).first()
    
    if not card:
        raise HTTPException(status_code=404, detail="知识卡片不存在")
    
    # 计算下次复习时间
    next_review_at, interval_days = calculate_next_review(
        card.review_count,
        review_data.result
    )
    
    # 创建复习记录
    review_record = ReviewRecord(
        card_id=card.id,
        user_id=current_user.id,
        result=review_data.result,
        time_spent=time_spent,
        was_correct=review_data.result in ['good', 'easy'],
    )
    db.add(review_record)
    
    # 更新卡片状态
    card.review_count += 1
    card.last_review_at = datetime.utcnow()
    card.next_review_at = next_review_at
    card.updated_at = datetime.utcnow()
    
    db.commit()
    
    # 生成反馈消息
    messages = {
        'again': '忘记了，下次要加油哦！',
        'hard': '有点难，多复习几次就记住了！',
        'good': '掌握得不错，继续保持！',
        'easy': '太棒了，这个知识点已经记住了！',
    }
    
    return ReviewSubmitResponse(
        card_id=card.id,
        next_review_at=next_review_at,
        interval_days=interval_days,
        message=messages.get(review_data.result, '复习完成！'),
    )


@router.get("/stats/summary", summary="获取卡片统计")
def get_cards_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取知识卡片的统计信息"""
    cards = db.query(KnowledgeCard).filter(KnowledgeCard.user_id == current_user.id).all()
    
    total = len(cards)
    mastered = sum(1 for c in cards if c.review_count >= 5)
    due_count = sum(1 for c in cards if hasattr(c, 'is_due_for_review') and c.is_due_for_review)
    
    # 计算平均难度
    avg_difficulty = sum(c.difficulty for c in cards) / total if total > 0 else 0
    
    return {
        "total": total,
        "mastered": mastered,
        "due_today": due_count,
        "mastery_rate": round(mastered / total * 100, 1) if total > 0 else 0,
        "avg_difficulty": round(avg_difficulty, 1),
    }
