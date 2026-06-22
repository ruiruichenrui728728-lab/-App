import { StorageAdapter } from './storageAdapter';

// ==================== 类型定义 ====================

/** 一条碎碎念/日记 */
export interface DiaryEntry {
  id: string;
  /** 日期 YYYY-MM-DD */
  date: string;
  /** 文字内容 */
  content: string;
  /** 心情 emoji */
  mood?: string;
  /** 来源：plan（计划完成心得）| manual（手动碎碎念） */
  source?: 'plan' | 'manual';
  /** 关联计划项ID（source=plan时） */
  planItemId?: string;
  /** 关联计划项标题 */
  planItemTitle?: string;
  /** 创建时间 */
  createdAt: string;
  /** 更新时间 */
  updatedAt: string;
}

/** 一张照片记忆 */
export interface PhotoMemory {
  id: string;
  /** 日期 YYYY-MM-DD */
  date: string;
  /** 图片 base64 或 URI */
  imageUri: string;
  /** 图片描述/标题 */
  caption: string;
  /** 创建时间 */
  createdAt: string;
}

const DIARY_KEY = '@growth_diary_entries';
const PHOTOS_KEY = '@growth_photo_memories';

// ==================== 工具 ====================

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

// ==================== 日记操作 ====================

export const DiaryStorage = {
  /** 获取所有日记 */
  async getAll(): Promise<DiaryEntry[]> {
    const data = await StorageAdapter.getItem(DIARY_KEY);
    return data ? JSON.parse(data) : [];
  },

  /** 获取指定日期的所有日记 */
  async getByDate(date: string): Promise<DiaryEntry[]> {
    const all = await this.getAll();
    return all.filter(e => e.date === date).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** 获取指定日期最新的一条日记 */
  async getLatestByDate(date: string): Promise<DiaryEntry | null> {
    const entries = await this.getByDate(date);
    return entries.length > 0 ? entries[0] : null;
  },

  /** 获取指定月份的所有日记 */
  async getByMonth(year: number, month: number): Promise<DiaryEntry[]> {
    const all = await this.getAll();
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return all.filter(e => e.date.startsWith(prefix)).sort((a, b) => b.date.localeCompare(a.date));
  },

  /** 保存日记（每次新增一条，支持每天多条碎碎念） */
  async save(entry: { date: string; content: string; mood?: string; source?: 'plan' | 'manual'; planItemId?: string; planItemTitle?: string }): Promise<DiaryEntry> {
    const all = await this.getAll();
    const now = new Date().toISOString();
    const newEntry: DiaryEntry = {
      id: generateId(),
      date: entry.date,
      content: entry.content,
      mood: entry.mood,
      source: entry.source || 'manual',
      planItemId: entry.planItemId,
      planItemTitle: entry.planItemTitle,
      createdAt: now,
      updatedAt: now,
    };
    all.unshift(newEntry);
    await StorageAdapter.setItem(DIARY_KEY, JSON.stringify(all));
    return newEntry;
  },

  /** 更新指定ID的日记 */
  async updateById(id: string, updates: { content?: string; mood?: string }): Promise<DiaryEntry | null> {
    const all = await this.getAll();
    const index = all.findIndex(e => e.id === id);
    if (index === -1) return null;
    all[index] = {
      ...all[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await StorageAdapter.setItem(DIARY_KEY, JSON.stringify(all));
    return all[index];
  },

  /** 删除指定ID的日记 */
  async deleteById(id: string): Promise<void> {
    const all = await this.getAll();
    const filtered = all.filter(e => e.id !== id);
    await StorageAdapter.setItem(DIARY_KEY, JSON.stringify(filtered));
  },

  /** 删除指定日期的所有日记 */
  async deleteByDate(date: string): Promise<void> {
    const all = await this.getAll();
    const filtered = all.filter(e => e.date !== date);
    await StorageAdapter.setItem(DIARY_KEY, JSON.stringify(filtered));
  },

  /** 获取写了日记的日期列表（去重） */
  async getDiaryDates(): Promise<string[]> {
    const all = await this.getAll();
    return [...new Set(all.map(e => e.date))];
  },
};

// ==================== 照片操作 ====================

export const PhotoMemoryStorage = {
  /** 获取所有照片 */
  async getAll(): Promise<PhotoMemory[]> {
    const data = await StorageAdapter.getItem(PHOTOS_KEY);
    return data ? JSON.parse(data) : [];
  },

  /** 获取指定月份的照片 */
  async getByMonth(year: number, month: number): Promise<PhotoMemory[]> {
    const all = await this.getAll();
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return all.filter(p => p.date.startsWith(prefix)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** 获取最近的照片（用于照片墙预览） */
  async getRecent(limit: number = 9): Promise<PhotoMemory[]> {
    const all = await this.getAll();
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  },

  /** 添加照片 */
  async add(photo: { date: string; imageUri: string; caption: string }): Promise<PhotoMemory> {
    const all = await this.getAll();
    const newPhoto: PhotoMemory = {
      id: generateId(),
      date: photo.date,
      imageUri: photo.imageUri,
      caption: photo.caption,
      createdAt: new Date().toISOString(),
    };
    all.unshift(newPhoto);
    await StorageAdapter.setItem(PHOTOS_KEY, JSON.stringify(all));
    return newPhoto;
  },

  /** 删除照片 */
  async delete(id: string): Promise<void> {
    const all = await this.getAll();
    const filtered = all.filter(p => p.id !== id);
    await StorageAdapter.setItem(PHOTOS_KEY, JSON.stringify(filtered));
  },

  /** 更新照片描述 */
  async updateCaption(id: string, caption: string): Promise<void> {
    const all = await this.getAll();
    const index = all.findIndex(p => p.id === id);
    if (index !== -1) {
      all[index].caption = caption;
      await StorageAdapter.setItem(PHOTOS_KEY, JSON.stringify(all));
    }
  },
};
