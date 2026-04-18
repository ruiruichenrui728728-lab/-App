// 学习任务类型定义

// 复习模式类型
export type ReviewMode = 'ebbinghaus' | 'custom';

// 自定义复习周期项
export interface CustomReviewCycle {
  value: number; // 分钟数
  label: string; // 显示标签
}

// 预定义的自定义复习周期选项
export const CUSTOM_REVIEW_OPTIONS: CustomReviewCycle[] = [
  { value: 10, label: '10分钟' },
  { value: 30, label: '30分钟' },
  { value: 60, label: '1小时' },
  { value: 180, label: '3小时' },
  { value: 360, label: '6小时' },
  { value: 720, label: '12小时' },
  { value: 1440, label: '1天' },
  { value: 2880, label: '2天' },
  { value: 4320, label: '3天' },
  { value: 5040, label: '5天' },
  { value: 10080, label: '7天' },
  { value: 20160, label: '14天' },
  { value: 43200, label: '30天' },
];

// 复习模式配置
export const REVIEW_MODE_CONFIG = {
  ebbinghaus: {
    label: '艾宾浩斯记忆曲线',
    description: '科学复习周期：20分钟→1小时→8小时→1天→2天→6天→31天',
    color: '#6C5CE7',
    icon: '🧠',
  },
  custom: {
    label: '自定义周期',
    description: '自由选择复习时间组合',
    color: '#00CEC9',
    icon: '⚙️',
  },
};

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number; // 预计时间（分钟）
  status: 'pending' | 'in_progress' | 'completed';
  createdAt: Date;
  completedAt?: Date;
  isDaily: boolean; // 是否是每日任务
  // 新增：学习内容记录
  studyContent?: string; // 记录的学习内容/笔记
  // 复习模式
  reviewMode: ReviewMode;
  // 自定义复习周期（仅当 reviewMode 为 custom 时使用）
  customReviewCycles?: number[]; // 分钟数数组
}

export interface Subject {
  id: string;
  name: string;
  color: string;
}

// 艾宾浩斯记忆曲线复习节点
export interface ReviewReminder {
  id: string;
  taskId: string; // 关联的学习任务ID
  taskTitle: string; // 任务标题（冗余存储便于显示）
  subject: string; // 科目（冗余存储便于显示）
  // 艾宾浩斯复习时间节点（学习完成后的时间）
  reviewTimes: ReviewTimePoint[];
  // 当前复习进度：下次要复习的节点索引
  currentReviewIndex: number;
  // 总复习次数
  totalReviews: number;
  // 成功复习次数
  successfulReviews: number;
  createdAt: Date; // 首次学习时间
  lastReviewAt?: Date; // 上次复习时间
  nextReviewAt: Date; // 下次复习时间
  isCompleted: boolean; // 是否已完成所有复习
}

export interface ReviewTimePoint {
  // 艾宾浩斯标准复习间隔（分钟）
  intervalMinutes: number;
  label: string; // 显示标签
  reviewAt: Date; // 实际复习时间
  isCompleted: boolean; // 是否已复习
  retentionRate: number; // 记忆留存率 (0-100)
}

// 艾宾浩斯遗忘曲线标准复习节点（当天、1、2、3、8、15、30天）
export const EBBINGHAUS_REVIEW_POINTS = [
  { minutes: 0, label: '当天复习' },
  { minutes: 1440, label: '1天后' },
  { minutes: 2880, label: '2天后' },
  { minutes: 4320, label: '3天后' },
  { minutes: 11520, label: '8天后' },
  { minutes: 21600, label: '15天后' },
  { minutes: 43200, label: '30天后' },
];

// 计算艾宾浩斯复习时间点
export function calculateReviewTimes(taskCompletedAt: Date): ReviewTimePoint[] {
  return EBBINGHAUS_REVIEW_POINTS.map((point) => ({
    intervalMinutes: point.minutes,
    label: point.label,
    reviewAt: new Date(taskCompletedAt.getTime() + point.minutes * 60 * 1000),
    isCompleted: false,
    retentionRate: calculateRetentionRate(point.minutes),
  }));
}

