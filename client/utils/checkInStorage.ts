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

  // 自动同步打卡记录（当任务状态变化时调用）
  static async syncCheckInWithTasks(completedTaskIds: string[]): Promise<{ isFirstCheckIn: boolean; consecutiveDays: number }> {
    const records = await this.getRecords();
    const today = dayjs().format('YYYY-MM-DD');
    const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
    
    // 检查今天是否已有打卡记录
    const existingToday = records.find((r) => r.date === today);
    
    // 获取今天已有的打卡任务ID
    const existingTodayTaskIds = existingToday ? new Set(existingToday.completedTasks) : new Set<string>();
    
    // 找出新增完成的任务
    const newCompletedTasks = completedTaskIds.filter(id => !existingTodayTaskIds.has(id));
    
    let isFirstCheckIn = !existingToday;
    
    if (newCompletedTasks.length > 0 || !existingToday) {
      // 更新或创建今天的打卡记录
      const record: CheckInRecord = existingToday ? { ...existingToday } : {
        id: Date.now().toString(),
        date: today,
        completedTaskCount: 0,
        totalTaskCount: 0,
        completedTasks: [],
        checkInTime: new Date(),
      };
      
      // 添加新完成的任务
      newCompletedTasks.forEach(taskId => {
        if (!record.completedTasks.includes(taskId)) {
          record.completedTasks.push(taskId);
          record.completedTaskCount += 1;
          record.totalTaskCount += 1;
        }
      });
      
      // 更新记录
      if (existingToday) {
        const index = records.findIndex((r) => r.date === today);
        records[index] = record;
      } else {
        records.push(record);
      }
      
      await this.saveRecords(records);
      await this.checkAndUnlockAchievements(record.completedTaskCount);
    }
    
    const consecutiveDays = await this.getConsecutiveDays();
    return { isFirstCheckIn, consecutiveDays };
  }

  // 获取连续打卡的详细信息
  static async getConsecutiveDaysDetail(): Promise<{
    consecutiveDays: number;
    lastCheckInDate: string | null;
    isStreakActive: boolean;
    encouragement: string;
  }> {
    const records = await this.getRecords();
    const consecutiveDays = await this.getConsecutiveDays();
    const today = dayjs();
    const yesterday = dayjs().subtract(1, 'day');
    
    // 获取最近一次打卡日期
    const sortedDates = records.map(r => r.date).sort((a, b) => dayjs(b).valueOf() - dayjs(a).valueOf());
    const lastCheckInDate = sortedDates[0] || null;
    
    // 检查 streak 是否活跃（今天或昨天有打卡）
    const todayStr = today.format('YYYY-MM-DD');
    const yesterdayStr = yesterday.format('YYYY-MM-DD');
    const isStreakActive = lastCheckInDate === todayStr || lastCheckInDate === yesterdayStr;
    
    // 根据连续天数生成鼓励语
    let encouragement = '';
    if (consecutiveDays === 0) {
      encouragement = '开始你的学习之旅吧！';
    } else if (consecutiveDays === 1) {
      encouragement = '太棒了！坚持就是胜利，明天继续加油！';
    } else if (consecutiveDays < 7) {
      encouragement = `已经连续 ${consecutiveDays} 天了！继续保持！`;
    } else if (consecutiveDays < 30) {
      encouragement = `太厉害了！连续 ${consecutiveDays} 天学习达人！`;
    } else {
      encouragement = `难以置信！连续 ${consecutiveDays} 天！你是真正的学霸！`;
    }
    
    return {
      consecutiveDays,
      lastCheckInDate,
      isStreakActive,
      encouragement,
    };
  }
}
