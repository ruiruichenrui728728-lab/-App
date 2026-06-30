// 学习任务类型定义

// 复习模式类型
export type ReviewMode = 'ebbinghaus' | 'custom';

// 计划周期类型
export type PlanPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

// 计划周期配置
export const PLAN_PERIOD_CONFIG = {
  daily: { label: '日计划', icon: '📅', color: '#00b894' },
  weekly: { label: '周计划', icon: '📆', color: '#0984e3' },
  monthly: { label: '月计划', icon: '🗓️', color: '#6c5ce7' },
  yearly: { label: '年计划', icon: '🎯', color: '#e17055' },
};

// 获取周期的排序顺序
export const PLAN_PERIOD_ORDER: PlanPeriod[] = ['daily', 'weekly', 'monthly', 'yearly'];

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
  isDaily: boolean; // 是否是每日任务（兼容旧数据）
  // 新增：学习内容记录
  studyContent?: string; // 记录的学习内容/笔记
  // 复习模式
  reviewMode: ReviewMode;
  // 自定义复习周期（仅当 reviewMode 为 custom 时使用）
  customReviewCycles?: number[]; // 分钟数数组
  // 计划周期
  planPeriod: PlanPeriod; // 计划所属周期：日/周/月/年
  // 计划到期时间（用于判断任务是否属于当前周期）
  dueDate?: Date;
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

// 计算周期边界日期
export function getPeriodBounds(period: PlanPeriod, date: Date = new Date()): { start: Date; end: Date } {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  
  switch (period) {
    case 'daily':
      return { start: new Date(d), end: new Date(d.getTime() + 24 * 60 * 60 * 1000 - 1) };
    case 'weekly': {
      // 周一为开始
      const dayOfWeek = d.getDay() || 7;
      const monday = new Date(d);
      monday.setDate(d.getDate() - dayOfWeek + 1);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 7);
      return { start: monday, end: new Date(sunday.getTime() - 1) };
    }
    case 'monthly': {
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case 'yearly': {
      const start = new Date(d.getFullYear(), 0, 1);
      const end = new Date(d.getFullYear(), 11, 31, 23, 59, 59, 999);
      return { start, end };
    }
  }
}

// 检查任务是否属于指定周期
export function isTaskInPeriod(task: StudyTask, period: PlanPeriod, referenceDate: Date = new Date()): boolean {
  // 如果任务已完成且有完成日期，检查完成日期
  if (task.status === 'completed' && task.completedAt) {
    const completedDate = new Date(task.completedAt);
    const bounds = getPeriodBounds(period, completedDate);
    return completedDate >= bounds.start && completedDate <= bounds.end;
  }
  
  // 如果有到期日期，检查到期日期
  if (task.dueDate) {
    const dueDate = new Date(task.dueDate);
    const bounds = getPeriodBounds(period, referenceDate);
    return dueDate >= bounds.start && dueDate <= bounds.end;
  }
  
  // 否则根据创建日期判断
  const createdDate = new Date(task.createdAt);
  const bounds = getPeriodBounds(period, referenceDate);
  return createdDate >= bounds.start && createdDate <= bounds.end;
}

// 获取周期的显示标题
export function getPeriodTitle(period: PlanPeriod, date: Date = new Date()): string {
  const config = PLAN_PERIOD_CONFIG[period];
  const d = new Date(date);
  
  switch (period) {
    case 'daily':
      return `${d.getMonth() + 1}月${d.getDate()}日 ${config.label}`;
    case 'weekly': {
      const bounds = getPeriodBounds(period, date);
      const startMonth = bounds.start.getMonth() + 1;
      const startDay = bounds.start.getDate();
      const endDay = bounds.end.getDate();
      return `${startMonth}月${startDay}-${endDay}日 ${config.label}`;
    }
    case 'monthly':
      return `${d.getFullYear()}年${d.getMonth() + 1}月 ${config.label}`;
    case 'yearly':
      return `${d.getFullYear()}年 ${config.label}`;
  }
}

// 获取周期的默认到期日期
export function getDefaultDueDate(period: PlanPeriod, baseDate: Date = new Date()): Date {
  const bounds = getPeriodBounds(period, baseDate);
  return bounds.end;
}

// ============ 微习惯相关类型 ============

// 微习惯颜色选项
export const MICRO_HABIT_COLORS = [
  '#74b9ff', // 蓝色
  '#a29bfe', // 紫色
  '#ffeaa7', // 黄色
  '#81ecec', // 青色
  '#fab1a0', // 桃色
  '#55efc4', // 绿色
  '#fd79a8', // 粉色
  '#fdcb6e', // 橙色
  '#6c5ce7', // 深紫
  '#ff7675', // 红色
  '#00b894', // 深绿
  '#b2bec3', // 灰色
];

// 微习惯分类
export const MICRO_HABIT_CATEGORIES = [
  { id: 'health', name: '健康', icon: '💪' },
  { id: 'study', name: '学习', icon: '📚' },
  { id: 'life', name: '生活', icon: '🏠' },
  { id: 'hobby', name: '爱好', icon: '🎨' },
  { id: 'work', name: '工作', icon: '💼' },
  { id: 'social', name: '社交', icon: '👥' },
];

