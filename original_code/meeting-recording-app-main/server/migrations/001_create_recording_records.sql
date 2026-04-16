-- 录音记录表
CREATE TABLE IF NOT EXISTS recording_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  audio_url TEXT NOT NULL,
  file_key TEXT,
  text TEXT,
  keywords TEXT,
  mindmap TEXT,
  translation TEXT,
  target_language TEXT,
  source_language TEXT,
  duration INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_recording_records_created_at ON recording_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recording_records_target_language ON recording_records(target_language);
CREATE INDEX IF NOT EXISTS idx_recording_records_user_id ON recording_records(user_id);

-- 外键约束
-- SQLite 中需要 PRAGMA foreign_keys = ON 才会生效