// 计算自定义复习时间点
export function calculateCustomReviewTimes(
  taskCompletedAt: Date,
  cycles: number[]
): ReviewTimePoint[] {
  return cycles.map((minutes) => ({
    intervalMinutes: minutes,
    label: formatMinutesToLabel(minutes),
    reviewAt: new Date(taskCompletedAt.getTime() + minutes * 60 * 1000),
    isCompleted: false,
    retentionRate: calculateRetentionRate(minutes),
  }));
}

// 时间单位类型
export type TimeUnit = 'minutes' | 'hours' | 'days' | 'weeks' | 'months';

// 时间单位配置
export const TIME_UNIT_CONFIG = {
  minutes: { label: '分钟', multiplier: 1 },
  hours: { label: '小时', multiplier: 60 },
  days: { label: '天', multiplier: 1440 },
  weeks: { label: '周', multiplier: 10080 },
  months: { label: '月', multiplier: 43200 },
};

// 将分钟数转换为可读标签
export function formatMinutesToLabel(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}分钟`;
  } else if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    return `${hours}小时`;
  } else if (minutes < 10080) {
    const days = Math.floor(minutes / 1440);
    return `${days}天`;
  } else if (minutes < 43200) {
    const weeks = Math.floor(minutes / 10080);
    return `${weeks}周`;
  } else {
    const months = Math.floor(minutes / 43200);
    return `${months}月`;
  }
}

// 将数字+单位转换为分钟数
export function convertToMinutes(value: number, unit: TimeUnit): number {
  return value * TIME_UNIT_CONFIG[unit].multiplier;
}

// 将分钟数反向转换为数字和单位
export function convertFromMinutes(minutes: number): { value: number; unit: TimeUnit } {
  if (minutes >= 43200 && minutes % 43200 === 0) {
    return { value: minutes / 43200, unit: 'months' };
  } else if (minutes >= 10080 && minutes % 10080 === 0) {
    return { value: minutes / 10080, unit: 'weeks' };
  } else if (minutes >= 1440 && minutes % 1440 === 0) {
    return { value: minutes / 1440, unit: 'days' };
  } else if (minutes >= 60 && minutes % 60 === 0) {
    return { value: minutes / 60, unit: 'hours' };
  } else {
    return { value: minutes, unit: 'minutes' };
  }
}

// 根据间隔时间计算记忆留存率（艾宾浩斯公式简化版）
function calculateRetentionRate(minutes: number): number {
  // 艾宾浩斯遗忘曲线：1天后约33%，7天后约25%
  const hours = minutes / 60;
  const days = hours / 24;
  
  if (days === 0) return 100; // 刚学习完
  if (days < 1) return Math.round(100 * Math.pow(0.5, hours / 0.35)); // 1天内快速遗忘
  return Math.round(100 * Math.pow(0.5, Math.log2(days + 1) / 1.25)); // 之后缓慢遗忘
}

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: '1', name: '数学', color: '#74b9ff' },
  { id: '2', name: '语文', color: '#a29bfe' },
  { id: '3', name: '英语', color: '#ffeaa7' },
  { id: '4', name: '物理', color: '#81ecec' },
  { id: '5', name: '化学', color: '#fab1a0' },
  { id: '6', name: '生物', color: '#55efc4' },
  { id: '7', name: '历史', color: '#fd79a8' },
  { id: '8', name: '地理', color: '#fdcb6e' },
  { id: '9', name: '政治', color: '#6c5ce7' },
  { id: '10', name: '其他', color: '#b2bec3' },
];

export const DIFFICULTY_CONFIG = {
  easy: { label: '简单', color: '#00b894' },
  medium: { label: '中等', color: '#fdcb6e' },
  hard: { label: '困难', color: '#e17055' },
};
