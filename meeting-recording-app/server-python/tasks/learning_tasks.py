"""
全链路学习流自动化 - 定时任务
使用 Celery Beat 实现自动化调度
"""

import json
from datetime import datetime, date, timedelta
from typing import List, Optional
from celery import Celery
from sqlalchemy.orm import Session

from models.learning_models import (
    User, KnowledgeCard, WrongQuestion, ReviewPlan, 
    CheckIn, LearningHabit, LearningStats
)
from database import get_db
from qwen_learning_service import learning_ai_service


# ==================== Celery 配置 ====================

app = Celery('learning_flow')
app.config_from_object('config')

# 定时任务调度
app.conf.beat_schedule = {
    # 每天早上 8 点生成当日复习计划
    'generate-daily-plan': {
        'task': 'tasks.learning_tasks.generate_daily_plans',
        'schedule': 86400.0,  # 24小时
        'options': {'queue': 'learning'}
    },
    # 每天早上 9 点发送学习提醒
    'send-morning-reminder': {
        'task': 'tasks.learning_tasks.send_reminder',
        'schedule': 86400.0,
        'options': {'queue': 'notification'}
    },
    # 每天下午 2 点发送复习提醒
    'send-afternoon-reminder': {
        'task': 'tasks.learning_tasks.send_reminder',
        'schedule': 86400.0,
        'options': {'queue': 'notification'}
    },
    # 每天晚上 7 点发送晚间提醒
    'send-evening-reminder': {
        'task': 'tasks.learning_tasks.send_reminder',
        'schedule': 86400.0,
        'options': {'queue': 'notification'}
    },
    # 每天午夜更新连续打卡天数
    'update-streaks': {
        'task': 'tasks.learning_tasks.update_streaks',
        'schedule': 86400.0,
        'options': {'queue': 'learning'}
    },
    # 每周一凌晨 3 点清理过期数据
    'cleanup-old-records': {
        'task': 'tasks.learning_tasks.cleanup_old_records',
        'schedule': 604800.0,  # 7天
        'options': {'queue': 'maintenance'}
    },
}


# ==================== 定时任务函数 ====================

@app.task(bind=True, max_retries=3)
def generate_daily_plans(self):
    """
    生成每日复习计划
    为所有活跃用户生成当日的复习计划
    """
    db = next(get_db())
    try:
        today = date.today()
        
        # 获取所有活跃用户
        users = db.query(User).filter(User.is_active == True).all()
        
        results = []
        for user in users:
            try:
                plan = _generate_user_daily_plan(db, user.id, today)
                results.append({
                    'user_id': user.id,
                    'status': 'success',
                    'cards_count': len(plan.cards_to_review) if plan else 0
                })
            except Exception as e:
                results.append({
                    'user_id': user.id,
                    'status': 'error',
                    'error': str(e)
                })
        
        return {
            'generated_plans': len([r for r in results if r['status'] == 'success']),
            'errors': len([r for r in results if r['status'] == 'error']),
            'details': results
        }
    finally:
        db.close()


@app.task(bind=True, max_retries=3)
def send_reminder(self, user_id: Optional[int] = None):
    """
    发送学习提醒
    如果指定 user_id，只发送给该用户；否则发给所有用户
    """
    db = next(get_db())
    try:
        today = date.today()
        now = datetime.now()
        current_hour = now.hour
        
        # 确定提醒消息
        if current_hour < 12:
            title = "🌅 早安学习提醒"
            message = "新的一天开始了，今天的学习任务已经准备好了！"
        elif current_hour < 17:
            title = "☀️ 下午学习时间"
            message = "下午好！是时候复习一下了，保持学习的连续性！"
        else:
            title = "🌙 晚间学习提醒"
            message = "今天的学习任务完成了吗？别忘了复习哦！"
        
        # 查询用户
        if user_id:
            users = [db.query(User).filter(User.id == user_id).first()]
        else:
            users = db.query(User).filter(User.is_active == True).all()
        
        sent_count = 0
        for user in users:
            if not user:
                continue
                
            # 检查是否已经打卡
            check_in = db.query(CheckIn).filter(
                CheckIn.user_id == user.id,
                CheckIn.date == today
            ).first()
            
            # 检查今日复习计划
            plan = db.query(ReviewPlan).filter(
                ReviewPlan.user_id == user.id,
                ReviewPlan.date == today
            ).first()
            
            # 只有未完成计划才发送提醒
            if not check_in or (plan and plan.status != 'completed'):
                # 统计待复习数量
                due_cards = len(plan.cards_to_review) if plan else 0
                due_questions = len(plan.questions_to_review) if plan else 0
                
                if due_cards > 0 or due_questions > 0:
                    # 发送通知（这里可以集成推送服务）
                    _send_push_notification(
                        user_id=user.id,
                        title=title,
                        body=f"你有 {due_cards} 张卡片和 {due_questions} 道错题待复习",
                        data={
                            'type': 'review_reminder',
                            'plan_id': plan.id if plan else None
                        }
                    )
                    sent_count += 1
        
        return {
            'sent_count': sent_count,
            'total_users': len(users)
        }
    finally:
        db.close()


