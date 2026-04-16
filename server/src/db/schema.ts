import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// 用户表
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // 用户名
  username: text('username').notNull().unique(),
  // 邮箱（可为空，但如果有值则唯一）
  email: text('email'),
  // 密码（加密）
  password: text('password').notNull(),
  // 手机号（可为空，但如果有值则唯一）
  phone: text('phone').unique(),
  // 创建时间
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  // 更新时间
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// 录音记录表
export const recordingRecords = sqliteTable('recording_records', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // 用户ID
  userId: integer('user_id').references(() => users.id),
  // 音频文件 URL
  audioUrl: text('audio_url').notNull(),
  // 对象存储文件 key
  fileKey: text('file_key'),
  // 识别文本（可能为空）
  text: text('text'),
  // 关键词（JSON 数组，可能为空）
  keywords: text('keywords').$type<string>(), // SQLite 存储为 JSON 字符串
  // 思维导图（Markdown 格式，可能为空）
  mindmap: text('mindmap'),
  // 翻译结果（可能为空）
  translation: text('translation'),
  // 翻译目标语言
  targetLanguage: text('target_language'),
  // 源语言（ASR 自动识别）
  sourceLanguage: text('source_language'),
  // 录音时长（秒）
  duration: integer('duration'),
  // 创建时间
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  // 更新时间
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});

export type RecordingRecord = typeof recordingRecords.$inferSelect;
export type NewRecordingRecord = typeof recordingRecords.$inferInsert;
