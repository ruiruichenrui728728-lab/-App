import { pgTable, serial, text, timestamp, jsonb, integer } from 'drizzle-orm/pg-core';

// 录音记录表
export const recordingRecords = pgTable('recording_records', {
  id: serial('id').primaryKey(),
  // 识别文本
  text: text('text').notNull(),
  // 关键词（JSON 数组）
  keywords: jsonb('keywords').notNull().$type<string[]>(),
  // 思维导图（Markdown 格式）
  mindmap: text('mindmap').notNull(),
  // 翻译结果
  translation: text('translation').notNull(),
  // 翻译目标语言
  targetLanguage: text('target_language').notNull(),
  // 源语言（ASR 自动识别）
  sourceLanguage: text('source_language'),
  // 录音时长（秒）
  duration: integer('duration'),
  // 创建时间
  createdAt: timestamp('created_at').notNull().defaultNow(),
  // 更新时间
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type RecordingRecord = typeof recordingRecords.$inferSelect;
export type NewRecordingRecord = typeof recordingRecords.$inferInsert;
