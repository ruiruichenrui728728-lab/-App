/**
 * 每日计划存储 - 支持AI生成计划、用户编辑、导入今日计划
 */

import { StorageAdapter } from './storageAdapter';

// ==================== 类型定义 ====================

/** 单条计划项 */
export interface PlanItem {
  id: string;
  title: string;
  subject: string;
  description?: string;
  estimatedMinutes: number;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  timeSlot?: string; // 如 "09:00-10:30"
  notes?: string;
  order: number;
  isPublic?: boolean; // 是否公开给同桌看，默认 true
  sourceType?: 'j' | 'p' | 'daily'; // 任务来源：J/P人格计划或日常计划
}

/** 每日计划 */
export interface DailyPlan {
  id: string;
  date: string; // YYYY-MM-DD
  items: PlanItem[];
  createdAt: string;
  updatedAt: string;
  totalEstimatedMinutes: number;
  completedMinutes: number;
  isAiGenerated: boolean;
  aiPrompt?: string; // 原始AI输入
  sourcePlanId?: string; // 来源计划ID（如果是导入的）
}

/** AI 计划生成结果 */
export interface AIGeneratedPlan {
  plan: DailyPlan;
  reasoning: string; // AI 的规划理由
  tips: string[]; // 学习建议
}

/** AI 引导问题 */
export interface AIGuideQuestion {
  id: string;
  question: string;
  type: 'number' | 'choice' | 'text' | 'time';
  options?: string[]; // choice 类型时的选项
  required: boolean;
  key: string; // 存储键
}

/** AI 对话轮次 */
export interface AIConversationTurn {
  role: 'ai' | 'user';
  content: string;
  questionId?: string;
}

/** 用户学习画像（从引导问题收集） */
export interface UserLearningProfile {
  // 做题速度
  avgMathProblemMinutes?: number;
  avgReadingPageMinutes?: number;
  avgCodingTaskMinutes?: number;
  // 学习习惯
  bestStudyTime?: string; // "morning" | "afternoon" | "evening" | "night"
  maxDailyStudyMinutes?: number;
  preferredSessionMinutes?: number;
  // 学习偏好
  subjects?: string[];
  weakAreas?: string[];
  goals?: string;
}

// ==================== 存储Key ====================

const DAILY_PLANS_KEY = '@daily_plans';
const LEARNING_PROFILE_KEY = '@learning_profile';

// ==================== 默认引导问题 ====================

export const DEFAULT_GUIDE_QUESTIONS: AIGuideQuestion[] = [
  {
    id: 'q1',
    question: '你完成一道数学题一般需要多长时间？',
    type: 'choice',
    options: ['5分钟以内', '5-15分钟', '15-30分钟', '30分钟以上'],
    required: true,
    key: 'avgMathProblemMinutes',
  },
  {
    id: 'q2',
    question: '你每天最多能投入多少时间学习？',
    type: 'choice',
    options: ['1-2小时', '2-4小时', '4-6小时', '6小时以上'],
    required: true,
    key: 'maxDailyStudyMinutes',
  },
  {
    id: 'q3',
    question: '你通常在什么时间段学习效率最高？',
    type: 'choice',
    options: ['早晨 (6:00-9:00)', '上午 (9:00-12:00)', '下午 (14:00-18:00)', '晚上 (19:00-23:00)', '深夜 (23:00以后)'],
    required: false,
    key: 'bestStudyTime',
  },
  {
    id: 'q4',
    question: '你习惯单次专注多久后休息？',
    type: 'choice',
    options: ['25分钟（番茄钟）', '45分钟', '60分钟', '90分钟'],
    required: false,
    key: 'preferredSessionMinutes',
  },
  {
    id: 'q5',
    question: '你觉得自己哪些方面比较薄弱？（可多选，用逗号分隔）',
    type: 'text',
    required: false,
    key: 'weakAreas',
  },
];

// ==================== 存储操作 ====================

