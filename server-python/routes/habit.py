"""
习惯追踪 - AI 评判路由
POST /api/v1/habit/evaluate
根据用户目标 + 习惯打卡数据，AI 生成评判报告
"""
import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from qwen_service import chat_completion, _extract_json

router = APIRouter(prefix="/api/v1", tags=["Habit"])


class HabitData(BaseModel):
    name: str
    targetDays: int
    completedDays: int
    completedDates: List[str]
    consecutiveDays: int
    cycleType: str = "21"
    notes: List[dict] = []  # [{date, note, mood}]


class GoalInfo(BaseModel):
    title: str
    description: str = ""
    category: str = ""


class EvaluateRequest(BaseModel):
    goal: GoalInfo
    habits: List[HabitData]


EVALUATION_SYSTEM_PROMPT = """你是一个习惯追踪分析专家。用户会提供他们的目标、习惯打卡数据以及每日记录，请基于数据分析给出专业的评判和建议。

请以 JSON 格式返回，格式如下：
{
  "summary": "总体评价，2-3句话概括用户的习惯执行情况、目标匹配度以及每日记录的洞察",
  "score": 75,
  "goalProgress": 65,
  "habitAnalysis": [
    {
      "habitName": "习惯名称",
      "consistency": 80,
      "trend": "up",
      "comment": "对该习惯的具体分析评论，结合每日记录的内容"
    }
  ],
  "strengths": ["做得好的地方1", "做得好的地方2"],
  "weaknesses": ["待改进的地方1", "待改进的地方2"],
  "suggestions": ["改进建议1", "改进建议2", "改进建议3"],
  "nextSteps": ["下一步行动1", "下一步行动2", "下一步行动3"]
}

评判标准：
- score: 综合评分 0-100，基于打卡频率、连续性、目标匹配度、每日记录质量
- goalProgress: 目标达成度 0-100
- consistency: 每个习惯的一致性 0-100，基于完成天数/目标天数
- trend: 趋势 "up"(上升) / "down"(下降) / "stable"(稳定)，基于最近打卡情况
- strengths: 2-4个做得好的点，如果用户有每日记录要特别提到
- weaknesses: 2-3个待改进的点
- suggestions: 3-5条具体可执行的改进建议
- nextSteps: 3-4条下一步行动建议

分析要点：
1. 评估每个习惯的打卡频率和连续性
2. 判断这些习惯是否真正有助于达成目标
3. 如果用户有每日记录（notes），分析其中的情绪变化、遇到的困难、进步等
4. 从每日记录中提取有价值的信息来丰富分析
5. 如果某些习惯与目标关联度低，应指出
6. 给出可落地的改进方案
7. 鼓励为主，同时诚实指出问题

只返回 JSON，不要包含其他内容。"""


@router.post("/habit/evaluate")
async def evaluate_habits(request: EvaluateRequest):
    """
    AI 评判习惯成效
    根据用户目标和习惯打卡数据生成评判报告
    """
    try:
        # 构建用户消息
        habits_desc = []
        for h in request.habits:
            base_desc = (
                f"- {h.name}: 周期{h.cycleType}天，目标{h.targetDays}天，已完成{h.completedDays}天，"
                f"连续{h.consecutiveDays}天，打卡日期: {', '.join(h.completedDates[-7:])}"
            )
            # 如果有每日记录，附加备注信息
            if h.notes and len(h.notes) > 0:
                notes_desc = []
                for n in h.notes[-14:]:  # 最多取最近14条
                    mood_map = {'great': '😄很棒', 'good': '🙂不错', 'ok': '😐一般', 'bad': '😞不佳'}
                    mood_text = mood_map.get(n.get('mood', 'ok'), '😐一般')
                    notes_desc.append(f"  {n.get('date', '')} {mood_text}: {n.get('note', '')}")
                base_desc += "\n  每日记录:\n" + "\n".join(notes_desc)
            habits_desc.append(base_desc)

        user_message = f"""请分析以下习惯追踪数据：

目标：{request.goal.title}
描述：{request.goal.description or '无'}
分类：{request.goal.category}

习惯记录：
{chr(10).join(habits_desc)}

请根据以上数据给出评判报告。特别关注用户每日记录中的情绪变化和遇到的困难。"""

        try:
            # 尝试调用 AI
            ai_response = await chat_completion(
                system_prompt=EVALUATION_SYSTEM_PROMPT,
                user_message=user_message,
                temperature=0.7,
                max_tokens=2048,
            )
            result = _extract_json(ai_response)

            # 确保必要字段存在
            if not result.get("summary"):
                raise ValueError("AI 返回数据不完整")

            return {
                "summary": result.get("summary", ""),
                "score": result.get("score", 50),
                "goalProgress": result.get("goalProgress", 50),
                "habitAnalysis": result.get("habitAnalysis", []),
                "strengths": result.get("strengths", []),
                "weaknesses": result.get("weaknesses", []),
                "suggestions": result.get("suggestions", []),
                "nextSteps": result.get("nextSteps", []),
            }

        except Exception as ai_error:
            # AI 不可用时，返回本地计算的评判
            print(f"AI评判失败，使用本地计算: {ai_error}")
            return _local_evaluate(request)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"评判失败: {str(e)}")


