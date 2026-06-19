"""
全链路学习流 - 错题本模块 API
提供错题的 CRUD 和复习巩固功能
"""

from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models import WrongQuestion, KnowledgeCard, Note
from schemas import (
    WrongQuestionCreate, WrongQuestionUpdate, WrongQuestionResponse,
    WrongQuestionReviewRequest
)
from routes.auth import get_current_user
from models import User

router = APIRouter(prefix="/api/v1/wrong-questions", tags=["错题本模块"])


# 错题复习间隔（比知识卡片更频繁）
WRONG_QUESTION_INTERVALS = {
    0: 1,   # 首次复习
    1: 1,   # 第2次复习（当天再复习）
    2: 3,   # 第3次复习
    3: 7,   # 第4次复习
    4: 15,  # 第5次复习
}


def calculate_next_review(times_reviewed: int, was_correct: bool) -> datetime:
    """计算错题下次复习时间"""
    if was_correct:
        # 答对了，延长间隔
        interval = WRONG_QUESTION_INTERVALS.get(min(times_reviewed, 4), 15)
        return datetime.utcnow() + timedelta(days=interval)
    else:
        # 答错了，明天继续
        return datetime.utcnow() + timedelta(days=1)


@router.post("", response_model=WrongQuestionResponse, summary="添加错题")
def create_wrong_question(
    question_data: WrongQuestionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """添加新的错题记录"""
    # 验证关联的笔记（如果指定了）
    if question_data.note_id:
        note = db.query(Note).filter(
            Note.id == question_data.note_id,
            Note.user_id == current_user.id
        ).first()
        if not note:
            raise HTTPException(status_code=404, detail="关联的笔记不存在")
    
    # 验证关联的知识卡片（如果指定了）
    if question_data.card_id:
        card = db.query(KnowledgeCard).filter(
            KnowledgeCard.id == question_data.card_id,
            KnowledgeCard.user_id == current_user.id
        ).first()
        if not card:
            raise HTTPException(status_code=404, detail="关联的知识卡片不存在")
    
    question = WrongQuestion(
        user_id=current_user.id,
        card_id=question_data.card_id,
        note_id=question_data.note_id,
        question=question_data.question,
        answer=question_data.answer,
        wrong_answer=question_data.wrong_answer,
        reason=question_data.reason,
        category=question_data.category,
        next_review_at=datetime.utcnow(),  # 错题立即可复习
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    
    return question


@router.get("", response_model=List[WrongQuestionResponse], summary="获取错题列表")
def get_wrong_questions(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    category: Optional[str] = None,
    mastered: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取当前用户的错题列表"""
    query = db.query(WrongQuestion).filter(WrongQuestion.user_id == current_user.id)
    
    if category:
        query = query.filter(WrongQuestion.category == category)
    if mastered is not None:
        query = query.filter(WrongQuestion.mastered == mastered)
    
    questions = query.order_by(WrongQuestion.created_at.desc()).offset(skip).limit(limit).all()
    return questions


@router.get("/today", response_model=List[WrongQuestionResponse], summary="获取今日待复习错题")
def get_today_wrong_questions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取今日需要复习的错题"""
    now = datetime.utcnow()
    
    questions = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id,
        WrongQuestion.mastered == False,
        (WrongQuestion.next_review_at == None) | (WrongQuestion.next_review_at <= now)
    ).order_by(WrongQuestion.next_review_at.asc().nullsfirst()).limit(10).all()
    
    return questions


@router.get("/due-count", summary="获取待复习错题数量")
def get_due_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取今日到期复习的错题数量"""
    now = datetime.utcnow()
    
    count = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id,
        WrongQuestion.mastered == False,
        (WrongQuestion.next_review_at == None) | (WrongQuestion.next_review_at <= now)
    ).count()
    
    return {"count": count}


@router.get("/{question_id}", response_model=WrongQuestionResponse, summary="获取错题详情")
def get_wrong_question(
    question_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取指定错题的详细信息"""
    question = db.query(WrongQuestion).filter(
        WrongQuestion.id == question_id,
        WrongQuestion.user_id == current_user.id
    ).first()
    
    if not question:
        raise HTTPException(status_code=404, detail="错题不存在")
    
    return question


@router.put("/{question_id}", response_model=WrongQuestionResponse, summary="更新错题")
def update_wrong_question(
    question_id: int,
    question_data: WrongQuestionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """更新错题内容"""
    question = db.query(WrongQuestion).filter(
        WrongQuestion.id == question_id,
        WrongQuestion.user_id == current_user.id
    ).first()
    
    if not question:
        raise HTTPException(status_code=404, detail="错题不存在")
    
    # 更新字段
    update_data = question_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(question, field, value)
    
    question.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(question)
    
    return question


@router.delete("/{question_id}", summary="删除错题")
def delete_wrong_question(
    question_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """删除错题"""
    question = db.query(WrongQuestion).filter(
        WrongQuestion.id == question_id,
        WrongQuestion.user_id == current_user.id
    ).first()
    
    if not question:
        raise HTTPException(status_code=404, detail="错题不存在")
    
    db.delete(question)
    db.commit()
    return {"message": "错题删除成功"}


@router.post("/{question_id}/review", response_model=dict, summary="复习错题")
def review_wrong_question(
    question_id: int,
    review_data: WrongQuestionReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """复习错题，记录结果并更新下次复习时间"""
    question = db.query(WrongQuestion).filter(
        WrongQuestion.id == question_id,
        WrongQuestion.user_id == current_user.id
    ).first()
    
    if not question:
        raise HTTPException(status_code=404, detail="错题不存在")
    
    # 计算下次复习时间
    next_review_at = calculate_next_review(question.times_reviewed, review_data.was_correct)
    
    # 更新错题状态
    question.times_reviewed += 1
    question.last_reviewed_at = datetime.utcnow()
    question.next_review_at = next_review_at
    
    # 判断是否已掌握（连续答对3次视为掌握）
    if review_data.was_correct:
        if question.times_reviewed >= 3:  # 连续答对3次
            question.mastered = True
    
    question.updated_at = datetime.utcnow()
    db.commit()
    
    # 生成反馈
    if question.mastered:
        message = "太棒了！这道题你已经完全掌握了！"
    elif review_data.was_correct:
        message = "这次答对了，继续保持！"
    else:
        message = "没关系，再接再厉，明天继续复习！"
    
    return {
        "question_id": question.id,
        "was_correct": review_data.was_correct,
        "next_review_at": next_review_at,
        "times_reviewed": question.times_reviewed,
        "mastered": question.mastered,
        "message": message,
    }


@router.post("/from-card/{card_id}", response_model=WrongQuestionResponse, summary="从知识卡片创建错题")
def create_from_card(
    card_id: int,
    question: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """从知识卡片创建一个新的错题"""
    card = db.query(KnowledgeCard).filter(
        KnowledgeCard.id == card_id,
        KnowledgeCard.user_id == current_user.id
    ).first()
    
    if not card:
        raise HTTPException(status_code=404, detail="知识卡片不存在")
    
    wrong_question = WrongQuestion(
        user_id=current_user.id,
        card_id=card.id,
        note_id=card.note_id,
        question=question,
        answer=card.content,
        category=card.category,
        next_review_at=datetime.utcnow(),
    )
    db.add(wrong_question)
    db.commit()
    db.refresh(wrong_question)
    
    return wrong_question


@router.get("/stats/summary", summary="获取错题统计")
def get_wrong_questions_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取错题的统计信息"""
    questions = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id
    ).all()
    
    total = len(questions)
    mastered = sum(1 for q in questions if q.mastered)
    due_count = sum(1 for q in questions if not q.mastered and 
                     (q.next_review_at is None or q.next_review_at <= datetime.utcnow()))
    
    return {
        "total": total,
        "mastered": mastered,
        "due_today": due_count,
        "mastery_rate": round(mastered / total * 100, 1) if total > 0 else 0,
    }
