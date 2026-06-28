"""
千问 (Qwen) LLM 服务层
通过 DashScope API 调用千问大模型
"""
import json
import os
import re
from typing import AsyncGenerator

import httpx
from config import get_settings

settings = get_settings()

DASHSCOPE_BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1"


def _get_headers() -> dict:
    """获取请求头（优先使用动态运行时配置的 API Key）"""
    api_key = _get_api_key()
    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }


def _get_api_key() -> str:
    """获取 API Key（优先读运行时配置 > .env），返回空字符串表示未配置"""
    from api_config_manager import get_api_key as _dynamic_key
    dynamic = _dynamic_key()
    if dynamic:
        return dynamic

    # fallback 到 .env
    key = settings.DASHSCOPE_API_KEY
    if not key or key.startswith("sk-xxxx"):
        return ""
    return key


def _get_model_name(default_model: str = None) -> str:
    """获取模型名称（优先读运行时配置 > .env）"""
    from api_config_manager import get_text_model
    model = get_text_model()
    if model:
        return model
    return default_model or settings.QWEN_TEXT_MODEL or "qwen-plus"


async def chat_completion(
    system_prompt: str,
    user_message: str,
    temperature: float = 0.7,
    max_tokens: int = 2048,
) -> str:
    """
    调用千问对话完成 API

    Args:
        system_prompt: 系统提示词
        user_message: 用户消息
        temperature: 温度参数
        max_tokens: 最大 token 数

    Returns:
        AI 生成的文本响应
    """
    api_key = _get_api_key()
    if not api_key:
        raise ValueError("DASHSCOPE_API_KEY 未配置，请在 server-python/.env 中设置有效的 API Key")

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            f"{DASHSCOPE_BASE_URL}/chat/completions",
            headers=_get_headers(),
            json={
                "model": _get_model_name(),
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message},
                ],
                "temperature": temperature,
                "max_tokens": max_tokens,
            },
        )
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]


def _extract_json(text: str) -> dict:
    """从文本中提取 JSON 对象"""
    # 尝试直接解析
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # 尝试提取 ```json ... ``` 代码块
    json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', text)
    if json_match:
        try:
            return json.loads(json_match.group(1))
        except json.JSONDecodeError:
            pass

    # 尝试提取 { ... } 对象
    brace_match = re.search(r'\{[\s\S]*\}', text)
    if brace_match:
        try:
            return json.loads(brace_match.group(0))
        except json.JSONDecodeError:
            pass

    # 返回空对象作为降级
    return {}


# ============ AI 生成待办事项 ============

SYSTEM_PROMPT_TASKS = """你是一个学习规划助手。用户会描述他们的学习目标或计划，请帮他们将描述拆解成具体的待办事项。

请以 JSON 格式返回，格式如下：
{
  "tasks": [
    {
      "title": "任务标题",
      "subject": "学科名称（如：数学、英语、编程等）",
      "difficulty": "easy|medium|hard",
      "estimatedTime": 30,
      "isDaily": false
    }
  ]
}

要求：
1. 将用户的目标拆解为 3-7 个具体、可执行的小任务
2. 每个任务的预估时间在 10-90 分钟之间
3. 如果是日常习惯类任务（如背单词），isDaily 设为 true
4. 学科名称请使用中文
5. 难度根据任务复杂度合理设置
6. 只返回 JSON，不要包含其他内容"""


async def generate_tasks(user_input: str) -> dict:
    """生成待办事项列表"""
    api_key = _get_api_key()

    # 无 API Key 时使用本地规则引擎降级
    if not api_key:
        return _generate_tasks_fallback(user_input)

    try:
        response_text = await chat_completion(
            system_prompt=SYSTEM_PROMPT_TASKS,
            user_message=user_input,
            temperature=0.7,
        )
        result = _extract_json(response_text)
        if "tasks" in result and isinstance(result["tasks"], list):
            return result
        # 如果解析失败，用规则引擎降级
        return _generate_tasks_fallback(user_input)
    except Exception:
        return _generate_tasks_fallback(user_input)