export const DailyPlanStorage = {
  // ==================== 学习画像 ====================
  async getLearningProfile(): Promise<UserLearningProfile> {
    try {
      const data = await StorageAdapter.getItem(LEARNING_PROFILE_KEY);
      if (data) return JSON.parse(data);
      return {};
    } catch {
      return {};
    }
  },

  async saveLearningProfile(profile: UserLearningProfile): Promise<void> {
    await StorageAdapter.setItem(LEARNING_PROFILE_KEY, JSON.stringify(profile));
  },

  // ==================== 每日计划 ====================
  async getAllPlans(): Promise<DailyPlan[]> {
    try {
      const data = await StorageAdapter.getItem(DAILY_PLANS_KEY);
      if (data) return JSON.parse(data);
      return [];
    } catch {
      return [];
    }
  },

  async getTodayPlan(): Promise<DailyPlan | null> {
    const plans = await this.getAllPlans();
    const today = new Date().toISOString().split('T')[0];
    return plans.find((p) => p.date === today) || null;
  },

  async savePlan(plan: DailyPlan): Promise<void> {
    const plans = await this.getAllPlans();
    const idx = plans.findIndex((p) => p.id === plan.id);
    plan.updatedAt = new Date().toISOString();
    if (idx >= 0) {
      plans[idx] = plan;
    } else {
      plans.push(plan);
    }
    await StorageAdapter.setItem(DAILY_PLANS_KEY, JSON.stringify(plans));
  },

  async deletePlan(planId: string): Promise<void> {
    const plans = await this.getAllPlans();
    await StorageAdapter.setItem(
      DAILY_PLANS_KEY,
      JSON.stringify(plans.filter((p) => p.id !== planId)),
    );
  },

  async getPlansByDateRange(startDate: string, endDate: string): Promise<DailyPlan[]> {
    const plans = await this.getAllPlans();
    return plans.filter((p) => p.date >= startDate && p.date <= endDate);
  },

  // ==================== 计划项操作 ====================
  async toggleItemComplete(planId: string, itemId: string): Promise<void> {
    const plans = await this.getAllPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;

    const item = plan.items.find((i) => i.id === itemId);
    if (!item) return;

    item.completed = !item.completed;
    plan.completedMinutes = plan.items
      .filter((i) => i.completed)
      .reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.updatedAt = new Date().toISOString();

    await StorageAdapter.setItem(DAILY_PLANS_KEY, JSON.stringify(plans));

    // 同步完成状态到 J/P 人格计划（如果该任务来自人格计划）
    await syncToPersonalityStorage(itemId, item.completed);
  },

  async addPlanItem(planId: string, item: Omit<PlanItem, 'id' | 'order'>): Promise<void> {
    const plans = await this.getAllPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;

    const newItem: PlanItem = {
      ...item,
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      order: plan.items.length,
    };

    plan.items.push(newItem);
    plan.totalEstimatedMinutes = plan.items.reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.updatedAt = new Date().toISOString();
    await StorageAdapter.setItem(DAILY_PLANS_KEY, JSON.stringify(plans));
  },

  async updatePlanItem(planId: string, itemId: string, updates: Partial<PlanItem>): Promise<void> {
    const plans = await this.getAllPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;

    const item = plan.items.find((i) => i.id === itemId);
    if (!item) return;

    const prevCompleted = item.completed;
    Object.assign(item, updates);
    plan.totalEstimatedMinutes = plan.items.reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.completedMinutes = plan.items
      .filter((i) => i.completed)
      .reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.updatedAt = new Date().toISOString();
    await StorageAdapter.setItem(DAILY_PLANS_KEY, JSON.stringify(plans));

    // 如果完成状态发生变化，同步到 J/P 人格计划
    if (updates.completed !== undefined && updates.completed !== prevCompleted) {
      await syncToPersonalityStorage(itemId, item.completed);
    }
  },

  async removePlanItem(planId: string, itemId: string): Promise<void> {
    const plans = await this.getAllPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;

    plan.items = plan.items.filter((i) => i.id !== itemId);
    plan.totalEstimatedMinutes = plan.items.reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.completedMinutes = plan.items
      .filter((i) => i.completed)
      .reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.updatedAt = new Date().toISOString();
    await StorageAdapter.setItem(DAILY_PLANS_KEY, JSON.stringify(plans));
  },

  // ==================== 与 J/P 人格计划同步 ====================
  /**
   * 由 J/P 人格计划调用：同步人格计划中的任务完成状态到每日计划
   */
  async syncItemCompletionFromPersonality(itemId: string, completed: boolean): Promise<void> {
    const plans = await this.getAllPlans();
    const today = new Date().toISOString().split('T')[0];
    const plan = plans.find((p) => p.date === today);
    if (!plan) return;

    const item = plan.items.find((i) => i.id === itemId);
    if (!item) return;

    item.completed = completed;
    plan.completedMinutes = plan.items
      .filter((i) => i.completed)
      .reduce((sum, i) => sum + i.estimatedMinutes, 0);
    plan.updatedAt = new Date().toISOString();
    await StorageAdapter.setItem(DAILY_PLANS_KEY, JSON.stringify(plans));
  },

  // ==================== 生成计划（客户端AI模拟 + 后端调用） ====================
  async generateAIPlan(
    userGoal: string,
    deadline: string,
    profile: UserLearningProfile,
  ): Promise<AIGeneratedPlan> {
    // 尝试调用后端AI
    try {
      const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userInput: `用户目标：${userGoal}\n截止日期：${deadline}\n用户画像：${JSON.stringify(profile)}`,
          type: 'daily_plan',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data?.success && data?.plan) {
          return this._formatBackendResponse(data, userGoal);
        }
      }
    } catch {
      // 后端不可用，使用本地生成
    }

    // 本地生成计划
    return this._generateLocalPlan(userGoal, deadline, profile);
  },

  /** 本地智能生成计划（不依赖后端） */
  async _generateLocalPlan(
    userGoal: string,
    deadline: string,
    profile: UserLearningProfile,
  ): Promise<AIGeneratedPlan> {
    const today = new Date().toISOString().split('T')[0];
    const deadlineDate = new Date(deadline);
    const daysUntilDeadline = Math.max(1, Math.ceil((deadlineDate.getTime() - Date.now()) / 86400000));

    // 根据画像确定参数
    const maxDailyMinutes = profile.maxDailyStudyMinutes || 120;
    const sessionMinutes = profile.preferredSessionMinutes || 45;
    const sessionsPerDay = Math.floor(maxDailyMinutes / sessionMinutes);

    // 解析用户目标中的主题
    const subjects = extractSubjects(userGoal);
    const items: PlanItem[] = [];

    // 根据截止时间分配学习量
    const totalSessions = sessionsPerDay * daysUntilDeadline;
    const subjectCount = Math.max(1, subjects.length);

    subjects.forEach((subject, idx) => {
      const subjectSessions = Math.ceil(totalSessions / subjectCount / daysUntilDeadline);
      const baseOrder = idx * 10;

      // 复习环节
      items.push({
        id: 'ai_' + Date.now() + '_' + idx + '_0',
        title: `📖 复习${subject}知识点`,
        subject,
        description: `回顾${subject}的核心概念和公式`,
        estimatedMinutes: Math.min(sessionMinutes, 30),
        completed: false,
        priority: 'high',
        timeSlot: getTimeSlot(baseOrder, sessionsPerDay, profile),
        order: baseOrder,
        isPublic: true,
      });

      // 练习环节
      items.push({
        id: 'ai_' + Date.now() + '_' + idx + '_1',
        title: `✏️ 练习${subject}题目`,
        subject,
        description: `完成${subject}相关练习题`,
        estimatedMinutes: sessionMinutes,
        completed: false,
        priority: 'high',
        timeSlot: getTimeSlot(baseOrder + 1, sessionsPerDay, profile),
        order: baseOrder + 1,
        isPublic: true,
      });

      // 如果还有时间，加一个回顾/总结
      if (sessionsPerDay >= 3 && subjectSessions >= 3) {
        items.push({
          id: 'ai_' + Date.now() + '_' + idx + '_2',
          title: `📝 ${subject}错题整理`,
          subject,
          description: `整理今日${subject}练习中的错题`,
          estimatedMinutes: Math.min(sessionMinutes, 20),
          completed: false,
          priority: 'medium',
          timeSlot: getTimeSlot(baseOrder + 2, sessionsPerDay, profile),
          order: baseOrder + 2,
          isPublic: true,
        });
      }
    });

    // 如果科目少，补充一些通用任务
    if (subjects.length <= 2 && sessionsPerDay > subjects.length * 2) {
      items.push({
        id: 'ai_' + Date.now() + '_extra_0',
        title: '🧠 知识回顾与总结',
        subject: '综合',
        description: '回顾今日所学，画出知识框架图',
        estimatedMinutes: 15,
        completed: false,
        priority: 'medium',
        timeSlot: getTimeSlot(subjects.length * 2, sessionsPerDay, profile),
        order: subjects.length * 20,
        isPublic: true,
      });
    }

    const plan: DailyPlan = {
      id: 'plan_' + Date.now(),
      date: today,
      items: items.slice(0, 10).sort((a, b) => a.order - b.order),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      totalEstimatedMinutes: items.slice(0, 10).reduce((sum, i) => sum + i.estimatedMinutes, 0),
      completedMinutes: 0,
      isAiGenerated: true,
      aiPrompt: userGoal,
    };

    const reasoning = generateReasoning(userGoal, daysUntilDeadline, maxDailyMinutes, profile);
    const tips = generateTips(profile, subjects);

    return { plan, reasoning, tips };
  },

  /** 格式化后端返回数据 */
  _formatBackendResponse(data: any, userGoal: string): AIGeneratedPlan {
    const today = new Date().toISOString().split('T')[0];
    const items: PlanItem[] = (data.plan?.items || data.tasks || []).map(
      (t: any, i: number) => ({
        id: 'ai_' + Date.now() + '_' + i,
        title: t.title || t.name || '',
        subject: t.subject || '综合',
        description: t.description || '',
        estimatedMinutes: t.estimatedTime || t.estimatedMinutes || 30,
        completed: false,
        priority: t.priority || 'medium',
        timeSlot: t.timeSlot || '',
        order: i,
        isPublic: true,
      }),
    );

    const plan: DailyPlan = {
      id: 'plan_' + Date.now(),
      date: today,
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      totalEstimatedMinutes: items.reduce((sum, i) => sum + i.estimatedMinutes, 0),
      completedMinutes: 0,
      isAiGenerated: true,
      aiPrompt: userGoal,
    };

    return {
      plan,
      reasoning: data.reasoning || '根据你的目标和学习习惯，我为你制定了以下计划。',
      tips: data.tips || ['坚持每日打卡，保持学习节奏', '每完成一项就打勾，给自己正反馈'],
    };
  },

  /** 导入计划到今日 */
  async importToToday(sourcePlan: DailyPlan): Promise<DailyPlan> {
    const today = new Date().toISOString().split('T')[0];
    const newPlan: DailyPlan = {
      ...sourcePlan,
      id: 'plan_' + Date.now(),
      date: today,
      items: sourcePlan.items.map((item) => ({
        ...item,
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        completed: false,
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      completedMinutes: 0,
      sourcePlanId: sourcePlan.id,
    };

    await this.savePlan(newPlan);
    return newPlan;
  },

  /** 获取今日计划完成统计 */
  async getTodayCompletion(): Promise<{ total: number; completed: number; percentage: number }> {
    const plan = await this.getTodayPlan();
    if (!plan || plan.items.length === 0) return { total: 0, completed: 0, percentage: 0 };

    const total = plan.items.length;
    const completed = plan.items.filter((i) => i.completed).length;
    return { total, completed, percentage: Math.round((completed / total) * 100) };
  },
};

// ==================== 与人格计划同步的辅助函数 ====================

/**
 * 将每日计划中的完成状态同步回 J/P 人格计划
 * 使用动态 import 避免循环依赖
 */
async function syncToPersonalityStorage(itemId: string, completed: boolean): Promise<void> {
  try {
    const { PersonalityStorage } = await import('./personalityStorage');
    await PersonalityStorage.syncTaskCompletion(itemId, completed);
  } catch (e) {
    console.error('Failed to sync task completion to personality storage:', e);
  }
}

// ==================== 辅助函数 ====================

function extractSubjects(goal: string): string[] {
  const keywordMap: Record<string, string[]> = {
    '数学': ['数学', '高数', '高等数学', '微积分', '线性代数', '概率论', '数分'],
    '英语': ['英语', '英文', '单词', '语法', '阅读', '听力', '写作', '雅思', '托福', '四级', '六级'],
    '编程': ['编程', '代码', 'Python', 'Java', 'C++', '前端', '后端', '算法', '数据结构', 'JS', 'TS'],
    '专业课': ['专业', '考研', '复习', '考试', '期末'],
    '物理': ['物理', '力学', '电磁', '光学', '热学'],
    '化学': ['化学', '有机', '无机', '反应'],
    '政治': ['政治', '马原', '毛概', '思修', '史纲', '时政'],
    '会计': ['会计', '审计', '财管', 'CPA', '税法'],
  };

  const found: string[] = [];
  for (const [subject, keywords] of Object.entries(keywordMap)) {
    if (keywords.some((kw) => goal.includes(kw))) {
      found.push(subject);
    }
  }
  return found.length > 0 ? found : ['综合学习'];
}

function getTimeSlot(order: number, sessionsPerDay: number, profile: UserLearningProfile): string {
  const bestTime = profile.bestStudyTime;
  let startHour = 9;

  if (bestTime === '早晨 (6:00-9:00)') startHour = 7;
  else if (bestTime === '上午 (9:00-12:00)') startHour = 9;
  else if (bestTime === '下午 (14:00-18:00)') startHour = 14;
  else if (bestTime === '晚上 (19:00-23:00)') startHour = 19;
  else if (bestTime === '深夜 (23:00以后)') startHour = 21;

  const hour = startHour + Math.floor(order / 2);
  const min = (order % 2) * 30;
  const sessionMin = profile.preferredSessionMinutes || 45;

  const startH = Math.floor(hour + min / 60);
  const startM = Math.floor(min % 60);
  const endTotalMin = startH * 60 + startM + sessionMin;
  const endH = Math.floor(endTotalMin / 60);
  const endM = Math.floor(endTotalMin % 60);

  return `${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}-${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

function generateReasoning(
  goal: string,
  daysLeft: number,
  maxDaily: number,
  profile: UserLearningProfile,
): string {
  const timeHint = maxDaily >= 360
    ? '你每天有充足的学习时间，我安排了较为充实的计划。'
    : maxDaily >= 180
      ? '根据你的可用时间，我安排了均衡的学习计划。'
      : '考虑到你的时间有限，我制定了精简高效的复习方案。';

  const subjectHint = profile.weakAreas
    ? `同时，我特别关注了你提到的薄弱环节：${profile.weakAreas}，在计划中给予了更多侧重。`
    : '';

  const deadlineHint = daysLeft <= 3
    ? `距离截止日期只有${daysLeft}天，时间紧迫，建议全力以赴。`
    : daysLeft <= 7
      ? `还有${daysLeft}天时间，合理规划每一天，你一定能完成目标。`
      : `你还有${daysLeft}天，可以按节奏从容复习。`;

  return `📋 根据你的目标「${goal}」：\n\n${timeHint}\n\n${deadlineHint}\n\n${subjectHint}\n\n我把今天的学习任务拆分成了具体的执行项，你可以根据实际情况灵活调整顺序和时间。`;
}

function generateTips(profile: UserLearningProfile, subjects: string[]): string[] {
  const tips: string[] = [];

  tips.push('✅ 每完成一项任务就勾选，积累成就感');
  tips.push('⏰ 建议使用番茄钟辅助专注，每个番茄结束后休息5分钟');

  if (subjects.length > 2) {
    tips.push('📚 科目较多时，建议交替学习不同科目，避免疲劳');
  }

  if (profile.weakAreas) {
    tips.push(`🎯 重点关注你的薄弱环节：${profile.weakAreas}`);
  }

  tips.push('📝 晚上花5分钟回顾今天的完成情况，调整明日计划');

  return tips;
}
