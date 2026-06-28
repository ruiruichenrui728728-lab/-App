"""
Pydantic 数据模型与 schema 定义
"""
from pydantic import BaseModel, Field
from typing import Optional, List, Any
from datetime import datetime


# ============ 用户相关 ============
class UserRegister(BaseModel):
    email: str
    password: str
    nickname: Optional[str] = ""


class UserLogin(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    nickname: str
    avatar: str
    phone: str
    created_at: Optional[str] = None


# ============ AI 问答 ============
class GenerateTasksRequest(BaseModel):
    """AI 生成待办事项请求"""
    userInput: str = Field(..., description="用户输入的学习计划描述")


class TaskItemSchema(BaseModel):
    """待办事项"""
    id: Optional[str] = None
    title: str
    subject: str = "学习"
    difficulty: str = "medium"  # easy | medium | hard
    estimatedTime: int = 30  # 分钟
    isDaily: bool = False


class GenerateTasksResponse(BaseModel):
    """AI 生成待办事项响应"""
    success: bool
    tasks: List[TaskItemSchema] = []
    error: Optional[str] = None


# ============ AI Builder ============
class GenerateModuleRequest(BaseModel):
    """AI 生成学习模块请求"""
    prompt: str = Field(..., description="用户描述的学习需求")


class ModuleTaskSchema(BaseModel):
    """模块任务"""
    id: Optional[str] = None
    title: str
    description: Optional[str] = None
    difficulty: str = "medium"
    estimatedTime: int = 30
    isCompleted: bool = False
    order: int = 0


class ModuleConfigSchema(BaseModel):
    """模块配置项"""
    key: str
    label: str
    type: str = "text"
    value: Any = ""
    description: Optional[str] = None
    options: Optional[List[str]] = None


class GeneratedConfigSchema(BaseModel):
    """AI 生成的配置"""
    icon: Optional[str] = "📚"
    color: Optional[str] = "#6c5ce7"
    tasks: Optional[List[ModuleTaskSchema]] = []
    configs: Optional[List[ModuleConfigSchema]] = []
    config_params: Optional[dict] = {}


class GenerateModuleResponse(BaseModel):
    """AI 生成学习模块响应"""
    id: Optional[int] = None
    name: str
    description: str = ""
    generated_config: Optional[GeneratedConfigSchema] = None


class CustomFeatureSchema(BaseModel):
    """自定义功能"""
    id: Optional[int] = None
    name: str
    description: Optional[str] = ""
    prompt: str
    feature_type: str = "custom"
    status: str = "active"
    usage_count: int = 0
    generated_config: Optional[dict] = {}
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class UpdateFeatureRequest(BaseModel):
    """更新功能请求"""
    name: Optional[str] = None
    description: Optional[str] = None
    generated_config: Optional[dict] = None