def _generate_tasks_fallback(user_input: str) -> dict:
    """本地规则引擎降级方案"""
    # 关键词 → 学科映射
    subject_keywords = {
        "数学": "数学", "高数": "数学", "微积分": "数学", "线性代数": "数学",
        "英语": "英语", "单词": "英语", "语法": "英语", "口语": "英语",
        "编程": "编程", "Python": "编程", "代码": "编程", "算法": "编程",
        "物理": "物理", "化学": "化学", "历史": "历史", "政治": "政治",
    }

    detected_subject = "学习"
    for keyword, subject in subject_keywords.items():
        if keyword in user_input:
            detected_subject = subject
            break

    # 关键词 → 难度
    is_hard = any(w in user_input for w in ["复习", "考试", "难题", "冲刺"])
    is_easy = any(w in user_input for w in ["基础", "入门", "了解", "看看"])
    difficulty = "hard" if is_hard else "easy" if is_easy else "medium"

    # 是否是每日习惯
    is_daily = any(w in user_input for w in ["每天", "每日", "日常", "坚持", "习惯"])

    # 生成任务
    tasks = []
    task_templates = [
        f"学习{detected_subject}基础知识",
        f"完成{detected_subject}练习题",
        f"复习{detected_subject}重点概念",
        f"整理{detected_subject}笔记",
    ]

    import hashlib
    for i, title in enumerate(task_templates):
        task_id = hashlib.md5(f"{user_input}_{i}".encode()).hexdigest()[:12]
        tasks.append({
            "title": title,
            "subject": detected_subject,
            "difficulty": difficulty,
            "estimatedTime": 30,
            "isDaily": is_daily,
        })

    return {"tasks": tasks}


# ============ AI 生成学习模块 ============

SYSTEM_PROMPT_MODULE = """你是一个学习系统功能设计助手。用户会描述他们想要的学习功能或模块，请帮他们设计一个完整的学习模块。

请以 JSON 格式返回：
{
  "name": "模块名称（简洁，不超过8个字）",
  "description": "模块功能描述",
  "generated_config": {
    "icon": "📚",
    "color": "#6c5ce7",
    "tasks": [
      {
        "title": "任务名称",
        "description": "任务描述",
        "difficulty": "easy|medium|hard",
        "estimatedTime": 30,
        "order": 0
      }
    ],
    "configs": [
      {
        "key": "daily_count",
        "label": "每日数量",
        "type": "number",
        "value": 10,
        "description": "每天学习的内容数量"
      }
    ]
  }
}

要求：
1. icon 从以下选择：📚📝🎯💪🧠🏆⏰📊✨🎵📖💻🔬
2. color 从以下选择：#6c5ce7 #00b894 #fdcb6e #e17055 #74b9ff #a29bfe #fd79a8 #00cec9 #e84393
3. 生成 2-4 个有层级关系的子任务
4. 生成 1-3 个配置项（可选类型：number, text, toggle, select）
5. 只返回 JSON，不要包含其他内容"""


async def generate_module(prompt: str) -> dict:
    """生成学习模块"""
    api_key = _get_api_key()

    if not api_key:
        return _generate_module_fallback(prompt)

    try:
        response_text = await chat_completion(
            system_prompt=SYSTEM_PROMPT_MODULE,
            user_message=prompt,
            temperature=0.8,
            max_tokens=3072,
        )
        result = _extract_json(response_text)

        # 确保必要字段存在
        if "name" not in result:
            result["name"] = "自定义模块"
        if "description" not in result:
            result["description"] = prompt
        if "generated_config" not in result:
            result["generated_config"] = {}

        result["id"] = None  # 前端期望有 id 字段
        return result
    except Exception:
        return _generate_module_fallback(prompt)


def _generate_module_fallback(prompt: str) -> dict:
    """本地降级方案"""
    # 从 prompt 提取特征
    name = "学习模块"
    description = prompt
    icon = "📚"
    color = "#6c5ce7"

    name_keywords = {
        "番茄": ("🍅番茄钟", "#e17055"),
        "笔记": ("📝笔记本", "#6c5ce7"),
        "单词": ("📖背单词", "#74b9ff"),
        "阅读": ("📚阅读器", "#00b894"),
        "运动": ("💪运动打卡", "#fd79a8"),
        "复习": ("🧠复习器", "#a29bfe"),
        "数学": ("🔬数学练习", "#6c5ce7"),
        "英语": ("🇬🇧英语学习", "#fdcb6e"),
    }

    for keyword, (n, c) in name_keywords.items():
        if keyword in prompt:
            name = n
            icon = n[0]
            color = c
            break

    return {
        "id": None,
        "name": name,
        "description": description,
        "generated_config": {
            "icon": icon,
            "color": color,
            "tasks": [
                {"title": "今日学习任务", "description": "完成每日学习内容", "difficulty": "medium", "estimatedTime": 30, "order": 0},
                {"title": "复习巩固", "description": "回顾之前学过的内容", "difficulty": "easy", "estimatedTime": 20, "order": 1},
                {"title": "实践练习", "description": "动手练习加深理解", "difficulty": "hard", "estimatedTime": 40, "order": 2},
            ],
            "configs": [
                {"key": "daily_goal", "label": "每日目标", "type": "number", "value": 3, "description": "每天完成的任务数"},
                {"key": "reminder", "label": "学习提醒", "type": "toggle", "value": True, "description": "是否开启学习提醒"},
            ],
            "config_params": {
                "focus_duration_minutes": 25,
                "break_duration_minutes": 5,
            },
        },
    }


