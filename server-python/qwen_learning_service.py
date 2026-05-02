"""
全链路学习流自动化 - AI 学习服务
使用通义千问 API 进行智能分析和处理
"""

import json
import re
from typing import Dict, List, Optional, Any
from datetime import datetime, timedelta
from qwen_service import QwenService


# ==================== Prompt 模板 ====================

NOTE_ANALYZE_PROMPT = """你是一个专业的学习助手，擅长从笔记中提取知识点。

请分析以下学习笔记，提取关键知识点并生成复习材料：

---
{note_content}
---

请以严格的 JSON 格式返回结果，不要包含任何其他文字：
{{
    "summary": "笔记摘要，50字以内",
    "knowledge_points": [
        {{
            "title": "知识点标题",
            "content": "核心内容，简洁明了",
            "difficulty": 1-5的数字，1最简单，5最难,
            "keywords": ["关键词1", "关键词2"]
        }}
    ],
    "keywords": ["全局关键词1", "全局关键词2", "全局关键词3"],
    "questions": [
        {{
            "question": "可能出的考题或练习题",
            "answer": "参考答案答案"
        }}
    ],
    "category": "建议的分类，如：数学、英语、编程等"
}}

注意：
1. 只返回 JSON，不要有任何其他文字
2. knowledge_points 至少生成 3 个，最多 10 个
3. questions 至少生成 2 个，最多 5 个
4. difficulty 请根据知识点难度合理设置
"""


REVIEW_FEEDBACK_PROMPT = """分析用户的复习反馈，更新下次复习间隔。

当前状态：
- 复习次数：{review_count}
- 难度等级：{difficulty}
- 复习结果：{result} (again=完全忘记, hard=困难但记得, good=一般掌握, easy=轻松掌握)

请根据以下艾宾浩斯遗忘曲线原则，返回下次复习间隔天数：

返回严格的 JSON 格式：
{{
    "next_interval_days": 数字，下次复习天数,
    "new_difficulty": 1-5，建议的新难度,
    "feedback": "简短的鼓励或提醒"
}}

规则：
- again: 缩短到 1-2 天
- hard: 保持或略微延长
- good: 正常间隔（7天左右）
- easy: 可以延长间隔（15-30天）
"""


STUDY_PLAN_PROMPT = """根据用户的学习目标和历史数据，生成个性化的复习计划。

用户信息：
- 用户ID：{user_id}
- 今日日期：{today}
- 当前掌握卡片数：{cards_count}
- 待复习卡片数：{due_cards}
- 待复习错题数：{due_questions}
- 最近学习表现：{recent_performance}

请生成今日复习建议：

返回严格的 JSON 格式：
{{
    "motivational_message": "鼓励语，如：'今天也要加油学习哦！'",
    "recommended_cards_count": 建议今日复习的卡片数量,
    "recommended_questions_count": 建议今日复习的错题数量,
    "priority_topics": ["优先复习的主题1", "优先复习的主题2"],
    "estimated_time_minutes": 预计学习时长（分钟）
}}
"""


WRONG_QUESTION_ANALYZE_PROMPT = """分析一道错题，生成错误原因和正确解法。

错题信息：
- 问题：{question}
- 你的错误答案：{wrong_answer}
- 正确答案：{correct_answer}

请分析并返回：

返回严格的 JSON 格式：
{{
    "reason_analysis": "详细分析错误原因",
    "key_point": "关键知识点或概念",
    "tip": "解题技巧或记忆口诀",
    "related_questions": [
        {{
            "question": "相关的练习题",
            "answer": "答案"
        }}
    ]
}}
"""


# ==================== 艾宾浩斯遗忘曲线配置 ====================

# SM-2 算法的简化版本
REVIEW_INTERVALS = {
    0: 0,    # 学习当天（第0次复习）
    1: 1,    # 第1次复习：1天后
    2: 3,    # 第2次复习：3天后
    3: 7,    # 第3次复习：7天后
    4: 15,   # 第4次复习：15天后
    5: 30,   # 第5次复习：30天后
    6: 60,   # 第6次复习：60天后
}

