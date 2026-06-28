"""
知识卡片路由 - CRUD + 从会议记录生成卡片
"""
import json
from fastapi import APIRouter, HTTPException, Depends, Header, Query
from pydantic import BaseModel
from database import get_connection
from routes.auth import get_current_user_id

router = APIRouter(prefix="/api/v1/cards", tags=["cards"])


class CreateCardRequest(BaseModel):
    note_id: int = 0
    title: str = ""
    content: str = ""
    difficulty: int = 2
    category: str = ""
    keywords: list = []


class ReviewRequest(BaseModel):
    result: str  # again | hard | good | easy


class GenerateFromMeetingRequest(BaseModel):
    meeting_id: int


def row_to_card(row) -> dict:
    """将数据行转为前端 KnowledgeCard 对象"""
    try:
        keywords = json.loads(row["keywords"]) if row["keywords"] else []
    except (json.JSONDecodeError, TypeError):
        keywords = []
    return {
        "id": row["id"],
        "note_id": row["note_id"] or 0,
        "user_id": row["user_id"],
        "title": row["title"] or "",
        "content": row["content"] or "",
        "difficulty": _difficulty_to_int(row["difficulty"]),
        "category": _safe_get(row, "category", ""),
        "keywords": keywords,
        "review_count": row["review_count"] or 0,
        "last_review_at": _safe_get(row, "last_review_at"),
        "next_review_at": _safe_get(row, "next_review_at"),
        "created_at": row["created_at"],
        "is_due": bool(_safe_get(row, "next_review_at")),
    }


def _safe_get(row, key: str, default=None):
    """安全获取列值，避免列不存在时抛出 KeyError"""
    try:
        return row[key] if row[key] is not None else default
    except (KeyError, IndexError):
        return default


def _difficulty_to_int(d: str | int) -> int:
    """将 difficulty 值转为整数 1-5"""
    if isinstance(d, int):
        return max(1, min(d, 5))
    mapping = {"easy": 1, "medium": 3, "hard": 5}
    return mapping.get(str(d).lower(), 2)


def _int_to_difficulty(d: int) -> str:
    if d <= 2:
        return "easy"
    elif d <= 4:
        return "medium"
    return "hard"


# ============ CRUD ============

@router.get("")
async def list_cards(
    skip: int = Query(0),
    limit: int = Query(50),
    category: str = Query(""),
    difficulty: int = Query(0),
    user_id: int = Depends(get_current_user_id),
):
    """获取知识卡片列表"""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        query = "SELECT * FROM cards WHERE user_id = ?"
        params = [user_id]
        if category:
            query += " AND category = ?"
            params.append(category)
        if difficulty:
            query += " AND difficulty = ?"
            params.append(_int_to_difficulty(difficulty))
        query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, skip])
        cursor.execute(query, params)
        rows = cursor.fetchall()
        conn.close()
        return [row_to_card(r) for r in rows]
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/today")
async def get_today_cards(user_id: int = Depends(get_current_user_id)):
    """获取今日待复习卡片"""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM cards WHERE user_id = ? ORDER BY review_count ASC LIMIT 20",
            (user_id,),
        )
        rows = cursor.fetchall()
        conn.close()
        return [row_to_card(r) for r in rows]
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/due-count")
async def get_due_count(user_id: int = Depends(get_current_user_id)):
    """获取待复习卡片数量"""
    return {"count": 0}