# ============ 会议录音处理 ============

SYSTEM_PROMPT_SUMMARY = """你是一个专业的会议纪要助手。请根据提供的会议转写文本，生成一份简洁清晰的会议摘要。

格式要求：
1. 【会议主题】：一句话概括会议的核心议题
2. 【关键内容】：列出3-5个最重要的讨论要点
3. 【决定事项】：列出会议中做出的决定（如有）
4. 【待办事项】：列出需要跟进的事项和责任人（如能从文本中识别）

请用中文回答，简洁明了。总长度控制在300字以内。"""

SYSTEM_PROMPT_KEYWORDS = """你是一个关键词提取助手。请从提供的文本中提取出5-10个最重要的关键词。

要求：
1. 关键词应是文本中的核心概念、术语或专业名词
2. 每个关键词2-6个字
3. 按重要性排序
4. 以 JSON 格式返回：{"keywords": ["关键词1", "关键词2", ...]}
5. 只返回 JSON，不要包含其他内容"""

SYSTEM_PROMPT_MINDMAP = """你是一个思维导图生成助手。请根据提供的会议文本，生成一个结构化的思维导图。

格式要求（使用缩进表示层级）：
会议主题
  分主题1
    要点1
    要点2
  分主题2
    要点1
    要点2
  待办事项

要求：
1. 至少有2-3个主要分支
2. 每个分支有2-4个子要点
3. 内容简洁，每个节点不超过15个字
4. 用中文输出"""

SYSTEM_PROMPT_TRANSLATE = """你是一个翻译助手。请将以下中文文本翻译成目标语言。

要求：
1. 准确翻译，保持原文意思
2. 专业术语使用标准翻译
3. 保持段落结构
4. 自然流畅"""

SYSTEM_PROMPT_CHAT = """你是一个会议助手AI。请根据提供的会议内容回答问题。

要求：
1. 只根据提供的会议内容回答，不要编造信息
2. 如果会议内容中没有相关信息，请明确说明
3. 回答简洁准确"""

SYSTEM_PROMPT_KNOWLEDGE_CARDS = """你是一个知识卡片生成助手。请根据提供的会议记录内容，提取出关键知识点，并生成结构化的知识卡片用于后续复习。

请以 JSON 数组格式返回，每张卡片包含以下字段：
[
  {
    "title": "卡片标题（简洁，不超过20字）",
    "content": "卡片内容（核心概念、定义、要点、或行动项，50-200字）",
    "difficulty": 1-5（难度：1=简单概念, 2=较易理解, 3=中等, 4=较难, 5=复杂专业）
  }
]

要求：
1. 生成 3-8 张知识卡片
2. 标题要精炼，能一眼看出知识点
3. 内容要包含核心概念的定义、关键数据、重要结论或行动项
4. 根据内容的专业程度合理设置 difficulty
5. 卡片之间应有一定的逻辑关联性
6. 如果有明确的待办事项或行动项，也应生成相应卡片
7. 只返回 JSON 数组，不要包含其他内容"""


async def generate_summary(text: str) -> str:
    """生成会议摘要"""
    api_key = _get_api_key()
    if not api_key:
        return _generate_summary_fallback(text)

    try:
        return await chat_completion(
            system_prompt=SYSTEM_PROMPT_SUMMARY,
            user_message=text[:3000],
            temperature=0.5,
            max_tokens=512,
        )
    except Exception:
        return _generate_summary_fallback(text)


def _generate_summary_fallback(text: str) -> str:
    """本地摘要降级方案"""
    lines = text.strip().split('\n')
    key_lines = [l for l in lines[:20] if len(l) > 10][:5]

    summary_parts = ["【会议主题】"]
    if key_lines:
        summary_parts.append("根据录音内容分析，会议主要围绕以下议题展开讨论。")

    summary_parts.append("\n【关键内容】")
    for i, line in enumerate(key_lines[:3]):
        summary_parts.append(f"{i + 1}. {line[:80]}...")

    summary_parts.append("\n【决定事项】")
    summary_parts.append("（请配置 AI API Key 以获取更准确的摘要）")

    summary_parts.append("\n【待办事项】")
    summary_parts.append("（请配置 AI API Key 以提取待办事项）")

    return "\n".join(summary_parts)