// 微习惯打卡验证记录
export interface MicroHabitCheckInProof {
  date: string;           // 打卡日期 YYYY-MM-DD
  images: string[];       // 上传的图片URI列表
  note: string;           // 文字说明/心得
  checkedInAt: string;    // 打卡时间 ISO字符串
}

// 微习惯
export interface MicroHabit {
  id: string;
  name: string;           // 习惯名称
  color: string;          // 颜色
  category: string;       // 分类ID
  createdAt: Date;
  completedDates: string[]; // 已打卡的日期列表 YYYY-MM-DD
  proofs: MicroHabitCheckInProof[]; // 打卡验证记录
}

// 计算当前周期（10天为一个周期）
export function calculateMicroHabitCycle(createdAt: Date): number {
  const start = new Date(createdAt);
  start.setHours(0, 0, 0, 0);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  
  const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.floor(diffDays / 10) + 1;
}

// 计算微习惯在当前10天周期内的进度
export function calculateMicroHabitCycleProgress(habit: MicroHabit): { current: number; total: number; completed: number } {
  const currentCycle = calculateMicroHabitCycle(habit.createdAt);
  const cycleStart = new Date(habit.createdAt);
  cycleStart.setHours(0, 0, 0, 0);
  cycleStart.setDate(cycleStart.getDate() + (currentCycle - 1) * 10);
  
  let completedInCycle = 0;
  for (let i = 0; i < 10; i++) {
    const checkDate = new Date(cycleStart);
    checkDate.setDate(checkDate.getDate() + i);
    const dateStr = checkDate.toISOString().split('T')[0];
    if (habit.completedDates.includes(dateStr)) {
      completedInCycle++;
    }
  }
  
  // 计算今天是周期内第几天
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const daysSinceCycleStart = Math.floor((now.getTime() - cycleStart.getTime()) / (1000 * 60 * 60 * 24));
  const currentDay = Math.min(daysSinceCycleStart + 1, 10);
  
  return {
    current: currentCycle,
    total: 36, // 一年36个十天
    completed: completedInCycle,
  };
}

// ============ 目标 + 习惯追踪 相关类型 ============

/** 用户目标 */
export interface HabitGoal {
  id: string;
  title: string;           // 目标名称，如"一个月内雅思听力7分"
  description: string;     // 目标详细描述
  createdAt: string;       // 创建日期 ISO
  targetDate?: string;     // 目标截止日期 ISO
  status: 'active' | 'completed' | 'abandoned';
  category: 'study' | 'health' | 'life' | 'work' | 'hobby' | 'social';
  color: string;
}

/** 单日打卡备注 */
export interface HabitCheckInNote {
  date: string;            // 日期 YYYY-MM-DD
  note: string;            // 当天做了什么、感受如何
  mood?: 'great' | 'good' | 'ok' | 'bad'; // 心情
  updatedAt: string;       // 最后更新时间
}

/** 单条习惯记录 */
export interface HabitRecord {
  id: string;
  goalId: string;          // 关联目标
  name: string;            // 习惯名称
  icon: string;            // 图标
  color: string;
  category: string;
  targetDays: number;      // 目标总天数（如21天/30天）
  cycleType: '7' | '14' | '21' | '30' | '60' | '100' | 'custom'; // 周期类型
  completedDates: string[]; // 已打卡日期 YYYY-MM-DD
  checkInNotes: HabitCheckInNote[]; // 每日打卡备注
  createdAt: string;
}

/** 周期选项 */
export const CYCLE_OPTIONS = [
  { value: '7', label: '7天', desc: '一周挑战' },
  { value: '14', label: '14天', desc: '两周养成' },
  { value: '21', label: '21天', desc: '经典21天' },
  { value: '30', label: '30天', desc: '月度习惯' },
  { value: '60', label: '60天', desc: '深度养成' },
  { value: '100', label: '100天', desc: '百日行动' },
] as const;

/** AI 评判结果 */
export interface HabitEvaluation {
  summary: string;         // 总体评价
  score: number;           // 0-100 分数
  strengths: string[];     // 做得好的地方
  weaknesses: string[];    // 待改进的地方
  suggestions: string[];   // 改进建议
  goalProgress: number;    // 目标达成度 0-100
  habitAnalysis: Array<{
    habitName: string;
    consistency: number;   // 连续性 0-100
    trend: 'up' | 'down' | 'stable';
    comment: string;
  }>;
  nextSteps: string[];     // 下一步行动建议
}

// ============ 自定义计划 相关类型 ============

export type CustomPlanCategory = 'study' | 'work' | 'health' | 'life' | 'hobby' | 'social';
export type CustomPlanPriority = 'high' | 'medium' | 'low';
export type CustomPlanType = 'daily' | 'weekly' | 'onetime' | 'longterm';
export type CustomPlanStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export const CUSTOM_PLAN_CATEGORIES = [
  { id: 'study', name: '学习', icon: 'book-open', color: '#5B8DEF' },
  { id: 'work', name: '工作', icon: 'briefcase', color: '#9B59B6' },
  { id: 'health', name: '健康', icon: 'heartbeat', color: '#00B894' },
  { id: 'life', name: '生活', icon: 'house', color: '#D4A574' },
  { id: 'hobby', name: '爱好', icon: 'palette', color: '#E8789A' },
  { id: 'social', name: '社交', icon: 'users', color: '#F39C12' },
] as const;

