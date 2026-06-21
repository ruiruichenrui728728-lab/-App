"""
全链路学习流 - 打卡模块 API
提供每日打卡功能和数据统计
"""

from datetime import datetime, date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import CheckIn, ReviewPlan, KnowledgeCard, WrongQuestion
from schemas import (
    CheckInCreate, CheckInResponse, CheckInStatsResponse
)
from routes.auth import get_current_user
from models import User

router = APIRouter(prefix="/api/v1/check-in", tags=["打卡模块"])


@router.post("", response_model=CheckInResponse, summary="今日打卡")
def create_check_in(
    check_in_data: CheckInCreate = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """今日打卡（每天只能打卡一次）"""
    today = date.today()
    
    # 检查今日是否已打卡
    existing = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date == today
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="今日已打卡，无需重复打卡")
    
    # 计算连续打卡天数
    yesterday = today - timedelta(days=1)
    yesterday_check_in = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date == yesterday
    ).first()
    
    streak_days = 1 if not yesterday_check_in else yesterday_check_in.streak_days + 1
    
    # 创建打卡记录
    data = check_in_data.model_dump() if check_in_data else {}
    check_in = CheckIn(
        user_id=current_user.id,
        date=today,
        cards_reviewed=data.get('cards_reviewed', 0),
        questions_solved=data.get('questions_solved', 0),
        time_spent=data.get('time_spent', 0),
        notes_count=data.get('notes_count', 0),
        new_cards_added=data.get('new_cards_added', 0),
        streak_days=streak_days,
    )
    db.add(check_in)
    db.commit()
    db.refresh(check_in)
    
    return check_in


@router.get("/today", response_model=Optional[CheckInResponse], summary="获取今日打卡状态")
def get_today_check_in(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取今日打卡状态（如果已打卡则返回打卡记录）"""
    today = date.today()
    
    check_in = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date == today
    ).first()
    
    return check_in


@router.get("/stats", response_model=CheckInStatsResponse, summary="获取打卡统计")
def get_check_in_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取打卡统计数据"""
    today = date.today()
    
    # 总打卡天数
    total_days = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id
    ).count()
    
    # 最长连续打卡天数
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
    
    # 当前连续天数（从今天/昨天往前数）
    current_streak = 0
    check_date = today
    while True:
        check = db.query(CheckIn).filter(
            CheckIn.user_id == current_user.id,
            CheckIn.date == check_date
        ).first()
        if check:
            current_streak += 1
            check_date -= timedelta(days=1)
        else:
            # 昨天没打卡则断开
            if check_date == today - timedelta(days=1):
                current_streak = 0
            break
    
    # 本周打卡天数
    week_start = today - timedelta(days=today.weekday())
    this_week_days = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date >= week_start
    ).count()
    
    # 本月打卡天数
    month_start = today.replace(day=1)
    this_month_days = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date >= month_start
    ).count()
    
    # 总复习卡片数
    total_cards_reviewed = db.query(func.sum(CheckIn.cards_reviewed)).filter(
        CheckIn.user_id == current_user.id
    ).scalar() or 0
    
    # 总答题数
    total_questions_solved = db.query(func.sum(CheckIn.questions_solved)).filter(
        CheckIn.user_id == current_user.id
    ).scalar() or 0
    
    return CheckInStatsResponse(
        total_days=total_days,
        current_streak=current_streak,
        longest_streak=longest_streak,
        this_week_days=this_week_days,
        this_month_days=this_month_days,
        total_cards_reviewed=total_cards_reviewed,
        total_questions_solved=total_questions_solved,
    )


@router.get("/history", response_model=List[CheckInResponse], summary="获取打卡历史")
def get_check_in_history(
    days: int = Query(30, ge=1, le=365, description="获取最近天数"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取最近的打卡历史"""
    start_date = date.today() - timedelta(days=days)
    
    check_ins = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date >= start_date
    ).order_by(CheckIn.date.desc()).all()
    
    return check_ins


@router.get("/calendar", summary="获取打卡日历")
def get_check_in_calendar(
    year: int = Query(None, description="年份"),
    month: int = Query(None, ge=1, le=12, description="月份"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取某月打卡日历"""
    if not year or not month:
        today = date.today()
        year = year or today.year
        month = month or today.month
    
    # 获取该月所有打卡记录
    month_start = date(year, month, 1)
    if month == 12:
        month_end = date(year + 1, 1, 1) - timedelta(days=1)
    else:
        month_end = date(year, month + 1, 1) - timedelta(days=1)
    
    check_ins = db.query(CheckIn).filter(
        CheckIn.user_id == current_user.id,
        CheckIn.date >= month_start,
        CheckIn.date <= month_end
    ).all()
    
    # 构建打卡详情（含每天完成的任务数）
    daily_details = {}
    for ci in check_ins:
        daily_details[ci.date.day] = {
            "cards_reviewed": ci.cards_reviewed or 0,
            "questions_solved": ci.questions_solved or 0,
            "time_spent": ci.time_spent or 0,
            "notes_count": ci.notes_count or 0,
            "new_cards_added": ci.new_cards_added or 0,
            "streak_days": ci.streak_days or 0,
        }
    
    checked_days = sorted(daily_details.keys())
    
    return {
        "year": year,
        "month": month,
        "checked_days": checked_days,
        "daily_details": daily_details,
        "total_days": month_end.day,
    }
