import { StorageAdapter } from './storageAdapter';
import {
  ReviewReminder,
  ReviewTimePoint,
  calculateReviewTimes,
  calculateCustomReviewTimes,
  ReviewMode,
} from '@/types/studyTask';

const REVIEW_REMINDERS_KEY = '@review_reminders';

export class ReviewReminderStorage {
  // 获取所有复习提醒
  static async getReminders(): Promise<ReviewReminder[]> {
    try {
      const data = await StorageAdapter.getItem(REVIEW_REMINDERS_KEY);
      if (data) {
        const reminders = JSON.parse(data);
        return reminders.map((r: any) => ({
          ...r,
          createdAt: new Date(r.createdAt),
          lastReviewAt: r.lastReviewAt ? new Date(r.lastReviewAt) : undefined,
          nextReviewAt: new Date(r.nextReviewAt),
          reviewTimes: r.reviewTimes.map((rt: any) => ({
            ...rt,
            reviewAt: new Date(rt.reviewAt),
          })),
        }));
      }
      return [];
    } catch (error) {
      console.error('获取复习提醒失败:', error);
      return [];
    }
  }

  // 保存所有复习提醒
  static async saveReminders(reminders: ReviewReminder[]): Promise<void> {
    try {
      await StorageAdapter.setItem(REVIEW_REMINDERS_KEY, JSON.stringify(reminders));
    } catch (error) {
      console.error('保存复习提醒失败:', error);
    }
  }

  // 创建复习提醒（当任务完成时调用）
  static async createReminder(
    taskId: string,
    taskTitle: string,
    subject: string,
    completedAt: Date,
    reviewMode: ReviewMode = 'ebbinghaus',
    customCycles?: number[]
  ): Promise<ReviewReminder> {
    const reminders = await this.getReminders();

    // 检查是否已存在
    const existing = reminders.find((r) => r.taskId === taskId);
    if (existing) {
      return existing;
    }

    // 根据复习模式计算复习时间点
    let reviewTimes: ReviewTimePoint[];
    if (reviewMode === 'custom' && customCycles && customCycles.length > 0) {
      reviewTimes = calculateCustomReviewTimes(completedAt, customCycles);
    } else {
      // 默认使用艾宾浩斯记忆曲线
      reviewTimes = calculateReviewTimes(completedAt);
    }

    const nextReviewAt = reviewTimes[0]?.reviewAt || completedAt;

    const newReminder: ReviewReminder = {
      id: `review_${taskId}_${Date.now()}`,
      taskId,
      taskTitle,
      subject,
      reviewTimes,
      currentReviewIndex: 0,
      totalReviews: 0,
      successfulReviews: 0,
      createdAt: completedAt,
      nextReviewAt,
      isCompleted: false,
    };

    reminders.push(newReminder);
    await this.saveReminders(reminders);
    return newReminder;
  }

  // 获取待复习的提醒（下次复习时间已到或即将到来的）
  static async getPendingReminders(): Promise<ReviewReminder[]> {
    const reminders = await this.getReminders();
    const now = new Date();
    const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24小时内

    return reminders
      .filter((r) => !r.isCompleted && r.nextReviewAt <= soon)
      .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
  }

  // 获取今日需要复习的提醒
  static async getTodayReminders(): Promise<ReviewReminder[]> {
    const reminders = await this.getReminders();
    const now = new Date();
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    return reminders
      .filter((r) => !r.isCompleted && r.nextReviewAt <= todayEnd)
      .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
  }

  // 获取即将到期的复习提醒（下次复习时间在指定分钟内）
  static async getUpcomingReminders(withinMinutes: number = 60): Promise<ReviewReminder[]> {
    const reminders = await this.getReminders();
    const now = new Date();
    const threshold = new Date(now.getTime() + withinMinutes * 60 * 1000);

    return reminders
      .filter((r) => !r.isCompleted && r.nextReviewAt <= threshold && r.nextReviewAt >= now)
      .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
  }

  // 完成复习
  static async completeReview(reminderId: string, remembered: boolean): Promise<void> {
    const reminders = await this.getReminders();
    const reminderIndex = reminders.findIndex((r) => r.id === reminderId);

    if (reminderIndex === -1) return;

    const reminder = reminders[reminderIndex];
    const currentPoint = reminder.reviewTimes[reminder.currentReviewIndex];

    if (!currentPoint) return;

    // 标记当前复习点为已完成
    currentPoint.isCompleted = true;
    if (remembered) {
      currentPoint.retentionRate = Math.min(100, currentPoint.retentionRate + 20);
    } else {
      currentPoint.retentionRate = Math.max(0, currentPoint.retentionRate - 30);
    }

    // 更新统计数据
    reminder.totalReviews++;
    if (remembered) {
      reminder.successfulReviews++;
    }
    reminder.lastReviewAt = new Date();

    // 移动到下一个复习节点
    const nextIndex = reminder.currentReviewIndex + 1;
    if (nextIndex < reminder.reviewTimes.length) {
      reminder.currentReviewIndex = nextIndex;
      reminder.nextReviewAt = reminder.reviewTimes[nextIndex].reviewAt;
    } else {
      // 所有复习已完成
      reminder.isCompleted = true;
    }

    reminders[reminderIndex] = reminder;
    await this.saveReminders(reminders);
  }

  // 删除复习提醒
  static async deleteReminder(reminderId: string): Promise<void> {
    const reminders = await this.getReminders();
    const filteredReminders = reminders.filter((r) => r.id !== reminderId);
    await this.saveReminders(filteredReminders);
  }

  // 删除任务关联的所有复习提醒
  static async deleteRemindersByTaskId(taskId: string): Promise<void> {
    const reminders = await this.getReminders();
    const filteredReminders = reminders.filter((r) => r.taskId !== taskId);
    await this.saveReminders(filteredReminders);
  }

  // 获取复习统计
  static async getReviewStats(): Promise<{
    totalReminders: number;
    pendingReminders: number;
    completedReminders: number;
    todayReviews: number;
    successRate: number;
  }> {
    const reminders = await this.getReminders();
    const todayReminders = await this.getTodayReminders();

    const completed = reminders.filter((r) => r.isCompleted);
    const totalReviews = reminders.reduce((sum, r) => sum + r.totalReviews, 0);
    const successfulReviews = reminders.reduce((sum, r) => sum + r.successfulReviews, 0);

    return {
      totalReminders: reminders.length,
      pendingReminders: reminders.filter((r) => !r.isCompleted).length,
      completedReminders: completed.length,
      todayReviews: todayReminders.length,
      successRate: totalReviews > 0 ? Math.round((successfulReviews / totalReviews) * 100) : 0,
    };
  }

  // 获取复习进度详情
  static async getReminderProgress(reminderId: string): Promise<{
    completed: number;
    total: number;
    percentage: number;
  } | null> {
    const reminders = await this.getReminders();
    const reminder = reminders.find((r) => r.id === reminderId);

    if (!reminder) return null;

    const completed = reminder.reviewTimes.filter((rt) => rt.isCompleted).length;
    const total = reminder.reviewTimes.length;

    return {
      completed,
      total,
      percentage: Math.round((completed / total) * 100),
    };
  }
}
