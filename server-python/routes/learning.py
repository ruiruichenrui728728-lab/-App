"""
学习概览路由 - 成长页面数据聚合
"""
from fastapi import APIRouter, Depends, HTTPException
from database import get_connection
from routes.auth import get_current_user_id

router = APIRouter(prefix="/api/v1/learning", tags=["learning"])


@router.get("/overview")
async def get_overview(user_id: int = Depends(get_current_user_id)):
    """获取学习概览（成长页面）"""
    conn = get_connection()
    try:
        cursor = conn.cursor()

        # 今日打卡记录
        from datetime import date
        today = date.today().isoformat()
        cursor.execute(
            "SELECT * FROM check_ins WHERE user_id = ? AND check_date = ? LIMIT 1",
            (user_id, today),
        )
        check_in = cursor.fetchone()

        # 今日打卡详情
        today_check_in = None
        cards_reviewed = 0
        questions_solved = 0
        if check_in:
            today_check_in = dict(check_in)
            # 统计今日复习卡片数
            cursor.execute(
                "SELECT COUNT(*) as cnt FROM cards WHERE user_id = ? AND date(last_review_at) = ?",
                (user_id, today),
            )
            row = cursor.fetchone()
            if row:
                cards_reviewed = row["cnt"] or 0

        # 待复习卡片数
        cursor.execute(
            "SELECT COUNT(*) as cnt FROM cards WHERE user_id = ?",
            (user_id,),
        )
        cards_to_review = cursor.fetchone()["cnt"] or 0

        # 总卡片数
        cursor.execute(
            "SELECT COUNT(*) as cnt FROM cards WHERE user_id = ?",
            (user_id,),
        )
        total_cards = cursor.fetchone()["cnt"] or 0

        # 已掌握卡片数 (is_mastered = 1)
        cursor.execute(
            "SELECT COUNT(*) as cnt FROM cards WHERE user_id = ? AND is_mastered = 1",
            (user_id,),
        )
        mastered = cursor.fetchone()["cnt"] or 0

        # 掌握率
        mastery_rate = round(mastered / total_cards * 100) if total_cards > 0 else 0

        # 连续打卡天数
        cursor.execute(
            "SELECT COUNT(DISTINCT check_date) as cnt FROM check_ins WHERE user_id = ?",
            (user_id,),
        )
        streak_days = cursor.fetchone()["cnt"] or 0

        # 总错题数
        cursor.execute(
            "SELECT COUNT(*) as cnt FROM wrong_questions WHERE user_id = ?",
            (user_id,),
        )
        total_wrong = cursor.fetchone()["cnt"] or 0

        conn.close()

        return {
            "cards_to_review_today": cards_to_review,
            "questions_to_review_today": 0,
            "streak_days": streak_days,
            "total_cards": total_cards,
            "total_wrong_questions": total_wrong,
            "mastery_rate": mastery_rate,
            "today_check_in": {
                "cards_reviewed": cards_reviewed,
                "questions_solved": questions_solved,
            } if today_check_in else None,
            "motivational_message": _get_motivation(streak_days, mastery_rate),
        }
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/weekly-stats")
async def get_weekly_stats(user_id: int = Depends(get_current_user_id)):
    """获取本周学习统计数据"""
    from datetime import date, timedelta
    today = date.today()
    week_ago = today - timedelta(days=7)

    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """SELECT check_date, COUNT(*) as cnt
            FROM check_ins
            WHERE user_id = ? AND check_date >= ?
            GROUP BY check_date
            ORDER BY check_date""",
            (user_id, week_ago.isoformat()),
        )
        rows = cursor.fetchall()
        conn.close()

        daily_stats = {}
        for row in rows:
            daily_stats[row["check_date"]] = row["cnt"]

        result = []
        for i in range(7):
            d = week_ago + timedelta(days=i)
            ds = d.isoformat()
            result.append({
                "date": ds,
                "study_count": daily_stats.get(ds, 0),
                "cards_reviewed": 0,
                "minutes_studied": 0,
            })

        return result
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stats-summary")
async def get_stats_summary(user_id: int = Depends(get_current_user_id)):
    """获取统计摘要"""
    conn = get_connection()
    try:
        cursor = conn.cursor()

        cursor.execute("SELECT COUNT(*) as cnt FROM cards WHERE user_id = ?", (user_id,))
        total_cards = cursor.fetchone()["cnt"] or 0

        cursor.execute("SELECT COUNT(*) as cnt FROM cards WHERE user_id = ? AND is_mastered = 1", (user_id,))
        mastered = cursor.fetchone()["cnt"] or 0

        cursor.execute("SELECT COUNT(*) as cnt FROM wrong_questions WHERE user_id = ?", (user_id,))
        total_wrong = cursor.fetchone()["cnt"] or 0

        cursor.execute("SELECT COUNT(DISTINCT check_date) as cnt FROM check_ins WHERE user_id = ?", (user_id,))
        total_check_days = cursor.fetchone()["cnt"] or 0

        conn.close()

        return {
            "total_cards": total_cards,
            "mastered_cards": mastered,
            "total_wrong_questions": total_wrong,
            "total_check_days": total_check_days,
            "mastery_rate": round(mastered / total_cards * 100) if total_cards > 0 else 0,
        }
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


def _get_motivation(streak_days: int, mastery_rate: int) -> str:
    """根据学习状态生成激励语"""
    if streak_days >= 30:
        return "坚持学习一个月了，你是最棒的！继续加油！"
    elif streak_days >= 7:
        return f"已连续学习 {streak_days} 天，习惯正在养成！"
    elif streak_days >= 3:
        return "连续学习的好习惯，请继续保持！"
    elif mastery_rate >= 80:
        return "掌握率很高，继续保持这个状态！"
    elif mastery_rate >= 50:
        return "进步很快，再多复习几遍就能掌握更多了！"
    else:
        return "千里之行始于足下，今天就开始学习吧！"
