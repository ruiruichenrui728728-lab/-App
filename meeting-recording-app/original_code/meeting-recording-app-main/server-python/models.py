from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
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
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # 关联录音记录
    recording_records = relationship("RecordingRecord", back_populates="user")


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
