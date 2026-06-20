"""
AI Builder 智能指令路由
用户通过自然语言描述，AI 生成自定义功能
"""
import json
import re
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import CustomFeature, User
from routes.auth import get_current_user

router = APIRouter(prefix="/api/v1/ai-builder", tags=["AI Builder"])


# ==================== Pydantic Schema ====================

class FeatureGenerateRequest(BaseModel):
    """生成功能的请求"""
    prompt: str  # 用户描述
    name: Optional[str] = None  # 功能名称（可选）


class FeatureGenerateResponse(BaseModel):
    """生成功能的响应"""
    id: int
    name: str
    description: Optional[str]
    feature_type: str
    generated_config: dict
    status: str


class FeatureUpdateRequest(BaseModel):
    """更新功能的请求"""
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    generated_config: Optional[dict] = None


class FeatureResponse(BaseModel):
    """功能详情响应"""
    id: int
    name: str
    description: Optional[str]
    prompt: str
    feature_type: str
    status: str
    usage_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ==================== AI 生成逻辑 ====================

AI_BUILDER_SYSTEM_PROMPT = """你是一个智能功能生成助手。用户会用自然语言描述一个想要的功能，你需要：
1. 理解用户的需求
2. 生成一个结构化的功能配置

请严格按照以下 JSON 格式返回（不要任何其他内容，只返回 JSON）：

{
  "name": "功能名称（简短有吸引力的中文名，4-8个字）",
  "feature_type": "类型（check_in/habit/reminder/goal/analytics/custom）",
  "description": "功能说明（一句话描述这个功能做什么）",
  "param_hints": {
    "param_name1": 默认值,
    "param_name2": "默认字符串值",
    ...更多根据需求推断的配置参数
  },
  "rules": [
    {"type": "规则类型", "field": "字段名", "target": 目标值, "description": "规则说明"}
  ],
  "actions": [
    {"type": "动作类型", "description": "动作说明"}
  ],
  "triggers": [
    {"type": "触发类型", "time": "时间", "description": "触发说明"}
  ]
}

注意事项：
- feature_type 根据功能性质选择：check_in（打卡签到类）、habit（习惯养成类）、reminder（提醒通知类）、goal（目标规划类）、analytics（统计报告类）、custom（其他自定义类）
- param_hints 是根据用户需求推断出的配置参数，命名用英文 snake_case
- rules 定义功能规则（如打卡规则、频率规则等），可以为空数组
- actions 定义可以执行的操作
- triggers 定义自动触发条件（如每日提醒等），可以为空数组
- 如果用户提到了具体时间、数字、频率等，务必体现在对应字段中"""


def _get_qwen_service():
    """延迟导入 QwenService，避免循环引用"""
    from qwen_service import QwenService
    return QwenService()


async def generate_feature_config_with_ai(prompt: str) -> dict:
    """
    使用千问 AI 根据用户描述生成功能配置
    """
    qwen = _get_qwen_service()

    # 检查是否有可用的 API Key
    if not qwen.api_key:
        return _fallback_generate(prompt)

    try:
        messages = [
            {"role": "system", "content": AI_BUILDER_SYSTEM_PROMPT},
            {"role": "user", "content": f"请根据以下描述生成功能配置：\n{prompt}"}
        ]

        result = await qwen.chat(messages, temperature=0.7)

        # 尝试从 AI 响应中提取 JSON
        config = _extract_json(result)

        if config and isinstance(config, dict) and "name" in config:
            # 组装最终配置
            param_hints = config.get("param_hints", {})

            final_config = {
                "name": config.get("name", "自定义功能"),
                "feature_type": config.get("feature_type", "custom"),
                "description": config.get("description", prompt),
                "rules": config.get("rules", []),
                "actions": config.get("actions", []),
                "triggers": config.get("triggers", []),
            }

            # 将 param_hints 的键值对展开到顶层（方便前端渲染表单）
            if param_hints and isinstance(param_hints, dict):
                final_config["config_params"] = param_hints

            return final_config
        else:
            # AI 返回格式不对，回退到关键词匹配
            return _fallback_generate(prompt)

    except Exception as e:
        print(f"[AI Builder] AI 生成失败，使用回退方案: {e}")
        return _fallback_generate(prompt)


def _extract_json(text: str) -> dict | None:
    """从 AI 返回的文本中提取 JSON 对象"""
    # 尝试直接解析
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # 尝试提取 ```json ... ``` 代码块
    json_match = re.search(r'```(?:json)?\s*\n?([\s\S]*?)\n?\s*```', text)
    if json_match:
        try:
            return json.loads(json_match.group(1))
        except json.JSONDecodeError:
            pass

    # 尝试提取 { ... } 配对
    brace_match = re.search(r'\{[\s\S]*\}', text)
    if brace_match:
        try:
            return json.loads(brace_match.group(0))
        except json.JSONDecodeError:
            pass

    return None


