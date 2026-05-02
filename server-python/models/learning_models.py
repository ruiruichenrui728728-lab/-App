"""
全链路学习流自动化 - 数据库模型
基于 SQLAlchemy 的 ORM 模型定义
"""

from datetime import datetime, date
from typing import List, Optional
from sqlalchemy import (
    Column, Integer, String, Text, Boolean, DateTime, Date,
    ForeignKey, JSON, ARRAY, UniqueConstraint
)
from sqlalchemy.orm import relationship, declarative_base
from database import Base


# ==================== 笔记相关 ====================

class Note(Base):
    """笔记表 - 存储用户的学习笔记"""
    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False)  # 原始笔记内容
    source_type = Column(String(20), default="manual")  # voice/photo/manual
    source_url = Column(String(500), nullable=True)  # 资源URL（录音/图片）
    
    # AI 分析结果
    summary = Column(Text, nullable=True)  # AI 生成的摘要
    keywords = Column(ARRAY(String), default=[])  # 关键词标签
    is_processed = Column(Boolean, default=False)  # 是否已 AI 分析
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    user = relationship("User", back_populates="notes")
    knowledge_cards = relationship("KnowledgeCard", back_populates="note", cascade="all, delete-orphan")
    wrong_questions = relationship("WrongQuestion", back_populates="note")

    def __repr__(self):
        return f"<Note(id={self.id}, title='{self.title}', user_id={self.user_id})>"


# ==================== 知识卡片相关 ====================

