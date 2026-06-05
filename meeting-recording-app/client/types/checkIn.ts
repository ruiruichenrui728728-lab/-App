// 打卡记录类型定义

export interface CheckInRecord {
  id: string;
  date: string; // 格式: YYYY-MM-DD
  completedTaskCount: number;
  totalTaskCount: number;
  completedTasks: string[]; // 完成的 task id 列表
  checkInTime: Date;
}

export interface WeeklySummary {
  weekStart: string; // 周一日期
  weekEnd: string; // 周日日期
  checkInDays: number;
  totalTasksCompleted: number;
  totalTasks: number;
  completionRate: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: Date;
}

export const ACHIEVEMENTS: Omit<Achievement, 'unlocked' | 'unlockedAt'>[] = [
  { id: '1', title: '初次打卡', description: '完成第一次打卡', icon: '🎯' },
  { id: '2', title: '连续3天', description: '连续打卡3天', icon: '🔥' },
  { id: '3', title: '连续7天', description: '连续打卡7天', icon: '⭐' },
  { id: '4', title: '连续30天', description: '连续打卡30天', icon: '🏆' },
  { id: '5', title: '学习达人', description: '完成50个学习任务', icon: '📚' },
  { id: '6', title: '任务粉碎机', description: '完成100个学习任务', icon: '💪' },
];
