"""
AI Builder 路由
处理 AI 生成待办事项、生成学习模块、管理自定义功能等
"""
import json
from fastapi import APIRouter, HTTPException, Depends, Request
from schemas import (
    GenerateTasksRequest,
    GenerateTasksResponse,
    TaskItemSchema,
    GenerateModuleRequest,
    GenerateModuleResponse,
    CustomFeatureSchema,
    UpdateFeatureRequest,
)
from qwen_service import generate_tasks, generate_module
from database import get_connection

router = APIRouter(prefix="/api/v1", tags=["AI"])


# ==========================================
# AI 生成待办事项
# ==========================================

@router.post("/ai/generate-tasks", response_model=GenerateTasksResponse)
async def api_generate_tasks(request: GenerateTasksRequest):
    """
    AI 根据用户描述生成待办事项列表
    前端调用: POST /api/v1/ai/generate-tasks
    """
    try:
        result = await generate_tasks(request.userInput)
        tasks = result.get("tasks", [])
        return GenerateTasksResponse(success=True, tasks=tasks)
    except ValueError as e:
        return GenerateTasksResponse(success=False, error=str(e))
    except Exception as e:
        return GenerateTasksResponse(success=False, error=f"生成失败: {str(e)}")


# ==========================================
# AI Builder - 生成学习模块
# ==========================================

@router.post("/ai-builder/generate", response_model=GenerateModuleResponse)
async def api_generate_module(request: GenerateModuleRequest):
    """
    AI 根据用户描述生成学习模块
    前端调用: POST /api/v1/ai-builder/generate
    """
    try:
        result = await generate_module(request.prompt)
        return GenerateModuleResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"生成失败: {str(e)}")


# ==========================================
# AI Builder - 自定义功能 CRUD
# ==========================================

@router.get("/ai-builder/features")
async def list_features(request: Request):
    """获取用户的自定义功能列表"""
    conn = get_connection()
    try:
        # 从 token 获取 user_id（简化处理，实际应从 JWT 解析）
        user_id = _get_user_id_from_request(request)
        if not user_id:
            return []  # 未登录返回空列表

        cursor = conn.execute(
            "SELECT * FROM ai_builder_features WHERE user_id = ? ORDER BY updated_at DESC",
            (user_id,),
        )
        features = []
        for row in cursor.fetchall():
            feature = dict(row)
            feature["generated_config"] = json.loads(feature.get("generated_config", "{}"))
            features.append(feature)
        return features
    finally:
        conn.close()


@router.delete("/ai-builder/features/{feature_id}")
async def delete_feature(feature_id: int, request: Request):
    """删除自定义功能"""
    conn = get_connection()
    try:
        user_id = _get_user_id_from_request(request)
        cursor = conn.execute(
            "DELETE FROM ai_builder_features WHERE id = ? AND user_id = ?",
            (feature_id, user_id),
        )
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="功能不存在或无权删除")
        return {"success": True}
    finally:
        conn.close()


@router.put("/ai-builder/features/{feature_id}")
async def update_feature(feature_id: int, update: UpdateFeatureRequest, request: Request):
    """更新自定义功能"""
    conn = get_connection()
    try:
        user_id = _get_user_id_from_request(request)

        updates = {}
        if update.name is not None:
            updates["name"] = update.name
        if update.description is not None:
            updates["description"] = update.description
        if update.generated_config is not None:
            updates["generated_config"] = json.dumps(update.generated_config)
        updates["updated_at"] = "datetime('now')"

        if not updates:
            raise HTTPException(status_code=400, detail="没有需要更新的字段")

        set_clause = ", ".join(f"{k} = {v}" if v == "datetime('now')" else f"{k} = ?" for k, v in updates.items())
        values = [v for v in updates.values() if v != "datetime('now')"]
        values.extend([feature_id, user_id])

        cursor = conn.execute(
            f"UPDATE ai_builder_features SET {set_clause} WHERE id = ? AND user_id = ?",
            values,
        )
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="功能不存在或无权修改")
        return {"success": True}
    finally:
        conn.close()


@router.post("/ai-builder/features/{feature_id}/use")
async def use_feature(feature_id: int, request: Request):
    """使用功能（增加使用计数）"""
    conn = get_connection()
    try:
        user_id = _get_user_id_from_request(request)
        cursor = conn.execute(
            "UPDATE ai_builder_features SET usage_count = usage_count + 1, updated_at = datetime('now') WHERE id = ? AND user_id = ?",
            (feature_id, user_id),
        )
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="功能不存在")
        return {"success": True, "message": "使用成功"}
    finally:
        conn.close()


# ==========================================
# 辅助函数
# ==========================================

def _get_user_id_from_request(request: Request) -> int | None:
    """
    从请求中提取 user_id
    简化实现：从 Authorization header 中提取
    实际生产环境应使用 JWT 中间件
    """
    import jwt as pyjwt
    from config import get_settings

    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None

    token = auth_header.replace("Bearer ", "")
    try:
        settings = get_settings()
        payload = pyjwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        return payload.get("user_id")
    except Exception:
        return None