class KnowledgeCard(Base):
    """知识卡片表 - 存储从笔记提取的知识点"""
    __tablename__ = "knowledge_cards"

    id = Column(Integer, primary_key=True, index=True)
    note_id = Column(Integer, ForeignKey("notes.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # 卡片内容
    title = Column(String(200), nullable=False)  # 知识标题
    content = Column(Text, nullable=False)  # 核心内容
    keywords = Column(ARRAY(String), default=[])  # 关键词
    difficulty = Column(Integer, default=3)  # 难度 1-5
    category = Column(String(100), nullable=True)  # 分类
    
    # 复习状态
    review_count = Column(Integer, default=0)  # 复习次数
    last_review_at = Column(DateTime, nullable=True)  # 上次复习时间
    next_review_at = Column(DateTime, nullable=True)  # 下次复习时间
    ease_factor = Column(Integer, default=250)  # 间隔因子 (SM-2 算法)
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    note = relationship("Note", back_populates="knowledge_cards")
    user = relationship("User", back_populates="knowledge_cards")
    review_records = relationship("ReviewRecord", back_populates="card", cascade="all, delete-orphan")
    wrong_questions = relationship("WrongQuestion", back_populates="card")

    def __repr__(self):
        return f"<KnowledgeCard(id={self.id}, title='{self.title}', user_id={self.user_id})>"
    
    @property
    def is_due_for_review(self) -> bool:
        """检查是否到期复习"""
        if self.next_review_at is None:
            return True
        return datetime.utcnow() >= self.next_review_at


class ReviewRecord(Base):
    """复习记录表 - 记录每次复习的结果"""
    __tablename__ = "review_records"

    id = Column(Integer, primary_key=True, index=True)
    card_id = Column(Integer, ForeignKey("knowledge_cards.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # 复习结果
    review_at = Column(DateTime, default=datetime.utcnow)  # 复习时间
    result = Column(String(20), nullable=False)  # again/hard/good/easy
    time_spent = Column(Integer, nullable=True)  # 用时（秒）
    
    # 复习时的状态
    was_correct = Column(Boolean, default=True)  # 是否答对
    confidence = Column(Integer, nullable=True)  # 信心度 1-5

    # 关系
    card = relationship("KnowledgeCard", back_populates="review_records")
    user = relationship("User", back_populates="review_records")

    def __repr__(self):
        return f"<ReviewRecord(id={self.id}, card_id={self.card_id}, result='{self.result}')>"


# ==================== 错题本相关 ====================

class WrongQuestion(Base):
    """错题本表 - 存储用户的错题记录"""
    __tablename__ = "wrong_questions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    card_id = Column(Integer, ForeignKey("knowledge_cards.id"), nullable=True)  # 可选关联
    note_id = Column(Integer, ForeignKey("notes.id"), nullable=True)  # 可选关联
    
    # 题目内容
    question = Column(Text, nullable=False)  # 错题内容
    answer = Column(Text, nullable=False)  # 正确答案
    wrong_answer = Column(Text, nullable=True)  # 错误答案
    reason = Column(Text, nullable=True)  # 错误原因分析
    category = Column(String(100), nullable=True)  # 分类标签
    
    # 复习状态
    times_reviewed = Column(Integer, default=0)  # 复习次数
    mastered = Column(Boolean, default=False)  # 是否已掌握
    last_reviewed_at = Column(DateTime, nullable=True)
    next_review_at = Column(DateTime, nullable=True)
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    user = relationship("User", back_populates="wrong_questions")
    card = relationship("KnowledgeCard", back_populates="wrong_questions")
    note = relationship("Note", back_populates="wrong_questions")

    def __repr__(self):
        return f"<WrongQuestion(id={self.id}, user_id={self.user_id}, mastered={self.mastered})>"


# ==================== 打卡相关 ====================

class CheckIn(Base):
    """打卡记录表 - 存储每日打卡数据"""
    __tablename__ = "check_ins"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False, unique=True)  # 打卡日期
    
    # 打卡数据
    cards_reviewed = Column(Integer, default=0)  # 复习卡片数
    questions_solved = Column(Integer, default=0)  # 答题数
    time_spent = Column(Integer, default=0)  # 学习时长（分钟）
    streak_days = Column(Integer, default=0)  # 连续打卡天数
    
    # 打卡内容
    notes_count = Column(Integer, default=0)  # 记录笔记数
    new_cards_added = Column(Integer, default=0)  # 新增卡片数
    
    # 打卡状态
    status = Column(String(20), default="completed")  # completed/missed/skipped
    created_at = Column(DateTime, default=datetime.utcnow)

    # 关系
    user = relationship("User", back_populates="check_ins")

    __table_args__ = (
        UniqueConstraint('user_id', 'date', name='unique_user_date'),
    )

    def __repr__(self):
        return f"<CheckIn(id={self.id}, user_id={self.user_id}, date={self.date})>"


# ==================== 复习计划相关 ====================

class ReviewPlan(Base):
    """复习计划表 - 存储每日复习计划"""
    __tablename__ = "review_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False)  # 计划日期
    
    # 待复习项目
    cards_to_review = Column(ARRAY(Integer), default=[])  # 待复习卡片ID列表
    questions_to_review = Column(ARRAY(Integer), default=[])  # 待复习错题ID列表
    
    # 实际完成
    cards_completed = Column(Integer, default=0)
    questions_completed = Column(Integer, default=0)
    
    # 计划状态
    status = Column(String(20), default="pending")  # pending/in_progress/completed/missed
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # 关系
    user = relationship("User", back_populates="review_plans")

    __table_args__ = (
        UniqueConstraint('user_id', 'date', name='unique_user_plan_date'),
    )

    def __repr__(self):
        return f"<ReviewPlan(id={self.id}, user_id={self.user_id}, date={self.date})>"
    
    @property
    def total_items(self) -> int:
        """计划总项数"""
        return len(self.cards_to_review or []) + len(self.questions_to_review or [])
    
    @property
    def completed_items(self) -> int:
        """已完成项数"""
        return self.cards_completed + self.questions_completed
    
    @property
    def progress(self) -> float:
        """完成进度（0-100）"""
        if self.total_items == 0:
            return 100.0
        return round(self.completed_items / self.total_items * 100, 1)


# ==================== 学习习惯相关 ====================

class LearningHabit(Base):
    """学习习惯表 - 存储用户的学习目标"""
    __tablename__ = "learning_habits"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # 习惯配置
    name = Column(String(100), nullable=False)  # 习惯名称
    target_type = Column(String(20), nullable=False)  # cards/questions/time
    target_value = Column(Integer, default=10)  # 目标值
    unit = Column(String(20), nullable=True)  # 单位：个/分钟/次
    
    # 提醒设置
    reminder_enabled = Column(Boolean, default=True)
    reminder_times = Column(ARRAY(String), default=["09:00", "14:00", "19:00"])  # HH:MM 格式
    
    # 状态
    is_active = Column(Boolean, default=True)
    current_streak = Column(Integer, default=0)  # 当前连续完成天数
    longest_streak = Column(Integer, default=0)  # 最长连续完成天数
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    user = relationship("User", back_populates="learning_habits")

    def __repr__(self):
        return f"<LearningHabit(id={self.id}, name='{self.name}', user_id={self.user_id})>"


# ==================== 学习统计相关 ====================

class LearningStats(Base):
    """学习统计表 - 存储用户的学习统计数据"""
    __tablename__ = "learning_stats"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # 统计周期
    date = Column(Date, nullable=False)  # 统计日期
    
    # 学习数据
    notes_created = Column(Integer, default=0)
    cards_created = Column(Integer, default=0)
    cards_reviewed = Column(Integer, default=0)
    questions_solved = Column(Integer, default=0)
    questions_mastered = Column(Integer, default=0)
    time_spent = Column(Integer, default=0)  # 分钟
    
    # 成就
    achievements = Column(ARRAY(String), default=[])  # 获得的成就
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    user = relationship("User", back_populates="learning_stats")

    __table_args__ = (
        UniqueConstraint('user_id', 'date', name='unique_user_stats_date'),
    )

    def __repr__(self):
        return f"<LearningStats(id={self.id}, user_id={self.user_id}, date={self.date})>"


# ==================== 用户模型扩展 ====================

# 注意：以下是对现有 User 模型的扩展定义
# 如果 User 模型已存在，可以选择跳过或合并

class UserExtension:
    """用户模型扩展 - 添加学习相关的关系"""
    
    # 在 User 模型中添加以下关系（如果 User 模型在其他文件中定义）
    # notes = relationship("Note", back_populates="user")
    # knowledge_cards = relationship("KnowledgeCard", back_populates="user")
    # review_records = relationship("ReviewRecord", back_populates="user")
    # wrong_questions = relationship("WrongQuestion", back_populates="user")
    # check_ins = relationship("CheckIn", back_populates="user")
    # review_plans = relationship("ReviewPlan", back_populates="user")
    # learning_habits = relationship("LearningHabit", back_populates="user")
    # learning_stats = relationship("LearningStats", back_populates="user")
    
    pass
