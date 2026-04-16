import { StorageAdapter } from './storageAdapter';
import { CheckInRecord, WeeklySummary, Achievement, ACHIEVEMENTS } from '@/types/checkIn';
import dayjs from 'dayjs';

const CHECKIN_STORAGE_KEY = '@checkin_records';
const ACHIEVEMENTS_STORAGE_KEY = '@achievements';

export class CheckInStorage {
  // 获取所有打卡记录
  static async getRecords(): Promise<CheckInRecord[]> {
    try {
      const data = await StorageAdapter.getItem(CHECKIN_STORAGE_KEY);
      if (data) {
        const records = JSON.parse(data);
        return records.map((record: any) => ({
          ...record,
          checkInTime: new Date(record.checkInTime),
        }));
      }
      return [];
    } catch (error) {
      console.error('Error getting check-in records:', error);
      return [];
    }
  }

  // 保存所有打卡记录
  static async saveRecords(records: CheckInRecord[]): Promise<void> {
    try {
      await StorageAdapter.setItem(CHECKIN_STORAGE_KEY, JSON.stringify(records));
    } catch (error) {
      console.error('Error saving check-in records:', error);
    }
  }

  // 今日打卡
  static async checkIn(completedTaskIds: string[]): Promise<CheckInRecord> {
    const records = await this.getRecords();
    const today = dayjs().format('YYYY-MM-DD');
    
    // 检查今天是否已打卡
    const existingIndex = records.findIndex((r) => r.date === today);
    
    const record: CheckInRecord = {
      id: existingIndex !== -1 ? records[existingIndex].id : Date.now().toString(),
      date: today,
      completedTaskCount: completedTaskIds.length,
      totalTaskCount: completedTaskIds.length,
      completedTasks: completedTaskIds,
      checkInTime: new Date(),
    };

    if (existingIndex !== -1) {
      records[existingIndex] = record;
    } else {
      records.push(record);
    }

    await this.saveRecords(records);
    await this.checkAndUnlockAchievements(completedTaskIds.length);
    
    return record;
  }

  // 获取今日打卡记录
  static async getTodayRecord(): Promise<CheckInRecord | null> {
    const records = await this.getRecords();
    const today = dayjs().format('YYYY-MM-DD');
    return records.find((r) => r.date === today) || null;
  }

  // 获取连续打卡天数
  static async getConsecutiveDays(): Promise<number> {
    const records = await this.getRecords();
    if (records.length === 0) return 0;

    // 按日期排序（降序）
    const sortedRecords = records
      .map((r) => r.date)
      .sort((a, b) => dayjs(b).valueOf() - dayjs(a).valueOf());

    let consecutiveDays = 0;
    let currentDate = dayjs();

    for (const recordDate of sortedRecords) {
      const recordDay = dayjs(recordDate);
      const diff = currentDate.diff(recordDay, 'day');

      if (diff === 0 || diff === 1) {
        consecutiveDays++;
        currentDate = recordDay;
      } else {
        break;
      }
    }

    return consecutiveDays;
  }

  // 获取本周总结
  static async getWeeklySummary(): Promise<WeeklySummary> {
    const records = await this.getRecords();
    const today = dayjs();
    const weekStart = today.startOf('week');
    const weekEnd = today.endOf('week');

    const weekRecords = records.filter((r) => {
      const recordDate = dayjs(r.date);
      return recordDate.isAfter(weekStart.subtract(1, 'day')) && 
             recordDate.isBefore(weekEnd.add(1, 'day'));
    });

    const checkInDays = weekRecords.length;
    const totalTasksCompleted = weekRecords.reduce((sum, r) => sum + r.completedTaskCount, 0);
    const totalTasks = weekRecords.reduce((sum, r) => sum + r.totalTaskCount, 0);
    const completionRate = totalTasks > 0 ? Math.round((totalTasksCompleted / totalTasks) * 100) : 0;

    return {
      weekStart: weekStart.format('YYYY-MM-DD'),
      weekEnd: weekEnd.format('YYYY-MM-DD'),
      checkInDays,
      totalTasksCompleted,
      totalTasks,
      completionRate,
    };
  }

  // 获取打卡日历数据
  static async getCheckInCalendar(): Promise<Map<string, CheckInRecord>> {
    const records = await this.getRecords();
    const calendar = new Map<string, CheckInRecord>();
    
    records.forEach((record) => {
      calendar.set(record.date, record);
    });
    
    return calendar;
  }

  // 检查并解锁成就
  static async checkAndUnlockAchievements(completedCount: number): Promise<Achievement[]> {
    const achievements = await this.getAchievements();
    const records = await this.getRecords();
    const consecutiveDays = await this.getConsecutiveDays();
    const totalCompletedTasks = records.reduce((sum, r) => sum + r.completedTaskCount, 0);

    const updatedAchievements = achievements.map((achievement) => {
      if (achievement.unlocked) return achievement;

      let shouldUnlock = false;

      switch (achievement.id) {
        case '1': // 初次打卡
          shouldUnlock = records.length > 0;
          break;
        case '2': // 连续3天
          shouldUnlock = consecutiveDays >= 3;
          break;
        case '3': // 连续7天
          shouldUnlock = consecutiveDays >= 7;
          break;
        case '4': // 连续30天
          shouldUnlock = consecutiveDays >= 30;
          break;
        case '5': // 学习达人
          shouldUnlock = totalCompletedTasks >= 50;
          break;
        case '6': // 任务粉碎机
          shouldUnlock = totalCompletedTasks >= 100;
          break;
      }

      if (shouldUnlock) {
        return { ...achievement, unlocked: true, unlockedAt: new Date() };
      }

      return achievement;
    });

    await StorageAdapter.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(updatedAchievements));
    
    return updatedAchievements.filter((a, i) => a.unlocked && !achievements[i].unlocked);
  }

  // 获取成就列表
  static async getAchievements(): Promise<Achievement[]> {
    try {
      const data = await StorageAdapter.getItem(ACHIEVEMENTS_STORAGE_KEY);
      if (data) {
        const achievements = JSON.parse(data);
        return achievements.map((a: any) => ({
          ...a,
          unlockedAt: a.unlockedAt ? new Date(a.unlockedAt) : undefined,
        }));
      }
      return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: false }));
    } catch (error) {
      console.error('Error getting achievements:', error);
      return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: false }));
    }
  }
}
