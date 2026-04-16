// 学习任务类型定义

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

// 艾宾浩斯遗忘曲线标准复习节点
export const EBBINGHAUS_REVIEW_POINTS = [
  { minutes: 20, label: '20分钟后' },
  { minutes: 60, label: '1小时后' },
  { minutes: 480, label: '8小时后' },
  { minutes: 1440, label: '1天后' },
  { minutes: 2880, label: '2天后' },
  { minutes: 8640, label: '6天后' },
  { minutes: 44640, label: '31天后' },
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
