/**
 * 目标 + 习惯追踪 本地存储工具
 * 支持：目标CRUD、习惯CRUD、打卡、每日备注、连续天数计算、AI评判结果缓存
 */

import { StorageAdapter } from './storageAdapter';
import { HabitGoal, HabitRecord, HabitEvaluation, HabitCheckInNote } from '@/types/studyTask';
import dayjs from 'dayjs';

const GOALS_KEY = '@habit_goals';
const RECORDS_KEY = '@habit_records';
const EVAL_KEY = '@habit_evaluations';

// ==================== 目标管理 ====================

export const GoalStorage = {
  async getAll(): Promise<HabitGoal[]> {
    const data = await StorageAdapter.getItem(GOALS_KEY);
    return data ? JSON.parse(data) : [];
  },

  async saveAll(goals: HabitGoal[]): Promise<void> {
    await StorageAdapter.setItem(GOALS_KEY, JSON.stringify(goals));
  },

  async addGoal(goal: Omit<HabitGoal, 'id' | 'createdAt' | 'status'>): Promise<HabitGoal> {
    const goals = await this.getAll();
    const newGoal: HabitGoal = {
      ...goal,
      id: 'goal_' + Date.now(),
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    goals.push(newGoal);
    await this.saveAll(goals);
    return newGoal;
  },

  async updateGoal(id: string, updates: Partial<HabitGoal>): Promise<void> {
    const goals = await this.getAll();
    const idx = goals.findIndex((g) => g.id === id);
    if (idx !== -1) {
      goals[idx] = { ...goals[idx], ...updates };
      await this.saveAll(goals);
    }
  },

  async deleteGoal(id: string): Promise<void> {
    const goals = await this.getAll();
    await this.saveAll(goals.filter((g) => g.id !== id));
    // 同时删除关联的习惯记录
    const records = await RecordStorage.getByGoal(id);
    const allRecords = await RecordStorage.getAll();
    await RecordStorage.saveAll(allRecords.filter((r) => r.goalId !== id));
  },

  async getActive(): Promise<HabitGoal[]> {
    const goals = await this.getAll();
    return goals.filter((g) => g.status === 'active');
  },
};

// ==================== 习惯记录管理 ====================

export const RecordStorage = {
  async getAll(): Promise<HabitRecord[]> {
    const data = await StorageAdapter.getItem(RECORDS_KEY);
    return data ? JSON.parse(data) : [];
  },

  async saveAll(records: HabitRecord[]): Promise<void> {
    await StorageAdapter.setItem(RECORDS_KEY, JSON.stringify(records));
  },

  async addRecord(record: Omit<HabitRecord, 'id' | 'createdAt' | 'completedDates' | 'checkInNotes'> & { cycleType?: HabitRecord['cycleType'] }): Promise<HabitRecord> {
    const records = await this.getAll();
    const newRecord: HabitRecord = {
      ...record,
      id: 'record_' + Date.now(),
      createdAt: new Date().toISOString(),
      completedDates: [],
      checkInNotes: [],
      cycleType: record.cycleType || '21',
    };
    records.push(newRecord);
    await this.saveAll(records);
    return newRecord;
  },

  async toggleCheckIn(id: string): Promise<boolean> {
    const records = await this.getAll();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) return false;

    const today = dayjs().format('YYYY-MM-DD');
    const record = records[idx];

    if (record.completedDates.includes(today)) {
      record.completedDates = record.completedDates.filter((d) => d !== today);
    } else {
      record.completedDates.push(today);
    }
    records[idx] = record;
    await this.saveAll(records);
    return true;
  },

  async isCheckedToday(id: string): Promise<boolean> {
    const records = await this.getAll();
    const record = records.find((r) => r.id === id);
    if (!record) return false;
    return record.completedDates.includes(dayjs().format('YYYY-MM-DD'));
  },

  async getConsecutiveDays(id: string): Promise<number> {
    const records = await this.getAll();
    const record = records.find((r) => r.id === id);
    if (!record || record.completedDates.length === 0) return 0;

    const sorted = [...record.completedDates].sort((a, b) => dayjs(b).diff(dayjs(a)));
    let consecutive = 0;
    let cursor = dayjs().format('YYYY-MM-DD');

    // 检查今天或昨天是否打卡
    const today = dayjs().format('YYYY-MM-DD');
    const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
    if (!sorted.includes(today) && !sorted.includes(yesterday)) return 0;

    for (const date of sorted) {
      const diff = dayjs(cursor).diff(dayjs(date), 'day');
      if (diff <= 1) {
        consecutive++;
        cursor = date;
      } else {
        break;
      }
    }
    return consecutive;
  },

  async getByGoal(goalId: string): Promise<HabitRecord[]> {
    const records = await this.getAll();
    return records.filter((r) => r.goalId === goalId);
  },

  async updateRecord(id: string, updates: Partial<HabitRecord>): Promise<void> {
    const records = await this.getAll();
    const idx = records.findIndex((r) => r.id === id);
    if (idx !== -1) {
      records[idx] = { ...records[idx], ...updates };
      await this.saveAll(records);
    }
  },

  async deleteRecord(id: string): Promise<void> {
    const records = await this.getAll();
    await this.saveAll(records.filter((r) => r.id !== id));
  },

  // ==================== 每日备注 ====================
  async saveCheckInNote(recordId: string, date: string, note: string, mood?: HabitCheckInNote['mood']): Promise<void> {
    const records = await this.getAll();
    const idx = records.findIndex((r) => r.id === recordId);
    if (idx === -1) return;
    const record = records[idx];
    const existingIdx = record.checkInNotes.findIndex((n) => n.date === date);
    const checkInNote: HabitCheckInNote = {
      date,
      note,
      mood: mood || 'ok',
      updatedAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) {
      record.checkInNotes[existingIdx] = checkInNote;
    } else {
      record.checkInNotes.push(checkInNote);
    }
    records[idx] = record;
    await this.saveAll(records);
  },

  async getCheckInNote(recordId: string, date: string): Promise<HabitCheckInNote | null> {
    const records = await this.getAll();
    const record = records.find((r) => r.id === recordId);
    if (!record) return null;
    return record.checkInNotes.find((n) => n.date === date) || null;
  },

  async getAllCheckInNotes(recordId: string): Promise<HabitCheckInNote[]> {
    const records = await this.getAll();
    const record = records.find((r) => r.id === recordId);
    if (!record) return [];
    return record.checkInNotes.sort((a, b) => dayjs(b.date).diff(dayjs(a.date)));
  },

  async deleteCheckInNote(recordId: string, date: string): Promise<void> {
    const records = await this.getAll();
    const idx = records.findIndex((r) => r.id === recordId);
    if (idx === -1) return;
    records[idx].checkInNotes = records[idx].checkInNotes.filter((n) => n.date !== date);
    await this.saveAll(records);
  },
};

// ==================== AI 评判结果缓存 ====================

export const EvaluationStorage = {
  async get(goalId: string): Promise<HabitEvaluation | null> {
    const data = await StorageAdapter.getItem(EVAL_KEY);
    if (!data) return null;
    const all = JSON.parse(data) as Record<string, HabitEvaluation>;
    return all[goalId] || null;
  },

  async save(goalId: string, evaluation: HabitEvaluation): Promise<void> {
    const data = await StorageAdapter.getItem(EVAL_KEY);
    const all: Record<string, HabitEvaluation> = data ? JSON.parse(data) : {};
    all[goalId] = evaluation;
    await StorageAdapter.setItem(EVAL_KEY, JSON.stringify(all));
  },

  async delete(goalId: string): Promise<void> {
    const data = await StorageAdapter.getItem(EVAL_KEY);
    if (!data) return;
    const all = JSON.parse(data);
    delete all[goalId];
    await StorageAdapter.setItem(EVAL_KEY, JSON.stringify(all));
  },
};