@app.task(bind=True)
def update_streaks(self):
    """
    更新用户连续打卡天数
    检查昨日未打卡的用户，重置连续天数
    """
    db = next(get_db())
    try:
        yesterday = date.today() - timedelta(days=1)
        
        # 获取所有有打卡记录的用户
        users_with_checkins = db.query(CheckIn.user_id).distinct().all()
        user_ids = [u[0] for u in users_with_checkins]
        
        reset_count = 0
        for user_id in user_ids:
            # 检查昨天是否打卡
            yesterday_checkin = db.query(CheckIn).filter(
                CheckIn.user_id == user_id,
                CheckIn.date == yesterday
            ).first()
            
            if not yesterday_checkin:
                # 用户昨天未打卡，重置连续天数
                today_checkin = db.query(CheckIn).filter(
                    CheckIn.user_id == user_id,
                    CheckIn.date == date.today()
                ).first()
                
                if today_checkin:
                    today_checkin.streak_days = 0
                    reset_count += 1
        
        db.commit()
        
        return {'reset_count': reset_count}
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()


@app.task(bind=True)
def cleanup_old_records(self):
    """
    清理过期数据
    - 删除超过 30 天的复习记录
    - 归档已掌握的错题
    """
    db = next(get_db())
    try:
        from models.learning_models import ReviewRecord
        
        thirty_days_ago = datetime.now() - timedelta(days=30)
        
        # 删除旧的复习记录
        deleted_records = db.query(ReviewRecord).filter(
            ReviewRecord.review_at < thirty_days_ago
        ).delete()
        
        # 归档已掌握的错题（超过 60 天且已掌握）
        sixty_days_ago = datetime.now() - timedelta(days=60)
        mastered_questions = db.query(WrongQuestion).filter(
            WrongQuestion.mastered == True,
            WrongQuestion.updated_at < sixty_days_ago
        ).all()
        
        archived_count = len(mastered_questions)
        # 可以将数据移动到归档表，这里简单删除
        for q in mastered_questions:
            db.delete(q)
        
        db.commit()
        
        return {
            'deleted_records': deleted_records,
            'archived_questions': archived_count
        }
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()


@app.task(bind=True)
def sync_review_progress(self, user_id: int):
    """
    同步用户复习进度
    根据复习结果更新卡片状态
    """
    db = next(get_db())
    try:
        today = date.today()
        
        # 获取用户今日复习计划
        plan = db.query(ReviewPlan).filter(
            ReviewPlan.user_id == user_id,
            ReviewPlan.date == today
        ).first()
        
        if not plan:
            return {'status': 'no_plan'}
        
        # 更新打卡记录
        check_in = db.query(CheckIn).filter(
            CheckIn.user_id == user_id,
            CheckIn.date == today
        ).first()
        
        if check_in:
            # 计算完成进度
            total = plan.total_items
            completed = plan.completed_items
            progress = completed / total if total > 0 else 1.0
            
            # 检查是否全部完成
            if progress >= 1.0:
                plan.status = 'completed'
                plan.completed_at = datetime.now()
                
                # 检查并更新连续打卡
                yesterday = today - timedelta(days=1)
                yesterday_checkin = db.query(CheckIn).filter(
                    CheckIn.user_id == user_id,
                    CheckIn.date == yesterday
                ).first()
                
                if yesterday_checkin:
                    check_in.streak_days = yesterday_checkin.streak_days + 1
                else:
                    check_in.streak_days = 1
                
                # 更新今日打卡
                check_in.cards_reviewed = plan.cards_completed
                check_in.questions_solved = plan.questions_completed
                
                db.commit()
                
                return {
                    'status': 'completed',
                    'streak_days': check_in.streak_days
                }
        
        return {
            'status': 'in_progress',
            'progress': plan.progress
        }
    finally:
        db.close()


# ==================== 辅助函数 ====================