def _local_evaluate(request: EvaluateRequest) -> dict:
    """本地计算评判（降级方案）"""
    habits = request.habits
    if not habits:
        return {
            "summary": "暂无习惯数据，请先添加习惯并坚持打卡。",
            "score": 0,
            "goalProgress": 0,
            "habitAnalysis": [],
            "strengths": [],
            "weaknesses": ["没有习惯记录"],
            "suggestions": ["请先为目标添加至少一个习惯", "坚持打卡至少7天后再来评判"],
            "nextSteps": ["设定一个可执行的每日习惯", "从小目标开始"],
        }

    habit_analysis = []
    strengths = []
    weaknesses = []
    total_notes = 0
    total_good_moods = 0

    for h in habits:
        consistency = min(100, round((h.completedDays / max(h.targetDays, 1)) * 100))
        trend = "up" if h.consecutiveDays >= 5 else ("stable" if h.consecutiveDays >= 2 else "down")

        # 分析备注
        notes = h.notes if h.notes else []
        total_notes += len(notes)
        good_moods = sum(1 for n in notes if n.get('mood') in ('great', 'good'))
        total_good_moods += good_moods

        if consistency >= 80:
            comment = f"「{h.name}」完成度很高，习惯正在稳定养成。"
        elif consistency >= 50:
            comment = f"「{h.name}」进度过半，继续坚持就能看到成效。"
        elif consistency >= 20:
            comment = f"「{h.name}」刚开始不久，需要更多坚持。"
        else:
            comment = f"「{h.name}」打卡次数较少，建议从小目标开始。"

        if len(notes) > 0:
            comment += f" 累计记录了{len(notes)}条心得。"
            mood_ratio = round((good_moods / max(len(notes), 1)) * 100)
            if mood_ratio >= 70:
                comment += " 整体情绪积极向上。"
            elif mood_ratio < 40:
                comment += " 情绪波动较大，注意调整节奏。"

        habit_analysis.append({
            "habitName": h.name,
            "consistency": consistency,
            "trend": trend,
            "comment": comment,
        })

        if consistency >= 70:
            strengths.append(f"「{h.name}」打卡连续性良好，完成率{consistency}%")
        elif consistency < 40:
            weaknesses.append(f"「{h.name}」打卡频率偏低，完成率仅{consistency}%")

    avg_consistency = round(sum(a["consistency"] for a in habit_analysis) / len(habit_analysis))

    if total_notes > 0:
        strengths.append(f"坚持记录每日心得（共{total_notes}条），有助于自我觉察和反思")
        if total_good_moods / max(total_notes, 1) >= 0.7:
            strengths.append("整体情绪状态良好，习惯养成过程愉悦")

    if not strengths:
        strengths.append("已经开始了习惯追踪，迈出了重要第一步")
    if not weaknesses:
        weaknesses.append("暂无明显弱项，继续保持")

    suggestions = [
        "建议每天固定时间段完成习惯，形成条件反射",
        "将大习惯拆分为更小的微习惯，降低执行阻力",
    ]
    if avg_consistency < 50:
        suggestions.append("尝试「2分钟法则」：如果习惯只需2分钟就能开始，就立即行动")
        suggestions.append("可以适当降低目标天数，建立信心后再逐步提高")
    elif avg_consistency < 80:
        suggestions.append("尝试设置每日提醒，提高打卡连续性")
        suggestions.append("记录每次完成习惯后的感受，增强正反馈")
    if total_notes > 0 and total_notes < len(habits) * 3:
        suggestions.append("可以更详细地记录每次打卡的感受和心得，帮助更好地分析")
    if total_notes == 0:
        suggestions.append("建议在每次打卡时记录当天心得，便于后续回顾和分析")

    next_steps = [
        "保持现有习惯的连续性，不要中断超过2天",
        "每周回顾一次习惯数据，及时调整策略",
    ]
    if avg_consistency < 50:
        next_steps.append("尝试降低单次习惯的执行难度，从5分钟微习惯开始")
    else:
        next_steps.append("可以适当增加习惯的挑战性或添加新习惯")
    if total_notes > 0:
        next_steps.append("继续保持每日记录习惯，这些记录对长期坚持非常有帮助")

    summary = (
        f"总体{'表现良好' if avg_consistency >= 70 else '进展稳定' if avg_consistency >= 40 else '刚刚起步'}。"
        f"在「{request.goal.title}」上，习惯执行度达到 {avg_consistency}%，"
        f"{total_notes > 0 and f'累计记录了{total_notes}条心得，' or ''}"
        f"{'继续保持就能达成目标！' if avg_consistency >= 70 else '还有提升空间，建议调整策略。' if avg_consistency >= 40 else '建议从微习惯开始建立信心。'}"
    )

    return {
        "summary": summary,
        "score": avg_consistency,
        "goalProgress": avg_consistency,
        "habitAnalysis": habit_analysis,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "suggestions": suggestions,
        "nextSteps": next_steps,
    }
