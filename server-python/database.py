from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool
from config import get_settings
import os

settings = get_settings()

# 确保数据库目录存在
db_dir = os.path.dirname(settings.DATABASE_PATH)
if db_dir and not os.path.exists(db_dir):
    os.makedirs(db_dir, exist_ok=True)

# 创建数据库引擎
engine = create_engine(
    f"sqlite:///{settings.DATABASE_PATH}",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

# 自动创建表
Base = declarative_base()


def create_tables():
    """创建所有数据库表"""
    import models  # 导入所有模型以注册到 Base.metadata
    Base.metadata.create_all(bind=engine)


# 创建会话工厂
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """获取数据库会话的依赖"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
