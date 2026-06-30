"""
数据备份管理路由
支持本地备份导出、导入恢复、自动备份设置
"""
from fastapi import APIRouter, UploadFile, File
from pydantic import BaseModel
from typing import Optional, List
from database import get_connection
import json
import os
from datetime import datetime

router = APIRouter(prefix="/api/v1/backup", tags=["backup"])


class BackupConfigRequest(BaseModel):
    auto_backup: bool = False
    backup_interval: str = "weekly"  # daily / weekly
    backup_path: str = "./backups"


def init_table():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS backup_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            file_name TEXT NOT NULL,
            file_size INTEGER DEFAULT 0,
            backup_type TEXT DEFAULT 'manual',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS backup_config (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            auto_backup INTEGER DEFAULT 0,
            backup_interval TEXT DEFAULT 'weekly',
            backup_path TEXT DEFAULT './backups',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


@router.get("/config")
async def get_backup_config():
    """获取备份配置"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM backup_config ORDER BY id DESC LIMIT 1")
    row = cursor.fetchone()
    conn.close()
    if not row:
        return {"success": True, "data": {
            "auto_backup": False,
            "backup_interval": "weekly",
            "backup_path": "./backups",
        }}
    return {"success": True, "data": {
        "auto_backup": bool(row["auto_backup"]),
        "backup_interval": row["backup_interval"],
        "backup_path": row["backup_path"],
    }}


@router.post("/config")
async def save_backup_config(req: BackupConfigRequest):
    """保存备份配置"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO backup_config (auto_backup, backup_interval, backup_path)
        VALUES (?, ?, ?)
    """, (1 if req.auto_backup else 0, req.backup_interval, req.backup_path))
    conn.commit()
    conn.close()
    return {"success": True, "message": "备份配置已保存"}


@router.get("/records")
async def get_backup_records():
    """获取备份记录列表"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM backup_records ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return {"success": True, "data": [{
        "id": row["id"],
        "file_name": row["file_name"],
        "file_size": row["file_size"],
        "backup_type": row["backup_type"],
        "created_at": row["created_at"],
    } for row in rows]}


@router.delete("/records/{record_id}")
async def delete_backup_record(record_id: int):
    """删除备份记录"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM backup_records WHERE id = ?", (record_id,))
    conn.commit()
    conn.close()
    return {"success": True, "message": "备份记录已删除"}


@router.post("/export")
async def export_backup():
    """导出备份（返回当前数据库的 JSON 摘要）"""
    conn = get_connection()
    cursor = conn.cursor()
    
    # 导出录音记录
    cursor.execute("SELECT * FROM recording_records ORDER BY created_at DESC")
    records = [dict(row) for row in cursor.fetchall()]
    
    # 导出 AI 设置
    cursor.execute("SELECT * FROM ai_settings ORDER BY id DESC LIMIT 1")
    ai_settings = cursor.fetchone()
    
    conn.close()
    
    backup_data = {
        "version": "1.0",
        "export_time": datetime.now().isoformat(),
        "records": records,
        "ai_settings": dict(ai_settings) if ai_settings else None,
    }
    
    # 记录备份
    conn2 = get_connection()
    cursor2 = conn2.cursor()
    file_name = f"backup_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    data_str = json.dumps(backup_data, ensure_ascii=False, default=str)
    cursor2.execute(
        "INSERT INTO backup_records (file_name, file_size, backup_type) VALUES (?, ?, ?)",
        (file_name, len(data_str.encode('utf-8')), "manual")
    )
    conn2.commit()
    conn2.close()
    
    return {"success": True, "data": backup_data, "file_name": file_name, "file_size": len(data_str.encode('utf-8'))}


@router.post("/import")
async def import_backup(data: dict):
    """从 JSON 数据恢复备份"""
    if not data or "records" not in data:
        return {"success": False, "message": "无效的备份数据"}
    
    conn = get_connection()
    cursor = conn.cursor()
    
    imported_count = 0
    for record in data.get("records", []):
        try:
            cursor.execute("""
                INSERT OR IGNORE INTO recording_records 
                (id, text, keywords, mindmap, translation, target_language, 
                 source_language, duration, audio_url, file_key, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                record.get("id"),
                record.get("text", ""),
                record.get("keywords", ""),
                record.get("mindmap", ""),
                record.get("translation", ""),
                record.get("target_language", "zh"),
                record.get("source_language", "zh"),
                record.get("duration", 0),
                record.get("audio_url", ""),
                record.get("file_key", ""),
                record.get("created_at", ""),
                record.get("updated_at", ""),
            ))
            imported_count += 1
        except Exception:
            pass
    
    conn.commit()
    conn.close()
    
    return {"success": True, "message": f"成功导入 {imported_count} 条记录", "imported_count": imported_count}
