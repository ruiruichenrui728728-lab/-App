-- 录音记录表
CREATE TABLE IF NOT EXISTS recording_records (
  id SERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  keywords JSONB NOT NULL,
  mindmap TEXT NOT NULL,
  translation TEXT NOT NULL,
  target_language TEXT NOT NULL,
  source_language TEXT,
  duration INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_recording_records_created_at ON recording_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recording_records_target_language ON recording_records(target_language);