def _fallback_generate(prompt: str) -> dict:
    """回退方案：基于关键词匹配生成配置（当 AI 不可用时）"""
    prompt_lower = prompt.lower()

    config = {
        "name": "自定义功能",
        "feature_type": "custom",
        "description": prompt,
        "rules": [],
        "actions": [],
        "triggers": [],
    }

    # 打卡类
    if any(kw in prompt_lower for kw in ['打卡', '签到', 'check-in', 'check in']):
        config.update({
            "name": "每日打卡",
            "feature_type": "check_in",
            "description": "记录每日打卡情况，坚持养成好习惯",
            "rules": [{"type": "daily", "field": "completed", "target": True, "description": "每日完成打卡"}],
            "actions": [{"type": "check_in", "description": "记录今日打卡"}, {"type": "check_streak", "description": "查看连续打卡天数"}],
            "triggers": [{"type": "daily", "time": "09:00", "description": "每日打卡提醒"}],
        })

    # 习惯类
    elif any(kw in prompt_lower for kw in ['习惯', 'habit', '养成', '培养']):
        config.update({
            "name": "习惯追踪",
            "feature_type": "habit",
            "description": "追踪和培养好习惯，见证每天进步",
            "rules": [{"type": "daily", "field": "completed", "target": True, "description": "每日完成习惯"}],
            "actions": [{"type": "log", "description": "记录习惯完成情况"}, {"type": "view_progress", "description": "查看习惯进度"}],
            "triggers": [{"type": "daily", "time": "20:00", "description": "习惯提醒"}],
        })

    # 提醒类
    elif any(kw in prompt_lower for kw in ['提醒', 'remind', '通知', '闹钟']):
        config.update({
            "name": "智能提醒",
            "feature_type": "reminder",
            "description": "定时提醒，不再忘记重要事项",
            "rules": [],
            "actions": [{"type": "set_reminder", "description": "设置提醒时间"}],
            "triggers": [{"type": "scheduled", "time": "09:00", "description": "定时触发提醒"}],
        })

    # 目标类
    elif any(kw in prompt_lower for kw in ['目标', 'goal', '计划', 'plan']):
        config.update({
            "name": "目标规划",
            "feature_type": "goal",
            "description": "设定目标，追踪进度，达成里程碑",
            "rules": [{"type": "progress", "field": "completion_rate", "target": 100, "description": "追踪完成度"}],
            "actions": [{"type": "update_progress", "description": "更新进度"}, {"type": "view_milestone", "description": "查看里程碑"}],
            "triggers": [],
        })

    # 统计类
    elif any(kw in prompt_lower for kw in ['统计', 'analytics', '报告', 'report', '数据']):
        config.update({
            "name": "数据统计",
            "feature_type": "analytics",
            "description": "自动生成学习数据报告，掌握学习动态",
            "rules": [{"type": "aggregate", "description": "汇总学习数据"}],
            "actions": [{"type": "generate_report", "description": "生成统计报告"}, {"type": "view_charts", "description": "查看数据图表"}],
            "triggers": [{"type": "weekly", "description": "每周自动生成报告"}],
        })

    # 番茄钟
    elif any(kw in prompt_lower for kw in ['番茄', '专注', '计时', 'pomodoro', 'focus']):
        config.update({
            "name": "番茄专注",
            "feature_type": "habit",
            "description": "番茄工作法，提升专注效率",
            "rules": [{"type": "session", "field": "completed", "target": True, "description": "完成一个番茄钟"}],
            "actions": [{"type": "start_timer", "description": "开始计时"}, {"type": "pause_timer", "description": "暂停计时"}],
            "triggers": [{"type": "timer_end", "description": "计时结束提醒"}],
            "config_params": {
                "focus_duration_minutes": 25,
                "break_duration_minutes": 5,
                "long_break_duration_minutes": 15,
                "sessions_per_cycle": 4,
            },
        })

    else:
        config.update({
            "name": "自定义功能",
            "feature_type": "custom",
            "description": prompt,
            "rules": [{"type": "custom", "description": prompt}],
            "actions": [{"type": "custom", "description": prompt}],
            "triggers": [],
        })

    return config


# ==================== API 路由 ====================

