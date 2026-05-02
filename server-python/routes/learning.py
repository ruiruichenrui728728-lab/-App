"""
全链路学习流 - 学习概览/统计模块 API
提供整体学习数据的概览和统计
"""

from datetime import datetime, date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import Note, KnowledgeCard, WrongQuestion, CheckIn, ReviewPlan
from schemas import LearningOverviewResponse
from routes.auth import get_current_user
from models import User

router = APIRouter(prefix="/api/v1/learning", tags=["学习概览模块"])


@router.get("/overview", response_model=LearningOverviewResponse, summary="获取学习概览")
def get_learning_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取用户学习整体概览数据"""
    today = date.today()
    now = datetime.utcnow()
    
    # 获取今日计划
    today_plan = db.query(ReviewPlan).filter(
        ReviewPlan.user_id == current_user.id,
        ReviewPlan.date == today
    ).first()
    
    # 获取今日打卡
    today_check_in = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date == today
    ).first()
    
    # 获取今日待复习卡片数
    cards_to_review = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        (KnowledgeCard.next_review_at == None) | (KnowledgeCard.next_review_at <= now)
    ).count()
    
    # 获取今日待复习错题数
    questions_to_review = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id,
        WrongQuestion.mastered == False,
        (WrongQuestion.next_review_at == None) | (WrongQuestion.next_review_at <= now)
    ).count()
    
    # 获取连续打卡天数
    yesterday = today - timedelta(days=1)
    yesterday_check_in = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date == yesterday
    ).first()
    streak_days = 1 if not yesterday_check_in else yesterday_check_in.streak_days + 1
    
    # 如果今天没打卡，连续天数从昨日向前追溯
    if not today_check_in:
        current_streak = 0
        check_date = yesterday
        while True:
            check = db.query(CheckIn).filter(
                CheckIn.user_id == current_user.id,
                CheckIn.date == check_date
            ).first()
            if check:
                current_streak += 1
                check_date -= timedelta(days=1)
            else:
                break
        streak_days = current_streak
    
    # 获取总卡片数
    total_cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id
    ).count()
    
    # 获取总错题数
    total_wrong_questions = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id
    ).count()
    
    # 计算掌握率
    mastered_cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        KnowledgeCard.review_count >= 5
    ).count()
    
    mastered_rate = round(mastered_cards / total_cards * 100, 1) if total_cards > 0 else 0.0
    
    # 构建响应
    from schemas import ReviewPlanResponse, CheckInResponse
    
    plan_response = None
    if today_plan:
        plan_response = ReviewPlanResponse(
            id=today_plan.id,
            user_id=today_plan.user_id,
            date=today_plan.date,
            cards_to_review=today_plan.cards_to_review or [],
            questions_to_review=today_plan.questions_to_review or [],
            cards_completed=today_plan.cards_completed,
            questions_completed=today_plan.questions_completed,
            status=today_plan.status,
            progress=today_plan.progress,
            total_items=today_plan.total_items,
            completed_items=today_plan.completed_items,
            started_at=today_plan.started_at,
            completed_at=today_plan.completed_at,
        )
    
    check_in_response = None
    if today_check_in:
        check_in_response = CheckInResponse(
            id=today_check_in.id,
            user_id=today_check_in.user_id,
            date=today_check_in.date,
            cards_reviewed=today_check_in.cards_reviewed,
            questions_solved=today_check_in.questions_solved,
            time_spent=today_check_in.time_spent,
            notes_count=today_check_in.notes_count,
            new_cards_added=today_check_in.new_cards_added,
            streak_days=today_check_in.streak_days,
            status=today_check_in.status,
            created_at=today_check_in.created_at,
        )
    
    return LearningOverviewResponse(
        today_plan=plan_response,
        today_check_in=check_in_response,
        cards_to_review_today=cards_to_review,
        questions_to_review_today=questions_to_review,
        streak_days=streak_days,
        total_cards=total_cards,
        total_wrong_questions=total_wrong_questions,
        mastery_rate=mastery_rate,
        motivational_message="📚 今日学习任务已准备就绪！",
    )


@router.get("/stats/weekly", summary="获取本周学习统计")
def get_weekly_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取本周每天的学习统计数据"""
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    
    weekly_data = []
    for i in range(7):
        stat_date = week_start + timedelta(days=i)
        
        # 获取该日打卡
        check_in = db.query(CheckIn).filter(
            CheckIn.user_id == current_user.id,
            CheckIn.date == stat_date
        ).first()
        
        # 获取该日复习计划
        plan = db.query(ReviewPlan).filter(
            ReviewPlan.user_id == current_user.id,
            ReviewPlan.date == stat_date
        ).first()
        
        weekly_data.append({
            "date": stat_date.isoformat(),
            "day_name": ["周一", "周二", "周三", "周四", "周五", "周六", "周日"][i],
            "is_today": stat_date == today,
            "is_past": stat_date < today,
            "cards_reviewed": check_in.cards_reviewed if check_in else 0,
            "questions_solved": check_in.questions_solved if check_in else 0,
            "time_spent": check_in.time_spent if check_in else 0,
            "notes_created": check_in.notes_count if check_in else 0,
            "new_cards": check_in.new_cards_added if check_in else 0,
            "streak_days": check_in.streak_days if check_in else 0,
        })
    
    return {
        "week_start": week_start.isoformat(),
        "week_end": (week_start + timedelta(days=6)).isoformat(),
        "daily_data": weekly_data,
    }