async def extract_keywords(text: str) -> list:
    """提取关键词"""
    api_key = _get_api_key()
    if not api_key:
        return _extract_keywords_fallback(text)

    try:
        response_text = await chat_completion(
            system_prompt=SYSTEM_PROMPT_KEYWORDS,
            user_message=text[:2000],
            temperature=0.3,
            max_tokens=256,
        )
        result = _extract_json(response_text)
        return result.get("keywords", [])
    except Exception:
        return _extract_keywords_fallback(text)


def _extract_keywords_fallback(text: str) -> list:
    """本地关键词降级方案"""
    import re
    words = re.findall(r'[\u4e00-\u9fa5]{2,6}', text)
    word_count = {}
    for w in words:
        word_count[w] = word_count.get(w, 0) + 1
    stopwords = {'一个', '这个', '我们', '可以', '就是', '然后', '但是', '因为', '所以', '如果', '已经', '还是', '什么', '怎么', '这样', '那个', '都会', '之后', '之前', '没有'}
    filtered = [(w, c) for w, c in word_count.items() if w not in stopwords and c > 1]
    filtered.sort(key=lambda x: x[1], reverse=True)
    top_keywords = [w for w, _ in filtered[:8]]
    return top_keywords if top_keywords else ["会议", "讨论", "工作", "项目", "计划"]


async def generate_mindmap(text: str) -> str:
    """生成思维导图"""
    api_key = _get_api_key()
    if not api_key:
        return _generate_mindmap_fallback(text)

    try:
        return await chat_completion(
            system_prompt=SYSTEM_PROMPT_MINDMAP,
            user_message=text[:3000],
            temperature=0.6,
            max_tokens=1024,
        )
    except Exception:
        return _generate_mindmap_fallback(text)


def _generate_mindmap_fallback(text: str) -> str:
    """本地思维导图降级方案"""
    return f"""会议录音
  会议内容
    录音已保存
    转写文本共 {len(text)} 字
  后续操作
    查看关键词
    AI 对话提问
    保存到记录列表
  （请配置 AI API Key 以生成完整思维导图）"""


async def translate(text: str, target_language: str) -> str:
    """翻译文本"""
    api_key = _get_api_key()
    if not api_key:
        return f"[未配置 AI API Key，无法翻译到 {target_language}]"

    lang_names = {
        "en-US": "英语", "ja-JP": "日语", "ko-KR": "韩语",
        "fr-FR": "法语", "de-DE": "德语", "es-ES": "西班牙语",
        "it-IT": "意大利语", "ru-RU": "俄语", "pt-BR": "葡萄牙语",
        "ar-SA": "阿拉伯语", "hi-IN": "印地语",
    }
    lang_name = lang_names.get(target_language, target_language)

    try:
        return await chat_completion(
            system_prompt=f"{SYSTEM_PROMPT_TRANSLATE}\n目标语言：{lang_name}",
            user_message=text[:3000],
            temperature=0.3,
            max_tokens=2048,
        )
    except Exception as e:
        return f"[翻译失败: {str(e)}]"


async def generate_knowledge_cards(meeting_content: str) -> list:
    """根据会议内容生成知识卡片"""
    api_key = _get_api_key()
    if not api_key:
        return _generate_cards_fallback(meeting_content)

    try:
        response_text = await chat_completion(
            system_prompt=SYSTEM_PROMPT_KNOWLEDGE_CARDS,
            user_message=meeting_content[:4000],
            temperature=0.6,
            max_tokens=2048,
        )
        result = _extract_json(response_text)
        if isinstance(result, list) and len(result) > 0:
            # 确保每张卡片有必要的字段
            valid_cards = []
            for card in result:
                if isinstance(card, dict) and card.get("title"):
                    valid_cards.append({
                        "title": card["title"][:40],
                        "content": card.get("content", "")[:500],
                        "difficulty": max(1, min(5, card.get("difficulty", 2))),
                    })
            if valid_cards:
                return valid_cards
        # 如果格式不对，降级
        return _generate_cards_fallback(meeting_content)
    except Exception:
        return _generate_cards_fallback(meeting_content)