@router.get("/{card_id}")
async def get_card(card_id: int, user_id: int = Depends(get_current_user_id)):
    """获取卡片详情"""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM cards WHERE id = ? AND user_id = ?",
            (card_id, user_id),
        )
        row = cursor.fetchone()
        conn.close()
        if not row:
            raise HTTPException(status_code=404, detail="卡片不存在")
        return row_to_card(row)
    except HTTPException:
        raise
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("")
async def create_card(req: CreateCardRequest, user_id: int = Depends(get_current_user_id)):
    """创建知识卡片"""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO cards
            (user_id, note_id, title, content, difficulty, keywords)
            VALUES (?, ?, ?, ?, ?, ?)""",
            (
                user_id,
                req.note_id if req.note_id > 0 else None,
                req.title,
                req.content,
                _int_to_difficulty(req.difficulty),
                json.dumps(req.keywords, ensure_ascii=False),
            ),
        )
        conn.commit()
        card_id = cursor.lastrowid
        cursor.execute("SELECT * FROM cards WHERE id = ?", (card_id,))
        row = cursor.fetchone()
        conn.close()
        return row_to_card(row)
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{card_id}/review")
async def submit_review(
    card_id: int,
    req: ReviewRequest,
    time_spent: int = Query(0),
    user_id: int = Depends(get_current_user_id),
):
    """提交复习结果"""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM cards WHERE id = ? AND user_id = ?",
            (card_id, user_id),
        )
        row = cursor.fetchone()
        if not row:
            conn.close()
            raise HTTPException(status_code=404, detail="卡片不存在")

        review_count = (row["review_count"] or 0) + 1
        cursor.execute(
            "UPDATE cards SET review_count = ? WHERE id = ?",
            (review_count, card_id),
        )
        conn.commit()
        conn.close()
        return {
            "card_id": card_id,
            "next_review_at": "",
            "interval_days": 1,
            "message": "复习记录已保存",
        }
    except HTTPException:
        raise
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{card_id}")
async def delete_card(card_id: int, user_id: int = Depends(get_current_user_id)):
    """删除卡片"""
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "DELETE FROM cards WHERE id = ? AND user_id = ?",
            (card_id, user_id),
        )
        conn.commit()
        conn.close()
        return {"success": True}
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=str(e))


# ============ 从会议记录生成知识卡片 ============

@router.post("/generate-from-meeting")
async def generate_from_meeting(
    req: GenerateFromMeetingRequest,
    user_id: int = Depends(get_current_user_id),
):
    """
    根据会议记录自动生成知识卡片。
    先获取会议内容 → 调用 AI 提取知识点 → 写入 cards 表 → 返回生成的卡片列表。
    """
    import traceback
    conn = get_connection()
    try:
        # 1. 获取会议记录
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM meetings WHERE id = ? AND user_id = ?",
            (req.meeting_id, user_id),
        )
        meeting = cursor.fetchone()
        if not meeting:
            conn.close()
            raise HTTPException(status_code=404, detail="会议记录不存在")

        text = meeting["text"] or ""
        keywords_json = meeting["keywords"] or "[]"
        try:
            existing_keywords = json.loads(keywords_json) if isinstance(keywords_json, str) else keywords_json
        except (json.JSONDecodeError, TypeError):
            existing_keywords = []
        mindmap = meeting["mindmap"] or ""
        title = meeting["title"] or "会议记录"

        # 2. 构建 AI 输入
        meeting_content = f"会议主题：{title}\n\n"
        if existing_keywords:
            meeting_content += f"关键词：{', '.join(existing_keywords)}\n\n"
        if mindmap:
            meeting_content += f"思维导图：\n{mindmap}\n\n"
        if text:
            meeting_content += f"会议内容：\n{text[:4000]}"

        # 3. 调用 AI 生成卡片
        try:
            from qwen_service import generate_knowledge_cards
            print(f"[cards] 开始 AI 生成，内容长度: {len(meeting_content)}")
            cards_data = await generate_knowledge_cards(meeting_content)
            print(f"[cards] AI 返回 {len(cards_data)} 张卡片")
        except Exception as ai_err:
            print(f"[cards] AI 生成失败，使用规则引擎降级: {ai_err}")
            cards_data = _generate_cards_fallback(text, existing_keywords, mindmap)

        if not cards_data or not isinstance(cards_data, list):
            cards_data = _generate_cards_fallback(text, existing_keywords, mindmap)
            print(f"[cards] 规则引擎降级生成 {len(cards_data)} 张卡片")

        # 4. 写入数据库
        created_cards = []
        for card in cards_data:
            difficulty_str = _int_to_difficulty(card.get("difficulty", 2))
            kw = card.get("keywords", existing_keywords[:3])
            cursor.execute(
                """INSERT INTO cards
                (user_id, note_id, title, content, difficulty, keywords)
                VALUES (?, ?, ?, ?, ?, ?)""",
                (
                    user_id,
                    None,  # NULL 表示直接来源于会议记录，跳过 note_id 外键检查
                    card.get("title", "知识点"),
                    card.get("content", ""),
                    difficulty_str,
                    json.dumps(kw, ensure_ascii=False),
                ),
            )
            card_id = cursor.lastrowid
            created_cards.append({
                "id": card_id,
                "user_id": user_id,
                "note_id": 0,
                "title": card.get("title", "知识点"),
                "content": card.get("content", ""),
                "difficulty": card.get("difficulty", 2),
                "keywords": kw,
                "review_count": 0,
                "created_at": "",
                "is_due": True,
            })

        conn.commit()
        conn.close()

        return {
            "success": True,
            "message": f"已生成 {len(created_cards)} 张知识卡片",
            "cards": created_cards,
        }
    except HTTPException:
        raise
    except Exception as e:
        conn.close()
        print(f"[cards.generate_from_meeting] ERROR: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"生成失败: {str(e)}")


def _generate_cards_fallback(text: str, keywords: list, mindmap: str) -> list:
    """本地规则引擎降级：从会议内容提取知识点生成卡片
    优先使用真实会议文本内容，避免使用 AI 降级模板文本
    """
    import re

    # 模板关键词，用于过滤 AI fallback 生成的占位内容
    _TEMPLATE_KEYWORDS = [
        "会议录音", "录音已保存", "转写文本共", "查看关键词",
        "AI 对话", "保存到记录", "配置 AI API", "生成完整",
        "请配置", "API Key",
    ]

    def _is_template_line(line: str) -> bool:
        """判断是否是降级模板内容"""
        for kw in _TEMPLATE_KEYWORDS:
            if kw in line:
                return True
        return False

    # STEP 1: 优先从真实会议文本中提取关键句
    sentences = []
    if text and len(text) > 10:
        # 按句号、问号、感叹号、换行切分
        raw_sentences = re.split(r'[。！？\n]+', text)
        sentences = [s.strip() for s in raw_sentences if len(s.strip()) > 8 and len(s.strip()) < 60]

    # STEP 2: 从思维导图中提取（过滤模板内容）
    mindmap_topics = []
    if mindmap:
        lines = mindmap.split("\n")
        for line in lines:
            line = line.strip()
            # 过滤空白、括号开头、模板内容
            if not line or line.startswith("(") or len(line) > 30:
                continue
            if _is_template_line(line):
                continue
            mindmap_topics.append(line)

    # STEP 3: 构建候选话题 → 优先真实文本句，其次有效导图分支
    topics = sentences[:6]  # 最多6条关键句
    for mt in mindmap_topics:
        if mt not in topics:
            topics.append(mt)
    topics = topics[:6]

    # STEP 4: 如果没有任何有效话题，使用默认标题
    if not topics or len(topics) < 2:
        topics = ["会议核心议题", "讨论要点", "决策与行动项"]

    # STEP 5: 为每个话题生成卡片，尽量匹配原文上下文
    card_templates = [
        ("核心概念", "核心内容：", 3),
        ("要点", "关键发现：", 2),
        ("行动项", "需要跟进的行动：", 2),
    ]

    # 提取 meeting text 中与话题最相关的上下文
    def _find_context(text: str, topic: str, max_len: int = 120) -> str:
        """在文本中查找与话题相关的内容片段"""
        if not text:
            return ""
        idx = text.find(topic)
        if idx >= 0:
            start = max(0, idx - 10)
            end = min(len(text), idx + max_len)
            snippet = text[start:end].strip()
            return snippet
        # 尝试模糊匹配：取文本前 200 字作为上下文
        return text[:120].strip()

    cards = []
    for i, topic in enumerate(topics[:5]):
        tpl_title, tpl_prefix, tpl_diff = card_templates[i % len(card_templates)]
        # 标题：第一个话题不加后缀，后续加模板后缀
        card_title = f"{topic[:20]}{tpl_title}" if i > 0 else topic[:25]
        if len(card_title) < 3:
            card_title = f"知识点{i + 1}"

        # 内容：优先用匹配到的原文上下文
        context = _find_context(text, topic)
        card_content = f"{tpl_prefix}{context}" if context else f"{tpl_prefix}{topic}（请结合会议内容深入理解）"

        cards.append({
            "title": card_title,
            "content": card_content,
            "difficulty": tpl_diff,
            "keywords": keywords[:3] if keywords else [],
        })

    return cards