@router.get("/stats/summary", summary="获取学习统计数据")
def get_stats_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取学习整体统计数据"""
    # 笔记统计
    total_notes = db.query(Note).filter(Note.user_id == current_user.id).count()
    processed_notes = db.query(Note).filter(
        Note.user_id == current_user.id,
        Note.is_processed == True
    ).count()
    
    # 卡片统计
    total_cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id
    ).count()
    mastered_cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id,
        KnowledgeCard.review_count >= 5
    ).count()
    total_reviews = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == current_user.id
    ).with_entities(func.sum(KnowledgeCard.review_count)).scalar() or 0
    
    # 错题统计
    total_wrong = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id
    ).count()
    mastered_wrong = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == current_user.id,
        WrongQuestion.mastered == True
    ).count()
    
    # 打卡统计
    total_check_ins = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id
    ).count()
    total_time = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id
    ).with_entities(func.sum(CheckIn.time_spent)).scalar() or 0
    
    # 计算最长连续
    all_check_ins = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id
    ).order_by(CheckIn.date.desc()).all()
    
    longest_streak = 0
    current_streak = 0
    prev_date = None
    for check_in in all_check_ins:
        if prev_date is None:
            current_streak = 1
        elif (prev_date - check_in.date).days == 1:
            current_streak += 1
        else:
            longest_streak = max(longest_streak, current_streak)
            current_streak = 1
        prev_date = check_in.date
    longest_streak = max(longest_streak, current_streak)
    
    return {
        "notes": {
            "total": total_notes,
            "processed": processed_notes,
            "processing_rate": round(processed_notes / total_notes * 100, 1) if total_notes > 0 else 0,
        },
        "cards": {
            "total": total_cards,
            "mastered": mastered_cards,
            "total_reviews": total_reviews,
            "mastery_rate": round(mastered_cards / total_cards * 100, 1) if total_cards > 0 else 0,
        },
        "wrong_questions": {
            "total": total_wrong,
            "mastered": mastered_wrong,
            "mastery_rate": round(mastered_wrong / total_wrong * 100, 1) if total_wrong > 0 else 0,
        },
        "check_ins": {
            "total_days": total_check_ins,
            "longest_streak": longest_streak,
            "total_time_minutes": total_time,
            "total_time_hours": round(total_time / 60, 1),
        },
    }
