from sqlalchemy import create_engine, event, text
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


def migrate_existing_tables():
    """为已有数据库表添加新列（SQLite ALTER TABLE 兼容）"""
    import sqlite3
    db_path = settings.DATABASE_PATH
    if not os.path.exists(db_path):
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # 获取 users 表的现有列
    cursor.execute("PRAGMA table_info(users)")
    existing_columns = {row[1] for row in cursor.fetchall()}

    new_columns = {
        'bio': 'TEXT',
        'gender': 'VARCHAR(10)',
        'birthday': 'DATE',
        'location': 'VARCHAR(100)',
        'avatar_url': 'TEXT',
        'cover_url': 'TEXT',
    }

    for col_name, col_type in new_columns.items():
        if col_name not in existing_columns:
            try:
                cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}")
                print(f"[MIGRATE] Added column '{col_name}' to users table")
            except Exception as e:
                print(f"[MIGRATE] Failed to add column '{col_name}': {e}")

    conn.commit()
    conn.close()


def create_tables():
    """创建所有数据库表"""
    import models  # 导入所有模型以注册到 Base.metadata
    Base.metadata.create_all(bind=engine)
    # 为新字段做迁移
    migrate_existing_tables()


# 创建会话工厂
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """获取数据库会话的依赖"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
