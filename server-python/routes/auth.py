from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import bcrypt
from jose import JWTError, jwt
from datetime import datetime, timedelta
from typing import Optional
import json

from database import get_db
from models import User, RecordingRecord
from schemas import (
    UserCreate, UserLogin, UserProfileUpdate, UserResponse, TokenResponse,
    MessageResponse, ErrorResponse
)
from config import get_settings

router = APIRouter(prefix="/api/v1/auth", tags=["认证"])
security = HTTPBearer()
settings = get_settings()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """验证密码"""
    return bcrypt.checkpw(
        plain_password.encode('utf-8'), 
        hashed_password.encode('utf-8')
    )


def get_password_hash(password: str) -> str:
    """加密密码"""
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """创建JWT token"""
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(days=settings.JWT_EXPIRATION_DAYS))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """获取当前用户"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="无效的认证令牌",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        user_id: int = payload.get("userId")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise credentials_exception
    return user


def get_user_recording_count(db: Session, user_id: int) -> int:
    """获取用户录音记录数量"""
    return db.query(RecordingRecord).filter(RecordingRecord.user_id == user_id).count()


@router.post("/register", response_model=TokenResponse)
async def register(user_data: UserCreate, db: Session = Depends(get_db)):
    """用户注册"""
    # 检查邮箱是否已存在
    existing_email = db.query(User).filter(User.email == user_data.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="该邮箱已被注册"
        )
    
    # 检查用户名是否已存在
    existing_username = db.query(User).filter(User.username == user_data.username).first()
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="该用户名已被使用"
        )
    
    # 创建用户
    hashed_password = get_password_hash(user_data.password)
    new_user = User(
        username=user_data.username,
        email=user_data.email,
        password=hashed_password,
        phone=user_data.phone
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # 生成token
    access_token = create_access_token(
        data={"userId": new_user.id, "email": new_user.email}
    )
    
    return TokenResponse(
        success=True,
        message="注册成功",
        token=access_token,
        user=UserResponse(
            id=new_user.id,
            username=new_user.username,
            email=new_user.email,
            phone=new_user.phone,
            bio=new_user.bio,
            gender=new_user.gender,
            birthday=new_user.birthday,
            location=new_user.location,
            avatar_url=new_user.avatar_url,
            cover_url=new_user.cover_url,
            created_at=new_user.created_at,
            updated_at=new_user.updated_at,
            recording_count=0
        )
    )


@router.post("/login", response_model=TokenResponse)
async def login(user_data: UserLogin, db: Session = Depends(get_db)):
    """用户登录"""
    # 查找用户
    user = db.query(User).filter(User.email == user_data.email).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="邮箱或密码错误"
        )
    
    # 验证密码
    if not verify_password(user_data.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="邮箱或密码错误"
        )
    
    # 生成token
    access_token = create_access_token(
        data={"userId": user.id, "email": user.email}
    )
    
    recording_count = get_user_recording_count(db, user.id)
    
    return TokenResponse(
        success=True,
        message="登录成功",
        token=access_token,
        user=UserResponse(
            id=user.id,
            username=user.username,
            email=user.email,
            phone=user.phone,
            bio=user.bio,
            gender=user.gender,
            birthday=user.birthday,
            location=user.location,
            avatar_url=user.avatar_url,
            cover_url=user.cover_url,
            created_at=user.created_at,
            updated_at=user.updated_at,
            recording_count=recording_count
        )
    )


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取当前用户信息"""
    recording_count = get_user_recording_count(db, current_user.id)
    return UserResponse(
        id=current_user.id,
        username=current_user.username,
        email=current_user.email,
        phone=current_user.phone,
        bio=current_user.bio,
        gender=current_user.gender,
        birthday=current_user.birthday,
        location=current_user.location,
        avatar_url=current_user.avatar_url,
        cover_url=current_user.cover_url,
        created_at=current_user.created_at,
        updated_at=current_user.updated_at,
        recording_count=recording_count
    )


@router.put("/profile", response_model=MessageResponse)
async def update_profile(
    profile_data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """更新用户资料"""
    update_fields = profile_data.model_dump(exclude_unset=True)

    if not update_fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="没有需要更新的字段"
        )

    # 如果更新用户名，检查是否已被占用
    if 'username' in update_fields and update_fields['username'] != current_user.username:
        existing = db.query(User).filter(User.username == update_fields['username']).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="该用户名已被使用"
            )

    # 如果更新生日，转换为 date 对象
    if 'birthday' in update_fields and update_fields['birthday']:
        from datetime import date
        try:
            update_fields['birthday'] = date.fromisoformat(update_fields['birthday'])
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="生日格式无效，应为 YYYY-MM-DD"
            )

    for field, value in update_fields.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)

    return MessageResponse(
        success=True,
        message="资料更新成功",
        data={
            "id": current_user.id,
            "username": current_user.username,
            "email": current_user.email,
            "phone": current_user.phone,
            "bio": current_user.bio,
            "gender": current_user.gender,
            "birthday": current_user.birthday.isoformat() if current_user.birthday else None,
            "location": current_user.location,
            "avatar_url": current_user.avatar_url,
            "cover_url": current_user.cover_url,
        }
    )
