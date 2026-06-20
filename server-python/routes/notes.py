"""
全链路学习流 - 笔记模块 API
提供笔记的 CRUD 和 AI 分析功能
"""

from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models import Note, KnowledgeCard
from schemas import (
    NoteCreate, NoteUpdate, NoteResponse, NoteAnalyzeResponse,
    NoteCreateAndAnalyzeResponse,
    KnowledgeCardCreate
)
from qwen_learning_service import LearningAIService
from routes.auth import get_current_user
from models import User

router = APIRouter(prefix="/api/v1/notes", tags=["笔记模块"])


def note_to_response(note: Note) -> NoteResponse:
    """将 Note 模型转换为响应 schema"""
    return NoteResponse(
        id=note.id,
        user_id=note.user_id,
        title=note.title,
        content=note.content,
        source_type=note.source_type,
        source_url=note.source_url,
        summary=note.summary,
        keywords=note.keywords or [],
        is_processed=note.is_processed,
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


@router.post("", response_model=NoteResponse, summary="创建笔记")
def create_note(
    note_data: NoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """创建新的学习笔记"""
    note = Note(
        user_id=current_user.id,
        title=note_data.title,
        content=note_data.content,
        source_type=note_data.source_type,
        source_url=note_data.source_url,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note_to_response(note)


@router.get("", response_model=List[NoteResponse], summary="获取笔记列表")
def get_notes(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    is_processed: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取当前用户的所有笔记"""
    query = db.query(Note).filter(Note.user_id == current_user.id)
    
    if is_processed is not None:
        query = query.filter(Note.is_processed == is_processed)
    
    notes = query.order_by(Note.created_at.desc()).offset(skip).limit(limit).all()
    return [note_to_response(note) for note in notes]


@router.get("/{note_id}", response_model=NoteResponse, summary="获取笔记详情")
def get_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取指定笔记的详细信息"""
    note = db.query(Note).filter(
        Note.id == note_id,
        Note.user_id == current_user.id
    ).first()
    
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    
    return note_to_response(note)


@router.put("/{note_id}", response_model=NoteResponse, summary="更新笔记")
def update_note(
    note_id: int,
    note_data: NoteUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """更新笔记内容"""
    note = db.query(Note).filter(
        Note.id == note_id,
        Note.user_id == current_user.id
    ).first()
    
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    
    # 更新字段
    update_data = note_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(note, field, value)
    
    note.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(note)
    return note_to_response(note)


@router.delete("/{note_id}", summary="删除笔记")
def delete_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """删除笔记（同时删除关联的知识卡片）"""
    note = db.query(Note).filter(
        Note.id == note_id,
        Note.user_id == current_user.id
    ).first()
    
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    
    db.delete(note)
    db.commit()
    return {"message": "笔记删除成功"}


@router.post("/{note_id}/analyze", response_model=NoteAnalyzeResponse, summary="AI 分析笔记")
async def analyze_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """调用 AI 分析笔记，提取知识点并自动生成知识卡片"""
    note = db.query(Note).filter(
        Note.id == note_id,
        Note.user_id == current_user.id
    ).first()
    
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    
    if note.is_processed:
        # 已分析过，直接返回已有卡片
        existing_cards = db.query(KnowledgeCard).filter(
            KnowledgeCard.note_id == note_id,
            KnowledgeCard.user_id == current_user.id
        ).all()
        return NoteAnalyzeResponse(
            summary=note.summary or "",
            knowledge_points=[{
                "title": c.title,
                "content": c.content,
                "difficulty": c.difficulty,
                "keywords": c.keywords or [],
            } for c in existing_cards],
            keywords=note.keywords or [],
            questions=[],
            cards_count=len(existing_cards),
        )
    
    # 调用 AI 服务分析（修复：await 异步调用）
    ai_service = LearningAIService()
    analysis_result = await ai_service.analyze_note(note.content)
    
    # 提取 AI 返回的分类
    category = analysis_result.get("category", "通用")
    
    # 更新笔记的 AI 分析结果
    note.summary = analysis_result.get("summary", "")
    note.keywords = analysis_result.get("keywords", [])
    note.is_processed = True
    note.updated_at = datetime.utcnow()
    
    # 自动生成知识卡片
    knowledge_points = analysis_result.get("knowledge_points", [])
    created_cards = []
    
    for point in knowledge_points:
        card = KnowledgeCard(
            note_id=note.id,
            user_id=current_user.id,
            title=point.get("title", ""),
            content=point.get("content", ""),
            difficulty=point.get("difficulty", 3),
            keywords=point.get("keywords", []),
            category=category,
        )
        db.add(card)
        created_cards.append(card)
    
    db.commit()
    
    return NoteAnalyzeResponse(
        summary=note.summary,
        knowledge_points=knowledge_points,
        keywords=note.keywords,
        questions=analysis_result.get("questions", []),
        cards_count=len(created_cards),
    )


@router.post("/create-and-analyze", response_model=NoteCreateAndAnalyzeResponse, summary="创建笔记并自动 AI 分析")
async def create_and_analyze(
    note_data: NoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """一键创建笔记 + 自动 AI 分析 + 生成知识卡片（单次请求）"""
    # 1. 创建笔记
    note = Note(
        user_id=current_user.id,
        title=note_data.title,
        content=note_data.content,
        source_type=note_data.source_type,
        source_url=note_data.source_url,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    
    # 2. 立即调用 AI 分析
    ai_service = LearningAIService()
    analysis_result = await ai_service.analyze_note(note.content)
    
    category = analysis_result.get("category", "通用")
    
    note.summary = analysis_result.get("summary", "")
    note.keywords = analysis_result.get("keywords", [])
    note.is_processed = True
    note.updated_at = datetime.utcnow()
    
    # 3. 自动生成知识卡片
    knowledge_points = analysis_result.get("knowledge_points", [])
    created_cards = []
    
    for point in knowledge_points:
        card = KnowledgeCard(
            note_id=note.id,
            user_id=current_user.id,
            title=point.get("title", ""),
            content=point.get("content", ""),
            difficulty=point.get("difficulty", 3),
            keywords=point.get("keywords", []),
            category=category,
        )
        db.add(card)
        created_cards.append(card)
    
    db.commit()
    db.refresh(note)
    
    return NoteCreateAndAnalyzeResponse(
        note=note_to_response(note),
        analysis=NoteAnalyzeResponse(
            summary=note.summary or "",
            knowledge_points=knowledge_points,
            keywords=note.keywords or [],
            questions=analysis_result.get("questions", []),
            cards_count=len(created_cards),
        ),
        message=f"笔记已创建并自动分析完成，生成了 {len(created_cards)} 张知识卡片",
    )


@router.get("/{note_id}/cards", response_model=List[dict], summary="获取笔记关联的知识卡片")
def get_note_cards(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取指定笔记关联的所有知识卡片"""
    note = db.query(Note).filter(
        Note.id == note_id,
        Note.user_id == current_user.id
    ).first()
    
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    
    cards = db.query(KnowledgeCard).filter(
        KnowledgeCard.note_id == note_id,
        KnowledgeCard.user_id == current_user.id
    ).all()
    
    return [
        {
            "id": card.id,
            "title": card.title,
            "content": card.content,
            "difficulty": card.difficulty,
            "keywords": card.keywords or [],
            "review_count": card.review_count,
            "next_review_at": card.next_review_at,
            "created_at": card.created_at,
        }
        for card in cards
    ]
