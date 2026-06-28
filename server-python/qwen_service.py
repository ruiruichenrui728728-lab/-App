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
    """获取请求头"""
    return {
        "Authorization": f"Bearer {settings.DASHSCOPE_API_KEY}",
        "Content-Type": "application/json",
    }


def _get_api_key() -> str:
    """获取 API Key，返回空字符串表示未配置"""
    key = settings.DASHSCOPE_API_KEY
    if not key or key.startswith("sk-xxxx"):
        return ""
    return key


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
                "model": settings.QWEN_TEXT_MODEL,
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
