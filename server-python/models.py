from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, Date, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class User(Base):
    """用户表"""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    username = Column(String(255), unique=True, nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=True)
    bio = Column(Text, nullable=True)
    gender = Column(String(10), nullable=True)
    birthday = Column(Date, nullable=True)
    location = Column(String(100), nullable=True)
    avatar_url = Column(Text, nullable=True)
    cover_url = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # 关联录音记录
    recording_records = relationship("RecordingRecord", back_populates="user")
    
    # 学习流关联
    notes = relationship("Note", back_populates="user")
    knowledge_cards = relationship("KnowledgeCard", back_populates="user")
    review_records = relationship("ReviewRecord", back_populates="user")
    wrong_questions = relationship("WrongQuestion", back_populates="user")
    check_ins = relationship("CheckIn", back_populates="user")
    review_plans = relationship("ReviewPlan", back_populates="user")
    learning_habits = relationship("LearningHabit", back_populates="user")
    learning_stats = relationship("LearningStats", back_populates="user")
    custom_features = relationship("CustomFeature", back_populates="user")


class RecordingRecord(Base):
    """录音记录表"""
    __tablename__ = "recording_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    audio_url = Column(Text, nullable=False)
    file_key = Column(Text, nullable=True)
    text = Column(Text, nullable=True)
    keywords = Column(Text, nullable=True)  # JSON字符串
    mindmap = Column(Text, nullable=True)
    translation = Column(Text, nullable=True)
    target_language = Column(String(20), nullable=True)
    source_language = Column(String(20), nullable=True)
    duration = Column(Integer, nullable=True)  # 秒
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # 关联用户
    user = relationship("User", back_populates="recording_records")


# ==================== 学习流模型 ====================

class Note(Base):
    """笔记表 - 存储用户的学习笔记"""
    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False)
    source_type = Column(String(20), default="manual")
    source_url = Column(String(500), nullable=True)
    summary = Column(Text, nullable=True)
    keywords = Column(JSON, default=list)
    is_processed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="notes")
    knowledge_cards = relationship("KnowledgeCard", back_populates="note", cascade="all, delete-orphan")
    wrong_questions = relationship("WrongQuestion", back_populates="note")


class KnowledgeCard(Base):
    """知识卡片表"""
    __tablename__ = "knowledge_cards"

    id = Column(Integer, primary_key=True, index=True)
    note_id = Column(Integer, ForeignKey("notes.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False)
    keywords = Column(JSON, default=list)
    difficulty = Column(Integer, default=3)
    category = Column(String(100), nullable=True)
    review_count = Column(Integer, default=0)
    last_review_at = Column(DateTime, nullable=True)
    next_review_at = Column(DateTime, nullable=True)
    ease_factor = Column(Integer, default=250)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    note = relationship("Note", back_populates="knowledge_cards")
    user = relationship("User", back_populates="knowledge_cards")
    review_records = relationship("ReviewRecord", back_populates="card", cascade="all, delete-orphan")
    wrong_questions = relationship("WrongQuestion", back_populates="card")


class ReviewRecord(Base):
    """复习记录表"""
    __tablename__ = "review_records"

    id = Column(Integer, primary_key=True, index=True)
    card_id = Column(Integer, ForeignKey("knowledge_cards.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    review_at = Column(DateTime, default=datetime.utcnow)
    result = Column(String(20), nullable=False)
    time_spent = Column(Integer, nullable=True)
    was_correct = Column(Boolean, default=True)
    confidence = Column(Integer, nullable=True)

    card = relationship("KnowledgeCard", back_populates="review_records")
    user = relationship("User", back_populates="review_records")


class WrongQuestion(Base):
    """错题本表"""
    __tablename__ = "wrong_questions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    card_id = Column(Integer, ForeignKey("knowledge_cards.id"), nullable=True)
    note_id = Column(Integer, ForeignKey("notes.id"), nullable=True)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    wrong_answer = Column(Text, nullable=True)
    reason = Column(Text, nullable=True)
    category = Column(String(100), nullable=True)
    times_reviewed = Column(Integer, default=0)
    mastered = Column(Boolean, default=False)
    last_reviewed_at = Column(DateTime, nullable=True)
    next_review_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="wrong_questions")
    card = relationship("KnowledgeCard", back_populates="wrong_questions")
    note = relationship("Note", back_populates="wrong_questions")


class CheckIn(Base):
    """打卡记录表"""
    __tablename__ = "check_ins"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False)
    cards_reviewed = Column(Integer, default=0)
    questions_solved = Column(Integer, default=0)
    time_spent = Column(Integer, default=0)
    streak_days = Column(Integer, default=0)
    notes_count = Column(Integer, default=0)
    new_cards_added = Column(Integer, default=0)
    status = Column(String(20), default="completed")
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="check_ins")


class ReviewPlan(Base):
    """复习计划表"""
    __tablename__ = "review_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False)
    cards_to_review = Column(JSON, default=list)
    questions_to_review = Column(JSON, default=list)
    cards_completed = Column(Integer, default=0)
    questions_completed = Column(Integer, default=0)
    status = Column(String(20), default="pending")
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="review_plans")


class LearningHabit(Base):
    """学习习惯表"""
    __tablename__ = "learning_habits"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(100), nullable=False)
    target_type = Column(String(20), nullable=False)
    target_value = Column(Integer, default=10)
    unit = Column(String(20), nullable=True)
    reminder_enabled = Column(Boolean, default=True)
    reminder_times = Column(JSON, default=list)
    is_active = Column(Boolean, default=True)
    current_streak = Column(Integer, default=0)
    longest_streak = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="learning_habits")


class LearningStats(Base):
    """学习统计表"""
    __tablename__ = "learning_stats"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False)
    notes_created = Column(Integer, default=0)
    cards_created = Column(Integer, default=0)
    cards_reviewed = Column(Integer, default=0)
    questions_solved = Column(Integer, default=0)
    questions_mastered = Column(Integer, default=0)
    time_spent = Column(Integer, default=0)
    achievements = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="learning_stats")


class CustomFeature(Base):
    """自定义智能指令表 - 用户通过AI生成的自定义功能"""
    __tablename__ = "custom_features"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    prompt = Column(Text, nullable=False)  # 用户输入的原始描述
    generated_config = Column(JSON, default=dict)  # AI生成的功能配置
    feature_type = Column(String(50), nullable=False)  # 功能类型：check_in, habit, reminder, custom等
    status = Column(String(20), default="active")  # 状态：active, paused, archived
    usage_count = Column(Integer, default=0)  # 使用次数
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="custom_features")
