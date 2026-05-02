"""
全链路学习流 - 复习计划模块 API
提供复习计划的生成和管理功能
"""

from datetime import datetime, date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models import ReviewPlan, KnowledgeCard, WrongQuestion, CheckIn
from schemas import ReviewPlanResponse, ReviewPlanDetailResponse, DailyPlanResponse
from routes.auth import get_current_user
from models import User

router = APIRouter(prefix="/api/v1/plans", tags=["复习计划模块"])


@router.get("/today", response_model=DailyPlanResponse, summary="获取今日复习计划")
def get_today_plan(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取今日复习计划概览"""
    today = date.today()
    now = datetime.utcnow()
    
    # 获取今日计划
    plan = db.query(ReviewPlan).filter(
        ReviewPlan.user_id == current_user.id,
        ReviewPlan.date == today
    ).first()
    
    # 获取今日打卡
    check_in = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date == today
    ).first()
    
    # 获取到期复习的卡片数
    cards_to_review = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        (KnowledgeCard.next_review_at == None) | (KnowledgeCard.next_review_at <= now)
    ).count()
    
    # 获取到期复习的错题数
    questions_to_review = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id,
        WrongQuestion.mastered == False,
        (WrongQuestion.next_review_at == None) | (WrongQuestion.next_review_at <= now)
    ).count()
    
    # 生成激励语
    motivational_messages = [
        ("坚持学习，成就更好的自己！", "📚"),
        ("今天的努力，明天的收获！", "💪"),
        ("学习是一场马拉松，坚持就是胜利！", "🏃"),
        ("掌握知识，改变命运！", "🌟"),
        ("每天进步一点点，成功就在眼前！", "🚀"),
    ]
    import random
    message, emoji = random.choice(motivational_messages)
    
    # 构建响应
    plan_response = None
    if plan:
        plan_response = ReviewPlanResponse(
            id=plan.id,
            user_id=plan.user_id,
            date=plan.date,
            cards_to_review=plan.cards_to_review or [],
            questions_to_review=plan.questions_to_review or [],
            cards_completed=plan.cards_completed,
            questions_completed=plan.questions_completed,
            status=plan.status,
            progress=plan.progress,
            total_items=plan.total_items,
            completed_items=plan.completed_items,
            started_at=plan.started_at,
            completed_at=plan.completed_at,
        )
    
    check_in_response = None
    if check_in:
        from schemas import CheckInResponse
        check_in_response = CheckInResponse(
            id=check_in.id,
            user_id=check_in.user_id,
            date=check_in.date,
            cards_reviewed=check_in.cards_reviewed,
            questions_solved=check_in.questions_solved,
            time_spent=check_in.time_spent,
            notes_count=check_in.notes_count,
            new_cards_added=check_in.new_cards_added,
            streak_days=check_in.streak_days,
            status=check_in.status,
            created_at=check_in.created_at,
        )
    
    return DailyPlanResponse(
        date=today,
        total_cards=cards_to_review,
        total_questions=questions_to_review,
        plan=plan_response,
        check_in=check_in_response,
        motivational_message=f"{emoji} {message}",
    )


@router.get("/week", summary="获取本周复习计划")
def get_week_plan(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取本周每天的复习计划概览"""
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    
    plans = []
    for i in range(7):
        plan_date = week_start + timedelta(days=i)
        
        # 获取该日计划
        plan = db.query(ReviewPlan).filter(
            ReviewPlan.user_id == current_user.id,
            ReviewPlan.date == plan_date
        ).first()
        
        # 获取该日打卡
        check_in = db.query(CheckIn).filter(
            CheckIn.user_id == current_user.id,
            CheckIn.date == plan_date
        ).first()
        
        plans.append({
            "date": plan_date.isoformat(),
            "day_name": ["周一", "周二", "周三", "周四", "周五", "周六", "周日"][i],
            "is_today": plan_date == today,
            "status": "completed" if check_in else ("pending" if plan else "none"),
            "cards_count": len(plan.cards_to_review) if plan and plan.cards_to_review else 0,
            "questions_count": len(plan.questions_to_review) if plan and plan.questions_to_review else 0,
        })
    
    return {"week_start": week_start.isoformat(), "plans": plans}


@router.post("/generate", response_model=ReviewPlanResponse, summary="生成今日复习计划")
def generate_today_plan(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """为当前用户生成今日复习计划"""
    today = date.today()
    now = datetime.utcnow()
    
    # 检查是否已有计划
    existing = db.query(ReviewPlan).filter(
        ReviewPlan.user_id == current_user.id,
        ReviewPlan.date == today
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="今日计划已存在，无需重复生成")
    
    # 获取到期复习的卡片
    due_cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        (KnowledgeCard.next_review_at == None) | (KnowledgeCard.next_review_at <= now)
    ).all()
    
    # 获取到期复习的错题
    due_questions = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id,
        WrongQuestion.mastered == False,
        (WrongQuestion.next_review_at == None) | (WrongQuestion.next_review_at <= now)
    ).all()
    
    # 创建计划
    plan = ReviewPlan(
        user_id=current_user.id,
        date=today,
        cards_to_review=[card.id for card in due_cards],
        questions_to_review=[q.id for q in due_questions],
        status="pending",
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    
    return plan


@router.put("/{plan_id}/start", response_model=ReviewPlanResponse, summary="开始执行计划")
def start_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """开始执行复习计划"""
    plan = db.query(ReviewPlan).filter(
        ReviewPlan.id == plan_id,
        ReviewPlan.user_id == current_user.id
    ).first()
    
    if not plan:
        raise HTTPException(status_code=404, detail="复习计划不存在")
    
    if plan.status not in ["pending", "missed"]:
        raise HTTPException(status_code=400, detail="计划已执行或已完成")
    
    plan.status = "in_progress"
    plan.started_at = datetime.utcnow()
    db.commit()
    db.refresh(plan)
    
    return plan


@router.put("/{plan_id}/complete", response_model=ReviewPlanResponse, summary="完成复习计划")
def complete_plan(
    plan_id: int,
    cards_completed: int = Query(0, ge=0),
    questions_completed: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """完成复习计划"""
    plan = db.query(ReviewPlan).filter(
        ReviewPlan.id == plan_id,
        ReviewPlan.user_id == current_user.id
    ).first()
    
    if not plan:
        raise HTTPException(status_code=404, detail="复习计划不存在")
    
    plan.status = "completed"
    plan.completed_at = datetime.utcnow()
    plan.cards_completed = cards_completed
    plan.questions_completed = questions_completed
    db.commit()
    db.refresh(plan)
    
    return plan


@router.get("/{plan_id}", response_model=ReviewPlanDetailResponse, summary="获取计划详情")
def get_plan_detail(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取复习计划详情（包含卡片和错题信息）"""
    plan = db.query(ReviewPlan).filter(
        ReviewPlan.id == plan_id,
        ReviewPlan.user_id == current_user.id
    ).first()
    
    if not plan:
        raise HTTPException(status_code=404, detail="复习计划不存在")
    
    # 获取卡片详情
    cards = []
    if plan.cards_to_review:
        card_objs = db.query(KnowledgeCard).filter(
            KnowledgeCard.id.in_(plan.cards_to_review)
        ).all()
        from schemas import KnowledgeCardResponse
        cards = [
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
            for card in card_objs
        ]
    
    # 获取错题详情
    questions = []
    if plan.questions_to_review:
        from models import WrongQuestion as WQModel
        question_objs = db.query(WQModel).filter(
            WQModel.id.in_(plan.questions_to_review)
        ).all()
        from schemas import WrongQuestionResponse
        questions = list(question_objs)
    
    return ReviewPlanDetailResponse(
        id=plan.id,
        user_id=plan.user_id,
        date=plan.date,
        cards_to_review=plan.cards_to_review or [],
        questions_to_review=plan.questions_to_review or [],
        cards_completed=plan.cards_completed,
        questions_completed=plan.questions_completed,
        status=plan.status,
        progress=plan.progress,
        total_items=plan.total_items,
        completed_items=plan.completed_items,
        started_at=plan.started_at,
        completed_at=plan.completed_at,
        cards=cards,
        questions=questions,
    )