def _generate_user_daily_plan(db: Session, user_id: int, target_date: date) -> Optional[ReviewPlan]:
    """为单个用户生成每日复习计划"""
    # 检查是否已存在计划
    existing_plan = db.query(ReviewPlan).filter(
        ReviewPlan.user_id == user_id,
        ReviewPlan.date == target_date
    ).first()
    
    if existing_plan:
        return existing_plan
    
    # 获取到期的知识卡片
    due_cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.user_id == user_id,
        KnowledgeCard.next_review_at <= datetime.now()
    ).order_by(KnowledgeCard.difficulty.desc()).limit(20).all()
    
    # 获取到期的错题
    due_questions = db.query(WrongQuestion).filter(
        WrongQuestion.user_id == user_id,
        WrongQuestion.mastered == False,
        (WrongQuestion.next_review_at <= datetime.now()) | 
        (WrongQuestion.next_review_at == None)
    ).limit(10).all()
    
    # 创建计划
    plan = ReviewPlan(
        user_id=user_id,
        date=target_date,
        cards_to_review=[card.id for card in due_cards],
        questions_to_review=[q.id for q in due_questions],
        status='pending'
    )
    
    db.add(plan)
    db.commit()
    db.refresh(plan)
    
    return plan


def _send_push_notification(
    user_id: int,
    title: str,
    body: str,
    data: dict = None
) -> bool:
    """
    发送推送通知
    这里可以集成极光、Firebase、小米推送等第三方服务
    """
    # 简化实现：打印日志
    print(f"[PUSH] To user {user_id}: {title} - {body}")
    
    # 实际实现中，这里会调用推送服务的 API
    # 例如：极光推送、Firebase Cloud Messaging 等
    
    return True


# ==================== 即时任务 ====================

@app.task
def analyze_note_task(note_id: int):
    """
    异步分析笔记
    当用户提交笔记后，调用此任务进行 AI 分析
    """
    db = next(get_db())
    try:
        from models.learning_models import Note
        
        note = db.query(Note).filter(Note.id == note_id).first()
        if not note:
            return {'status': 'error', 'message': 'Note not found'}
        
        # 调用 AI 分析
        result = learning_ai_service.analyze_note(note.content)
        
        # 更新笔记
        note.summary = result.get('summary', '')
        note.keywords = result.get('keywords', [])
        note.is_processed = True
        
        # 创建知识卡片
        for kp in result.get('knowledge_points', []):
            card = KnowledgeCard(
                note_id=note.id,
                user_id=note.user_id,
                title=kp.get('title', ''),
                content=kp.get('content', ''),
                difficulty=kp.get('difficulty', 3),
                keywords=kp.get('keywords', []),
                category=result.get('category', ''),
                next_review_at=datetime.now()  # 立即可以复习
            )
            db.add(card)
        
        # 创建错题（如果有）
        for q in result.get('questions', []):
            wrong_q = WrongQuestion(
                user_id=note.user_id,
                note_id=note.id,
                question=q.get('question', ''),
                answer=q.get('answer', '')
            )
            db.add(wrong_q)
        
        db.commit()
        
        return {
            'status': 'success',
            'cards_created': len(result.get('knowledge_points', [])),
            'questions_created': len(result.get('questions', []))
        }
    except Exception as e:
        db.rollback()
        return {'status': 'error', 'message': str(e)}
    finally:
        db.close()


@app.task
def submit_review_task(user_id: int, card_id: int, result: str, time_spent: int):
    """
    提交复习结果
    更新卡片状态并计算下次复习时间
    """
    db = next(get_db())
    try:
        card = db.query(KnowledgeCard).filter(KnowledgeCard.id == card_id).first()
        if not card:
            return {'status': 'error', 'message': 'Card not found'}
        
        # 创建复习记录
        review_record = ReviewRecord(
            card_id=card_id,
            user_id=user_id,
            result=result,
            time_spent=time_spent,
            was_correct=(result != 'again')
        )
        db.add(review_record)
        
        # 计算下次复习时间
        review_result = learning_ai_service.calculate_next_review(
            review_count=card.review_count,
            difficulty=card.difficulty,
            result=result
        )
        
        # 更新卡片
        card.review_count += 1
        card.last_review_at = datetime.now()
        card.next_review_at = review_result['next_review_at']
        card.difficulty = review_result['new_difficulty']
        
        # 更新打卡统计
        today = date.today()
        check_in = db.query(CheckIn).filter(
            CheckIn.user_id == user_id,
            CheckIn.date == today
        ).first()
        
        if check_in:
            check_in.cards_reviewed += 1
        
        db.commit()
        
        return {
            'status': 'success',
            'next_review_at': review_result['next_review_at'].isoformat(),
            'feedback': review_result['feedback']
        }
    except Exception as e:
        db.rollback()
        return {'status': 'error', 'message': str(e)}
    finally:
        db.close()