export const CUSTOM_PLAN_COLORS = [
  '#F0F5FF', '#FFF0F5', '#F0FFF4', '#FFF9E6', '#F9EEFF', '#FFF5EB',
  '#E0F7FA', '#FCE4EC', '#E8F5E9', '#FFF3E0', '#EDE7F6', '#E1F5FE',
];

export const CUSTOM_PLAN_PRIORITIES = [
  { id: 'high', name: '高', color: '#FF6B6B' },
  { id: 'medium', name: '中', color: '#F39C12' },
  { id: 'low', name: '低', color: '#74B9FF' },
] as const;

export interface CustomPlanTask {
  id: string;
  title: string;
  description?: string;
  duration?: number;        // 预估时长（分钟）
  priority: CustomPlanPriority;
  order: number;
  completed: boolean;
  completedAt?: string;
}

export interface CustomPlan {
  id: string;
  title: string;             // 计划名称
  description: string;       // 计划目标/说明
  category: CustomPlanCategory;
  type: CustomPlanType;      // 计划类型：每日/每周/一次性/长期
  priority: CustomPlanPriority;
  color: string;             // 主题色背景
  startDate: string;         // 开始日期 YYYY-MM-DD
  endDate?: string;          // 结束日期 YYYY-MM-DD
  reminderTime?: string;     // 提醒时间 HH:MM
  repeatDays?: number[];     // 重复日期 [1,3,5] 表示周一/三/五
  tasks: CustomPlanTask[];
  status: CustomPlanStatus;
  createdAt: string;
  updatedAt: string;
  checkInDates: string[];    // 已打卡日期 YYYY-MM-DD
}

export interface CustomPlanProgress {
  totalTasks: number;
  completedTasks: number;
  totalDays: number;
  checkedDays: number;
  completionRate: number;
  consistencyRate: number;
  streak: number;
}

// ============ AI 自建构学习模块相关类型 ============

// 学习模块颜色选项
export const LEARNING_MODULE_COLORS = [
  '#74b9ff', // 蓝色
  '#a29bfe', // 紫色
  '#ffeaa7', // 黄色
  '#81ecec', // 青色
  '#fab1a0', // 桃色
  '#55efc4', // 绿色
  '#fd79a8', // 粉色
  '#fdcb6e', // 橙色
  '#6c5ce7', // 深紫
  '#ff7675', // 红色
  '#00b894', // 深绿
  '#b2bec3', // 灰色
];

// 学习模块图标选项
export const LEARNING_MODULE_ICONS = [
  '📚', '📖', '📝', '📕', '📗', '📘', '📙',
  '🎯', '🧠', '💡', '🔬', '🔢', '🌍', '🎨',
  '🎵', '⚽', '🏃', '💪', '🍎', '🌱',
  '💻', '📱', '🎮', '🎬', '📷',
];

// 学习模块配置项
export interface ModuleConfig {
  key: string;           // 配置项唯一标识
  label: string;         // 配置项名称
  value: string;         // 配置值
  type: 'text' | 'number' | 'select' | 'toggle';  // 配置类型
  options?: string[];    // 选择型配置的选项
  description?: string;  // 配置说明
}

// 学习模块任务
export interface ModuleTask {
  id: string;
  title: string;
  description?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;  // 分钟
  isCompleted: boolean;
  order: number;          // 排序顺序
}

// 学习模块
export interface LearningModule {
  id: string;
  name: string;                    // 模块名称
  description: string;             // 模块描述
  icon: string;                    // 模块图标
  color: string;                  // 模块颜色
  createdAt: Date;
  updatedAt: Date;
  userRequest: string;             // 用户的原始需求
  tasks: ModuleTask[];             // 模块内的任务列表
  configs: ModuleConfig[];        // 可配置的选项
  isActive: boolean;               // 是否启用
  order?: number;                  // 排序顺序
}

// 生成学习模块的请求
export interface GenerateModuleRequest {
  userRequest: string;
  userLevel?: string;              // 用户水平：小学/初中/高中/大学/研究生/职场
  learningGoal?: string;           // 学习目标
  timeAvailable?: number;          // 每天可用时间（分钟）
}

// AI 生成的学习模块响应
export interface GeneratedModuleResponse {
  success: boolean;
  module?: {
    name: string;
    description: string;
    icon: string;
    color: string;
    tasks: Array<{
      title: string;
      description?: string;
      difficulty: 'easy' | 'medium' | 'hard';
      estimatedTime: number;
    }>;
    configs: Array<{
      key: string;
      label: string;
      value: string;
      type: 'text' | 'number' | 'select' | 'toggle';
      options?: string[];
      description?: string;
    }>;
  };
  error?: string;
}