# 结果调整因子
RESULT_MULTIPLIERS = {
    'again': 0.25,   # 完全忘记：大幅缩短
    'hard': 0.5,     # 困难：缩短
    'good': 1.0,     # 一般：正常
    'easy': 1.5,     # 简单：延长
}


class LearningAIService:
    """AI 学习服务类"""
    
    def __init__(self):
        self.qwen = QwenService()
    
    async def analyze_note(self, note_content: str) -> Dict[str, Any]:
        """
        分析笔记，提取知识点
        
        Args:
            note_content: 笔记内容
            
        Returns:
            {
                "summary": str,           # 摘要
                "knowledge_points": [...], # 知识点列表
                "keywords": [...],         # 关键词
                "questions": [...],        # 生成的问题
                "category": str           # 分类
            }
        """
        prompt = NOTE_ANALYZE_PROMPT.format(note_content=note_content)
        
        try:
            response = await self.qwen.chat(prompt)
            
            # 解析 JSON 响应
            result = self._extract_json(response)
            
            # 验证并补充字段
            result = self._validate_analyze_result(result)
            
            return result
            
        except Exception as e:
            print(f"分析笔记失败: {e}")
            return self._get_default_analyze_result()
    
    async def calculate_next_review(
        self, 
        review_count: int, 
        difficulty: int,
        result: str
    ) -> Dict[str, Any]:
        """
        计算下次复习时间
        
        Args:
            review_count: 已复习次数
            difficulty: 难度等级 1-5
            result: 复习结果 again/hard/good/easy
            
        Returns:
            {
                "next_interval_days": int,
                "new_difficulty": int,
                "feedback": str,
                "next_review_at": datetime
            }
        """
        # 获取基础间隔
        base_interval = REVIEW_INTERVALS.get(
            min(review_count + 1, max(REVIEW_INTERVALS.keys())),
            30
        )
        
        # 根据结果调整
        multiplier = RESULT_MULTIPLIERS.get(result, 1.0)
        
        # 根据难度微调（越难间隔越短）
        difficulty_factor = 1.0 - (difficulty - 3) * 0.1  # 难度3不变，难度5减少20%，难度1增加20%
        
        # 计算最终间隔
        final_interval = int(base_interval * multiplier * difficulty_factor)
        final_interval = max(1, min(final_interval, 180))  # 限制在1-180天
        
        # 生成反馈
        feedbacks = {
            'again': '没关系，温故知新，再接再厉！',
            'hard': '有点困难，今天再复习一遍吧！',
            'good': '掌握得不错，继续保持！',
            'easy': '太棒了！你已经掌握了！'
        }
        
        next_review_at = datetime.now() + timedelta(days=final_interval)
        
        return {
            'next_interval_days': final_interval,
            'new_difficulty': difficulty,
            'feedback': feedbacks.get(result, '继续加油！'),
            'next_review_at': next_review_at
        }
    
    async def generate_study_plan(
        self,
        user_id: int,
        due_cards: int,
        due_questions: int,
        cards_count: int,
        recent_performance: str = "良好"
    ) -> Dict[str, Any]:
        """
        生成学习计划
        
        Args:
            user_id: 用户ID
            due_cards: 到期复习的卡片数
            due_questions: 到期复习的错题数
            cards_count: 总卡片数
            recent_performance: 最近表现
            
        Returns:
            学习计划建议
        """
        prompt = STUDY_PLAN_PROMPT.format(
            user_id=user_id,
            today=datetime.now().strftime('%Y-%m-%d'),
            cards_count=cards_count,
            due_cards=due_cards,
            due_questions=due_questions,
            recent_performance=recent_performance
        )
        
        try:
            response = await self.qwen.chat(prompt)
            result = self._extract_json(response)
            
            # 添加默认激励语
            motivational_messages = [
                "📚 每天进步一点点，积少成多！",
                "💪 学习是通往成功的唯一道路！",
                "🌟 坚持学习，成就更好的自己！",
                "🎯 目标明确，你是最棒的！",
                "🚀 加油！你的潜力无限！"
            ]
            
            if 'motivational_message' not in result:
                import random
                result['motivational_message'] = random.choice(motivational_messages)
            
            return result
            
        except Exception as e:
            print(f"生成学习计划失败: {e}")
            return {
                'motivational_message': '📚 今日学习任务已准备就绪！',
                'recommended_cards_count': min(due_cards, 10),
                'recommended_questions_count': min(due_questions, 5),
                'priority_topics': [],
                'estimated_time_minutes': min(due_cards * 2 + due_questions * 3, 60)
            }
    
    async def analyze_wrong_question(
        self,
        question: str,
        wrong_answer: str,
        correct_answer: str
    ) -> Dict[str, Any]:
        """
        分析错题
        
        Args:
            question: 题目
            wrong_answer: 错误答案
            correct_answer: 正确答案
            
        Returns:
            错题分析结果
        """
        prompt = WRONG_QUESTION_ANALYZE_PROMPT.format(
            question=question,
            wrong_answer=wrong_answer,
            correct_answer=correct_answer
        )
        
        try:
            response = await self.qwen.chat(prompt)
            result = self._extract_json(response)
            return result
        except Exception as e:
            print(f"分析错题失败: {e}")
            return {
                'reason_analysis': '需要进一步分析',
                'key_point': '',
                'tip': '',
                'related_questions': []
            }
    
    async def generate_quiz(self, card_ids: List[int], cards_data: List[dict]) -> List[dict]:
        """
        根据卡片生成Quiz测试题
        
        Args:
            card_ids: 卡片ID列表
            cards_data: 卡片数据列表
            
        Returns:
            测试题列表
        """
        # 简化实现：直接使用卡片内容生成问题
        quizzes = []
        
        for card in cards_data:
            quizzes.append({
                'card_id': card['id'],
                'question': f"请回忆：{card['title']}",
                'answer': card['content'],
                'hint': card.get('keywords', [])[:2]
            })
        
        return quizzes
    
    def _extract_json(self, text: str) -> dict:
        """从文本中提取 JSON"""
        # 尝试找到 JSON 代码块
        json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', text)
        if json_match:
            json_str = json_match.group(1)
        else:
            # 尝试直接解析整个文本
            json_str = text.strip()
        
        try:
            return json.loads(json_str)
        except json.JSONDecodeError:
            # 尝试提取 {...} 内的内容
            brace_match = re.search(r'\{[\s\S]*\}', json_str)
            if brace_match:
                try:
                    return json.loads(brace_match.group(0))
                except:
                    pass
            raise ValueError(f"无法解析 JSON: {text[:200]}")
    
    def _validate_analyze_result(self, result: dict) -> dict:
        """验证并补充分析结果"""
        default_result = self._get_default_analyze_result()
        
        # 确保必要字段存在
        for key in ['summary', 'knowledge_points', 'keywords', 'questions', 'category']:
            if key not in result:
                result[key] = default_result[key]
        
        # 验证知识点列表
        if not isinstance(result.get('knowledge_points'), list):
            result['knowledge_points'] = default_result['knowledge_points']
        
        # 验证关键词
        if not isinstance(result.get('keywords'), list):
            result['keywords'] = default_result['keywords']
        
        # 验证问题列表
        if not isinstance(result.get('questions'), list):
            result['questions'] = default_result['questions']
        
        return result
    
    def _get_default_analyze_result(self) -> dict:
        """获取默认分析结果"""
        return {
            'summary': '笔记已记录',
            'knowledge_points': [
                {
                    'title': '重点内容',
                    'content': '请复习笔记中的重点内容',
                    'difficulty': 3,
                    'keywords': ['重点', '复习']
                }
            ],
            'keywords': ['学习', '复习'],
            'questions': [
                {
                    'question': '这个知识点你掌握了吗？',
                    'answer': '请回顾笔记内容'
                }
            ],
            'category': '通用'
        }


# 全局实例
learning_ai_service = LearningAIService()
