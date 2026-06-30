"""
认证路由 - 用户注册、登录、第三方登录
"""
import hashlib
from datetime import datetime, timedelta
import jwt
from fastapi import APIRouter, HTTPException, Depends, Header
from pydantic import BaseModel
from database import get_connection
from config import get_settings

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
settings = get_settings()


# ============ 请求体 ============
class RegisterRequest(BaseModel):
    username: str
    email: str = ""          # 允许空，后端兜底为 phone@phone.local
    password: str
    phone: str = ""


class LoginRequest(BaseModel):
    email: str = ""          # 兼容手机号 / 邮箱登录
    password: str
    phone: str = ""          # 兼容手机号登录


class SocialAuthRequest(BaseModel):
    provider: str
    code: str


# ============ 工具函数 ============
def hash_password(password: str) -> str:
    """SHA-256 密码哈希"""
    return hashlib.sha256(password.encode()).hexdigest()


def verify_password(password: str, password_hash: str) -> bool:
    """验证密码"""
    return hash_password(password) == password_hash


def create_token(user_id: int) -> str:
    """生成 JWT Token"""
    payload = {
        "sub": str(user_id),
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(days=30),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def get_current_user_id(authorization: str = Header(None)) -> int:
    """从请求头中解析当前用户 ID"""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="未登录")
    token = authorization.replace("Bearer ", "")
    try:
        payload = jwt.decode(
            token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM]
        )
        return int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="登录已过期")
    except Exception:
        raise HTTPException(status_code=401, detail="无效的登录凭证")


def user_to_response(row) -> dict:
    """将数据行转为前端 User 对象"""
    return {
        "id": row["id"],
        "username": row["nickname"] or row["email"].split("@")[0],
        "email": row["email"],
        "phone": row["phone"] or None,
        "bio": None,
        "gender": None,
        "birthday": None,
        "location": None,
        "avatar_url": row["avatar"] or None,
        "cover_url": None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


# ============ 路由 ============

@router.post("/register")
async def register(req: RegisterRequest):
    """用户注册"""
    if not req.password or not req.username:
        return {"success": False, "message": "请填写用户名和密码"}

    # email / phone 至少有一项
    if not req.email and not req.phone:
        return {"success": False, "message": "请填写邮箱或手机号（至少填一项）"}

    # 邮箱缺省时用手机号兜底，保证 SQLite NOT NULL 约束
    final_email = req.email.strip() or f"{req.phone}@phone.local"

    conn = get_connection()
    cursor = conn.cursor()

    # 检查邮箱是否已注册
    cursor.execute("SELECT id FROM users WHERE email = ?", (final_email,))
    if cursor.fetchone():
        conn.close()
        return {"success": False, "message": "该邮箱已被注册"}

    pw_hash = hash_password(req.password)
    cursor.execute(
        "INSERT INTO users (email, password_hash, nickname, phone) VALUES (?, ?, ?, ?)",
        (final_email, pw_hash, req.username, req.phone or ""),
    )
    conn.commit()
    user_id = cursor.lastrowid

    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    user = cursor.fetchone()
    conn.close()

    token = create_token(user_id)
    return {
        "success": True,
        "message": "注册成功",
        "token": token,
        "user": user_to_response(user),
    }


@router.post("/login")
async def login(req: LoginRequest):
    """用户登录（支持邮箱或手机号）"""
    if not req.password or (not req.email and not req.phone):
        return {"success": False, "message": "请输入邮箱/手机号和密码"}

    # 兼容手机号登录：拼成与注册时一致的兜底 email
    lookup_email = req.email.strip() or f"{req.phone}@phone.local"

    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (lookup_email,))
    user = cursor.fetchone()
    conn.close()

    if not user or not verify_password(req.password, user["password_hash"]):
        return {"success": False, "message": "邮箱或密码错误"}

    token = create_token(user["id"])
    return {
        "success": True,
        "message": "登录成功",
        "token": token,
        "user": user_to_response(user),
    }


@router.post("/social")
async def social_auth(req: SocialAuthRequest):
    """第三方登录（预留接口）"""
    return {"success": False, "message": "第三方登录暂不可用"}


@router.get("/me")
async def get_me(user_id: int = Depends(get_current_user_id)):
    """获取当前用户信息"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")

    return {"success": True, "data": user_to_response(user)}
