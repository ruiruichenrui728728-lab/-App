"""
AI Builder 智能指令路由
用户通过自然语言描述生成自定义功能
"""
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

def generate_feature_config(prompt: str) -> dict:
    """
    使用 AI 生成功能配置
    这里可以接入 Coze SDK 或其他 AI 服务
    """
    # 默认配置模板
    default_config = {
        "type": "custom",
        "name": "自定义功能",
        "description": prompt,
        "rules": [],
        "actions": [],
        "triggers": [],
    }

    # 根据 prompt 关键词识别功能类型并生成配置
    prompt_lower = prompt.lower()

    # 打卡类功能
    if any(keyword in prompt_lower for keyword in ['打卡', '签到', 'check-in', 'check in']):
        default_config.update({
            "type": "check_in",
            "name": "每日打卡",
            "description": "记录每日学习打卡情况",
            "rules": [
                {"type": "daily", "field": "completed", "target": True},
                {"type": "streak", "field": "consecutive_days", "target": 7}
            ],
            "actions": [
                {"type": "increment", "field": "streak_days"},
                {"type": "check_achievement", "condition": "streak_reached"}
            ],
            "triggers": [
                {"type": "daily", "time": "09:00", "message": "今日打卡提醒"}
            ]
        })

    # 习惯追踪类
    elif any(keyword in prompt_lower for keyword in ['习惯', 'habit', '追踪', 'track']):
        default_config.update({
            "type": "habit",
            "name": "习惯追踪",
            "description": "追踪和培养好习惯",
            "rules": [
                {"type": "frequency", "field": "frequency", "target": 1}
            ],
            "actions": [
                {"type": "log", "field": "completed_at"},
                {"type": "update_stats", "field": "current_streak"}
            ],
            "triggers": [
                {"type": "daily", "time": "20:00", "message": "记得完成今日习惯"}
            ]
        })

    # 提醒类功能
    elif any(keyword in prompt_lower for keyword in ['提醒', 'remind', '通知']):
        default_config.update({
            "type": "reminder",
            "name": "智能提醒",
            "description": "定时提醒任务",
            "rules": [],
            "actions": [
                {"type": "send_notification", "message": prompt}
            ],
            "triggers": [
                {"type": "time_based", "interval": "daily"}
            ]
        })

    # 目标规划类
    elif any(keyword in prompt_lower for keyword in ['目标', 'goal', '计划', 'plan']):
        default_config.update({
            "type": "goal",
            "name": "目标规划",
            "description": "设定和追踪目标",
            "rules": [
                {"type": "progress", "field": "completion_rate", "target": 100}
            ],
            "actions": [
                {"type": "update_progress", "field": "completion_rate"},
                {"type": "check_milestone", "condition": "milestone_reached"}
            ],
            "triggers": []
        })

    # 统计分析类
    elif any(keyword in prompt_lower for keyword in ['统计', '统计', 'analytics', 'report']):
        default_config.update({
            "type": "analytics",
            "name": "数据统计",
            "description": "生成学习数据报告",
            "rules": [
                {"type": "aggregate", "fields": ["time_spent", "completed_tasks"]}
            ],
            "actions": [
                {"type": "generate_report", "format": "daily"},
                {"type": "send_summary", "frequency": "weekly"}
            ],
            "triggers": [
                {"type": "schedule", "frequency": "weekly"}
            ]
        })

    # 默认自定义功能
    else:
        default_config.update({
            "type": "custom",
            "name": f"自定义功能",
            "description": prompt,
            "rules": [{"type": "custom", "description": prompt}],
            "actions": [{"type": "custom", "description": prompt}],
            "triggers": []
        })

    return default_config


def determine_feature_type(prompt: str) -> str:
    """根据 prompt 确定功能类型"""
    prompt_lower = prompt.lower()

    type_keywords = {
        "check_in": ['打卡', '签到', 'check-in', 'check in', '每日完成'],
        "habit": ['习惯', 'habit', '养成', '培养'],
        "reminder": ['提醒', 'remind', '通知', '闹钟'],
        "goal": ['目标', 'goal', '计划', 'plan', '任务'],
        "analytics": ['统计', 'analytics', '报告', 'report', '数据'],
    }

    for feature_type, keywords in type_keywords.items():
        if any(keyword in prompt_lower for keyword in keywords):
            return feature_type

    return "custom"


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
        # 使用 AI 生成功能配置
        generated_config = generate_feature_config(request.prompt)
        feature_type = determine_feature_type(request.prompt)

        # 创建新功能
        new_feature = CustomFeature(
            user_id=current_user.id,
            name=request.name or generated_config.get("name", "自定义功能"),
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

    # 重新生成配置
    generated_config = generate_feature_config(prompt)
    feature_type = determine_feature_type(prompt)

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
