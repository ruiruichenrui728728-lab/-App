"""
数据库初始化和连接管理
"""
import sqlite3
import os
from config import get_settings

settings = get_settings()

def get_db_path() -> str:
    """获取数据库路径，确保目录存在"""
    db_path = settings.DATABASE_PATH
    db_dir = os.path.dirname(db_path)
    if db_dir and not os.path.exists(db_dir):
        os.makedirs(db_dir, exist_ok=True)
    return db_path


def get_connection() -> sqlite3.Connection:
    """获取数据库连接"""
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def create_tables():
    """创建所有数据表"""
    conn = get_connection()
    cursor = conn.cursor()

    # 用户表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            nickname TEXT DEFAULT '',
            avatar TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # 会议记录表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS meetings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT DEFAULT '',
            audio_path TEXT DEFAULT '',
            duration INTEGER DEFAULT 0,
            text TEXT DEFAULT '',
            keywords TEXT DEFAULT '[]',
            mindmap TEXT DEFAULT '',
            translation TEXT DEFAULT '',
            target_language TEXT DEFAULT 'en-US',
            source_language TEXT DEFAULT 'zh-CN',
            status TEXT DEFAULT 'processing',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # 笔记表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            meeting_id INTEGER,
            title TEXT DEFAULT '',
            content TEXT DEFAULT '',
            ai_analysis TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (meeting_id) REFERENCES meetings(id)
        )
    """)

    # 知识卡片表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS cards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            note_id INTEGER,
            title TEXT DEFAULT '',
            content TEXT DEFAULT '',
            difficulty TEXT DEFAULT 'medium',
            keywords TEXT DEFAULT '',
            is_mastered INTEGER DEFAULT 0,
            review_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (note_id) REFERENCES notes(id)
        )
    """)

    # 错题本
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS wrong_questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            question TEXT DEFAULT '',
            answer TEXT DEFAULT '',
            error_reason TEXT DEFAULT '',
            subject TEXT DEFAULT '',
            status TEXT DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # 打卡记录
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS check_ins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            check_date DATE NOT NULL,
            task_type TEXT DEFAULT '',
            status TEXT DEFAULT 'completed',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(user_id, check_date, task_type)
        )
    """)

    # 学习计划
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT DEFAULT '',
            description TEXT DEFAULT '',
            start_date DATE,
            end_date DATE,
            is_active INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # AI Builder 自定义功能表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ai_builder_features (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            prompt TEXT NOT NULL,
            feature_type TEXT DEFAULT 'custom',
            status TEXT DEFAULT 'active',
            usage_count INTEGER DEFAULT 0,
            generated_config TEXT DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # AI 学习模块表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ai_builder_modules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            icon TEXT DEFAULT '📚',
            color TEXT DEFAULT '#6c5ce7',
            tasks TEXT DEFAULT '[]',
            configs TEXT DEFAULT '[]',
            user_request TEXT DEFAULT '',
            is_active INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # 应用配置表（键值对存储）
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS app_config (
            key TEXT PRIMARY KEY,
            value TEXT DEFAULT '',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # ===== 数据库迁移：补全缺失的列 =====
    _migrate_meetings_table(cursor)
    _migrate_cards_table(cursor)

    conn.commit()
    conn.close()


def _migrate_meetings_table(cursor):
    """迁移 meetings 表：检测并补充缺失的列"""
    cursor.execute("PRAGMA table_info(meetings)")
    existing_cols = {row[1] for row in cursor.fetchall()}
    required_cols = {
        'text': "TEXT DEFAULT ''",
        'keywords': "TEXT DEFAULT '[]'",
        'mindmap': "TEXT DEFAULT ''",
        'translation': "TEXT DEFAULT ''",
        'target_language': "TEXT DEFAULT 'en-US'",
        'source_language': "TEXT DEFAULT 'zh-CN'",
        'updated_at': "TIMESTAMP",  # ALTER TABLE 不支持非空默认值
        'audio_path': "TEXT DEFAULT ''",
    }
    for col_name, col_def in required_cols.items():
        if col_name not in existing_cols:
            cursor.execute(f"ALTER TABLE meetings ADD COLUMN {col_name} {col_def}")


def _migrate_cards_table(cursor):
    """迁移 cards 表：检测并补充缺失的列"""
    cursor.execute("PRAGMA table_info(cards)")
    existing_cols = {row[1] for row in cursor.fetchall()}
    required_cols = {
        'category': "TEXT DEFAULT ''",
        'last_review_at': "TIMESTAMP",
        'next_review_at': "TIMESTAMP",
    }
    for col_name, col_def in required_cols.items():
        if col_name not in existing_cols:
            cursor.execute(f"ALTER TABLE cards ADD COLUMN {col_name} {col_def}")