@router.post("/generate", response_model=FeatureGenerateResponse)
async def generate_feature(
    request: FeatureGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    生成新的自定义功能
    用户输入自然语言描述，AI 生成对应的功能配置
    """
    try:
        # 使用千问 AI 生成功能配置
        generated_config = await generate_feature_config_with_ai(request.prompt)
        feature_type = generated_config.get("feature_type", "custom")
        name = request.name or generated_config.get("name", "自定义功能")

        # 创建新功能
        new_feature = CustomFeature(
            user_id=current_user.id,
            name=name,
            description=generated_config.get("description", ""),
            prompt=request.prompt,
            generated_config=generated_config,
            feature_type=feature_type,
            status="active"
        )

        db.add(new_feature)
        db.commit()
        db.refresh(new_feature)

        return FeatureGenerateResponse(
            id=new_feature.id,
            name=new_feature.name,
            description=new_feature.description,
            feature_type=new_feature.feature_type,
            generated_config=new_feature.generated_config,
            status=new_feature.status
        )

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"生成功能失败: {str(e)}")


@router.get("/features", response_model=List[FeatureResponse])
async def get_features(
    status: Optional[str] = None,
    feature_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取用户的所有自定义功能"""
    query = db.query(CustomFeature).filter(CustomFeature.user_id == current_user.id)

    if status:
        query = query.filter(CustomFeature.status == status)
    if feature_type:
        query = query.filter(CustomFeature.feature_type == feature_type)

    features = query.order_by(CustomFeature.updated_at.desc()).all()
    return features


@router.get("/features/{feature_id}", response_model=FeatureResponse)
async def get_feature(
    feature_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取单个功能详情"""
    feature = db.query(CustomFeature).filter(
        CustomFeature.id == feature_id,
        CustomFeature.user_id == current_user.id
    ).first()

    if not feature:
        raise HTTPException(status_code=404, detail="功能不存在")

    return feature


@router.put("/features/{feature_id}", response_model=FeatureResponse)
async def update_feature(
    feature_id: int,
    request: FeatureUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """更新功能"""
    feature = db.query(CustomFeature).filter(
        CustomFeature.id == feature_id,
        CustomFeature.user_id == current_user.id
    ).first()

    if not feature:
        raise HTTPException(status_code=404, detail="功能不存在")

    # 更新字段
    if request.name is not None:
        feature.name = request.name
    if request.description is not None:
        feature.description = request.description
    if request.status is not None:
        feature.status = request.status
    if request.generated_config is not None:
        feature.generated_config = request.generated_config

    feature.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(feature)

    return feature


@router.delete("/features/{feature_id}")
async def delete_feature(
    feature_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """删除功能"""
    feature = db.query(CustomFeature).filter(
        CustomFeature.id == feature_id,
        CustomFeature.user_id == current_user.id
    ).first()

    if not feature:
        raise HTTPException(status_code=404, detail="功能不存在")

    db.delete(feature)
    db.commit()

    return {"message": "删除成功"}


@router.post("/features/{feature_id}/use")
async def use_feature(
    feature_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """使用功能（增加使用次数）"""
    feature = db.query(CustomFeature).filter(
        CustomFeature.id == feature_id,
        CustomFeature.user_id == current_user.id
    ).first()

    if not feature:
        raise HTTPException(status_code=404, detail="功能不存在")

    if feature.status != "active":
        raise HTTPException(status_code=400, detail="功能已停用")

    feature.usage_count += 1
    feature.updated_at = datetime.utcnow()
    db.commit()

    return {
        "message": "功能已使用",
        "usage_count": feature.usage_count,
        "config": feature.generated_config
    }


@router.post("/regenerate/{feature_id}", response_model=FeatureGenerateResponse)
async def regenerate_feature(
    feature_id: int,
    new_prompt: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    重新生成功能配置
    可以提供新的 prompt 或使用原有的 prompt 重新生成
    """
    feature = db.query(CustomFeature).filter(
        CustomFeature.id == feature_id,
        CustomFeature.user_id == current_user.id
    ).first()

    if not feature:
        raise HTTPException(status_code=404, detail="功能不存在")

    # 使用新的 prompt 或原有的 prompt
    prompt = new_prompt if new_prompt else feature.prompt

    # 使用千问 AI 重新生成配置
    generated_config = await generate_feature_config_with_ai(prompt)
    feature_type = generated_config.get("feature_type", "custom")

    # 更新功能
    feature.name = generated_config.get("name", feature.name)
    feature.description = generated_config.get("description", feature.description)
    feature.prompt = prompt
    feature.generated_config = generated_config
    feature.feature_type = feature_type
    feature.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(feature)

    return FeatureGenerateResponse(
        id=feature.id,
        name=feature.name,
        description=feature.description,
        feature_type=feature.feature_type,
        generated_config=feature.generated_config,
        status=feature.status
    )