def _generate_cards_fallback(content: str) -> list:
    """本地规则引擎降级：从会议内容提取知识点
    优先使用真实会议文本，过滤掉 metadata 头部信息
    """
    import re

    # 模板关键词（用于过滤 AI fallback 占位文本）
    _TEMPLATE_KEYWORDS = [
        "会议录音", "录音已保存", "转写文本共", "查看关键词",
        "AI 对话", "保存到记录", "配置 AI API", "生成完整",
        "请配置", "API Key",
    ]

    def _is_template(text: str) -> bool:
        for kw in _TEMPLATE_KEYWORDS:
            if kw in text:
                return True
        return False

    # 剥离 metadata 头部（"会议主题："、"关键词："、"思维导图："、"会议内容："）
    # 提取纯会议文本内容
    pure_text = content
    # 去掉 metadata 标签
    pure_text = re.sub(r'会议主题：.*?\n', '\n', pure_text)
    pure_text = re.sub(r'关键词：.*?\n', '\n', pure_text)
    pure_text = re.sub(r'思维导图：[\s\S]*?(?=会议内容：|\Z)', '', pure_text)
    pure_text = re.sub(r'会议内容：', '', pure_text)
    pure_text = pure_text.strip()

    # 按句号、问号、感叹号切分
    raw_sentences = re.split(r'[。！？\n]+', pure_text)
    sentences = [s.strip() for s in raw_sentences if len(s.strip()) > 6 and len(s.strip()) < 60]

    # 过滤模板内容
    topics = [s for s in sentences if not _is_template(s)][:6]

    # 也从原始 content 中提取关键词
    words = re.findall(r'[\u4e00-\u9fa5]{2,6}', pure_text)
    word_count = {}
    stopwords = {'一个', '这个', '我们', '可以', '就是', '然后', '但是', '因为', '所以', '如果', '已经', '还是', '什么', '怎么', '这样', '那个', '都会', '之后', '之前', '没有'}
    for w in words:
        if w not in stopwords:
            word_count[w] = word_count.get(w, 0) + 1
    keywords = sorted(word_count, key=word_count.get, reverse=True)[:5]

    if not topics or len(topics) < 2:
        topics = ["会议核心议题", "讨论要点", "决策与行动项"]

    templates = [
        ("核心概念", "核心定义与关键内容："),
        ("详细要点", "关键内容梳理："),
        ("行动清单", "需要跟进的事项与结论："),
    ]

    cards = []
    for i, topic in enumerate(topics[:5]):
        tpl = templates[i % len(templates)]
        title = f"{topic[:18]}{tpl[0]}" if i > 0 else topic[:22]
        if len(title) < 3:
            title = f"知识点{i + 1}"

        cards.append({
            "title": title,
            "content": f"{tpl[1]}{topic}",
            "difficulty": 2 + (i % 2),
        })

    return cards


async def chat_about_content(text: str, question: str, history: list = None) -> str:
    """针对会议内容进行 AI 对话"""
    api_key = _get_api_key()
    if not api_key:
        return "请先在 server-python/.env 中配置 DASHSCOPE_API_KEY 以启用 AI 对话功能。"

    messages = [
        {"role": "system", "content": f"{SYSTEM_PROMPT_CHAT}\n\n会议内容：\n{text[:4000]}"},
    ]
    if history:
        messages.extend(history[-6:])
    messages.append({"role": "user", "content": question})

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                f"{DASHSCOPE_BASE_URL}/chat/completions",
                headers=_get_headers(),
                json={
                    "model": _get_model_name(),
                    "messages": messages,
                    "temperature": 0.7,
                    "max_tokens": 1024,
                },
            )
            response.raise_for_status()
            data = response.json()
            return data["choices"][0]["message"]["content"]
    except Exception as e:
        return f"AI 对话失败: {str(e)}"


async def asr_transcribe(audio_bytes: bytes) -> dict:
    """
    语音转文字（ASR）
    使用 DashScope Paraformer API
    """
    api_key = _get_api_key()
    if not api_key:
        return {"text": ""}

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            upload_resp = await client.post(
                "https://dashscope.aliyuncs.com/api/v1/uploads",
                headers={"Authorization": f"Bearer {api_key}"},
                files={"file": ("audio.wav", audio_bytes, "audio/wav")},
                data={"model": "paraformer-v2"},
            )
            upload_resp.raise_for_status()
            upload_data = upload_resp.json()
            file_url = upload_data.get("data", {}).get("uploaded_files", [{}])[0].get("url", "")

            if not file_url:
                return {"text": ""}

            asr_resp = await client.post(
                "https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "paraformer-v2",
                    "input": {"file_urls": [file_url]},
                    "parameters": {},
                },
            )
            asr_resp.raise_for_status()
            asr_data = asr_resp.json()
            results = asr_data.get("output", {}).get("results", [])
            text = " ".join([r.get("transcription", {}).get("text", "") for r in results])
            return {"text": text}
    except Exception as e:
        print(f"ASR 失败: {e}")
        return {"text": ""}
