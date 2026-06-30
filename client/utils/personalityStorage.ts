/**
 * 人格类型存储 - J/P 人格切换逻辑
 *
 * J 人模式：精确时间轴、强时间节点、标准任务清单+打卡勾选
 * P 人模式：松弛缓冲、大标题分类、心理预备板块、情绪激励弹窗
 */

import { StorageAdapter } from './storageAdapter';
import { DailyPlanStorage, PlanItem, DailyPlan } from './dailyPlanStorage';



// ==================== 类型定义 ====================

/** 人格类型 */
export type PersonalityType = 'J' | 'P';

/** P 人模式专属计划数据 */
export interface PPersonalityPlan {
  id: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  /** 大标题分类 */
  categories: PCategory[];
  /** 今日完成全部任务的利好总结 */
  benefitsSummary: string;
  /** 心理预备板块内容 */
  mentalPreparation: string;
  /** 用户原始需求 */
  userInput?: string;
  /** 是否AI生成 */
  isAiGenerated: boolean;
}

/** P 人分类 */
export interface PCategory {
  id: string;
  /** 分类标题（大标题） */
  title: string;
  /** 图标emoji */
  icon: string;
  /** 该分类下的任务列表 */
  tasks: PTask[];
}

/** P 人任务 */
export interface PTask {
  id: string;
  title: string;
  completed: boolean;
  /** 预估时间（分钟），仅作参考不强制 */
  estimatedMinutes?: number;
  /** 任务描述 */
  description?: string;
  /** 排序 */
  order: number;
}

/** J 人模式专属计划数据 */
export interface JPersonalityPlan {
  id: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  /** 精确时间段任务 */
  timeSlots: JTimeSlot[];
  /** 用户原始需求 */
  userInput?: string;
  /** 是否AI生成 */
  isAiGenerated: boolean;
}

/** J 人时间段 */
export interface JTimeSlot {
  id: string;
  /** 时间区间，如 "09:00-10:30" */
  time: string;
  /** 该时间段的任务列表 */
  tasks: JTask[];
}

/** J 人任务 */
export interface JTask {
  id: string;
  title: string;
  completed: boolean;
  subject?: string;
  priority: 'high' | 'medium' | 'low';
  /** 排序 */
  order: number;
}

/** AI 生成 P 人计划的结果 */
export interface AIPPersonalityPlan {
  plan: PPersonalityPlan;
  /** AI 鼓励话语 */
  encouragement: string;
}

/** AI 生成 J 人计划的结果 */
export interface AIJPersonalityPlan {
  plan: JPersonalityPlan;
  /** AI 规划理由 */
  reasoning: string;
}

/** 情绪激励文案（全部完成时） */
export interface EmotionReward {
  /** 激励标题 */
  title: string;
  /** 激励正文 */
  content: string;
  /** 激励类型 */
  type: 'praise' | 'humor' | 'warm' | 'energetic';
}

// ==================== 存储Key ====================

const PERSONALITY_KEY = '@personality_type';
const P_PLANS_KEY = '@p_personality_plans';
const J_PLANS_KEY = '@j_personality_plans';

// ==================== 存储操作 ====================

export const PersonalityStorage = {
  // ==================== 人格类型 ====================
  async getPersonalityType(): Promise<PersonalityType> {
    try {
      const data = await StorageAdapter.getItem(PERSONALITY_KEY);
      if (data === 'J' || data === 'P') return data;
      return 'J'; // 默认 J 人
    } catch {
      return 'J';
    }
  },

  async setPersonalityType(type: PersonalityType): Promise<void> {
    await StorageAdapter.setItem(PERSONALITY_KEY, type);
  },

  // ==================== P 人计划 ====================
  async getPPlans(): Promise<PPersonalityPlan[]> {
    try {
      const data = await StorageAdapter.getItem(P_PLANS_KEY);
      if (data) return JSON.parse(data);
      return [];
    } catch {
      return [];
    }
  },

  async getPTodayPlan(): Promise<PPersonalityPlan | null> {
    const plans = await this.getPPlans();
    const today = new Date().toISOString().split('T')[0];
    return plans.find((p) => p.date === today) || null;
  },

  async savePPlan(plan: PPersonalityPlan): Promise<void> {
    const plans = await this.getPPlans();
    const idx = plans.findIndex((p) => p.id === plan.id);
    plan.updatedAt = new Date().toISOString();
    if (idx >= 0) {
      plans[idx] = plan;
    } else {
      plans.push(plan);
    }
    await StorageAdapter.setItem(P_PLANS_KEY, JSON.stringify(plans));

    // 同步到统一的每日计划
    await this.syncPPlanToDailyPlan(plan);
  },

  /** P 人勾选/取消勾选任务 */
  async togglePTask(planId: string, categoryId: string, taskId: string): Promise<void> {
    const plans = await this.getPPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;
    const cat = plan.categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const task = cat.tasks.find((t) => t.id === taskId);
    if (!task) return;
    task.completed = !task.completed;
    plan.updatedAt = new Date().toISOString();
    await StorageAdapter.setItem(P_PLANS_KEY, JSON.stringify(plans));

    // 同步完成状态到统一每日计划
    await DailyPlanStorage.syncItemCompletionFromPersonality(taskId, task.completed);
  },

  /** 检查 P 人计划是否全部完成 */
  isPPlanAllCompleted(plan: PPersonalityPlan): boolean {
    const allTasks = plan.categories.flatMap((c) => c.tasks);
    if (allTasks.length === 0) return false;
    return allTasks.every((t) => t.completed);
  },

  /** 获取 P 人计划完成进度 */
  getPPlanProgress(plan: PPersonalityPlan): { total: number; completed: number; percentage: number } {
    const allTasks = plan.categories.flatMap((c) => c.tasks);
    const total = allTasks.length;
    const completed = allTasks.filter((t) => t.completed).length;
    return { total, completed, percentage: total > 0 ? Math.round((completed / total) * 100) : 0 };
  },

  // ==================== J 人计划 ====================
  async getJPlans(): Promise<JPersonalityPlan[]> {
    try {
      const data = await StorageAdapter.getItem(J_PLANS_KEY);
      if (data) return JSON.parse(data);
      return [];
    } catch {
      return [];
    }
  },

  async getJTodayPlan(): Promise<JPersonalityPlan | null> {
    const plans = await this.getJPlans();
    const today = new Date().toISOString().split('T')[0];
    return plans.find((p) => p.date === today) || null;
  },

  async saveJPlan(plan: JPersonalityPlan): Promise<void> {
    const plans = await this.getJPlans();
    const idx = plans.findIndex((p) => p.id === plan.id);
    plan.updatedAt = new Date().toISOString();
    if (idx >= 0) {
      plans[idx] = plan;
    } else {
      plans.push(plan);
    }
    await StorageAdapter.setItem(J_PLANS_KEY, JSON.stringify(plans));

    // 同步到统一的每日计划
    await this.syncJPlanToDailyPlan(plan);
  },

  /** J 人勾选/取消勾选任务 */
  async toggleJTask(planId: string, slotId: string, taskId: string): Promise<void> {
    const plans = await this.getJPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;
    const slot = plan.timeSlots.find((s) => s.id === slotId);
    if (!slot) return;
    const task = slot.tasks.find((t) => t.id === taskId);
    if (!task) return;
    task.completed = !task.completed;
    plan.updatedAt = new Date().toISOString();
    await StorageAdapter.setItem(J_PLANS_KEY, JSON.stringify(plans));

    // 同步完成状态到统一每日计划
    await DailyPlanStorage.syncItemCompletionFromPersonality(taskId, task.completed);
  },

  /** 获取 J 人计划完成进度 */
  getJPlanProgress(plan: JPersonalityPlan): { total: number; completed: number; percentage: number } {
    const allTasks = plan.timeSlots.flatMap((s) => s.tasks);
    const total = allTasks.length;
    const completed = allTasks.filter((t) => t.completed).length;
    return { total, completed, percentage: total > 0 ? Math.round((completed / total) * 100) : 0 };
  },

  // ==================== 通用：获取当前人格的今日计划 ====================
  async getTodayPlanByPersonality(): Promise<{
    type: PersonalityType;
    pPlan: PPersonalityPlan | null;
    jPlan: JPersonalityPlan | null;
  }> {
    const type = await this.getPersonalityType();
    if (type === 'P') {
      const pPlan = await this.getPTodayPlan();
      return { type, pPlan, jPlan: null };
    } else {
      const jPlan = await this.getJTodayPlan();
      return { type, pPlan: null, jPlan };
    }
  },

  // ==================== 与每日计划统一数据源同步 ====================
  /**
   * 将 J 人计划同步到每日计划数据源
   * 保留 DailyPlan 中已有的非 J 来源任务，只替换 J 来源任务
   */
  async syncJPlanToDailyPlan(jPlan: JPersonalityPlan): Promise<void> {
    const existingPlan = await DailyPlanStorage.getTodayPlan();
    const today = new Date().toISOString().split('T')[0];

    const jItems: PlanItem[] = jPlan.timeSlots.flatMap((slot, slotIdx) =>
      slot.tasks.map((task, taskIdx) => ({
        id: task.id,
        title: task.title,
        subject: task.subject || '学习',
        estimatedMinutes: 30,
        completed: task.completed,
        priority: task.priority || 'medium',
        timeSlot: slot.time,
        order: slotIdx * 10 + taskIdx,
        isPublic: true,
        sourceType: 'j' as const,
      })),
    );

    let dailyPlan: DailyPlan;
    if (existingPlan) {
      const nonJItems = existingPlan.items.filter((i) => i.sourceType !== 'j');
      const mergedItems = [...nonJItems, ...jItems].sort((a, b) => a.order - b.order);
      dailyPlan = {
        ...existingPlan,
        items: mergedItems,
        totalEstimatedMinutes: mergedItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
        completedMinutes: mergedItems
          .filter((i) => i.completed)
          .reduce((sum, i) => sum + i.estimatedMinutes, 0),
        updatedAt: new Date().toISOString(),
      };
    } else {
      dailyPlan = {
        id: 'plan_' + Date.now(),
        date: today,
        items: jItems,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        totalEstimatedMinutes: jItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
        completedMinutes: jItems.filter((i) => i.completed).reduce((sum, i) => sum + i.estimatedMinutes, 0),
        isAiGenerated: jPlan.isAiGenerated,
        sourcePlanId: jPlan.id,
      };
    }

    await DailyPlanStorage.savePlan(dailyPlan);
  },

  /**
   * 将 P 人计划同步到每日计划数据源
   * 保留 DailyPlan 中已有的非 P 来源任务，只替换 P 来源任务
   */
  async syncPPlanToDailyPlan(pPlan: PPersonalityPlan): Promise<void> {
    const existingPlan = await DailyPlanStorage.getTodayPlan();
    const today = new Date().toISOString().split('T')[0];

    let orderBase = 0;
    const pItems: PlanItem[] = pPlan.categories.flatMap((cat) =>
      cat.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        subject: cat.title.replace(/[\u{1F300}-\u{1F9FF}]/gu, '').trim() || '综合',
        estimatedMinutes: task.estimatedMinutes || 30,
        completed: task.completed,
        priority: 'medium' as const,
        order: orderBase++,
        isPublic: true,
        sourceType: 'p' as const,
      })),
    );

    let dailyPlan: DailyPlan;
    if (existingPlan) {
      const nonPItems = existingPlan.items.filter((i) => i.sourceType !== 'p');
      const mergedItems = [...nonPItems, ...pItems].sort((a, b) => a.order - b.order);
      dailyPlan = {
        ...existingPlan,
        items: mergedItems,
        totalEstimatedMinutes: mergedItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
        completedMinutes: mergedItems
          .filter((i) => i.completed)
          .reduce((sum, i) => sum + i.estimatedMinutes, 0),
        updatedAt: new Date().toISOString(),
      };
    } else {
      dailyPlan = {
        id: 'plan_' + Date.now(),
        date: today,
        items: pItems,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        totalEstimatedMinutes: pItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
        completedMinutes: pItems.filter((i) => i.completed).reduce((sum, i) => sum + i.estimatedMinutes, 0),
        isAiGenerated: pPlan.isAiGenerated,
        sourcePlanId: pPlan.id,
      };
    }

    await DailyPlanStorage.savePlan(dailyPlan);
  },

  /**
   * 根据任务 ID 同步完成状态到 J/P 人格计划
   * 由 DailyPlanStorage 调用
   */
  async syncTaskCompletion(itemId: string, completed: boolean): Promise<void> {
    // 查找 J 人计划
    const jPlans = await this.getJPlans();
    for (const plan of jPlans) {
      for (const slot of plan.timeSlots) {
        const task = slot.tasks.find((t) => t.id === itemId);
        if (task) {
          task.completed = completed;
          plan.updatedAt = new Date().toISOString();
          await StorageAdapter.setItem(J_PLANS_KEY, JSON.stringify(jPlans));
          return;
        }
      }
    }

    // 查找 P 人计划
    const pPlans = await this.getPPlans();
    for (const plan of pPlans) {
      for (const cat of plan.categories) {
        const task = cat.tasks.find((t) => t.id === itemId);
        if (task) {
          task.completed = completed;
          plan.updatedAt = new Date().toISOString();
          await StorageAdapter.setItem(P_PLANS_KEY, JSON.stringify(pPlans));
          return;
        }
      }
    }
  },
};

// ==================== P 人 AI 底层永久设定参数 ====================

/**
 * P 人 AI 生成计划表的底层固定设定（永久遵循，不可更改）
 * 每次调用 AI 生成计划时，将这些设定作为 system prompt 传入
 */
export const P_PERSONALITY_SYSTEM_PROMPT = `
你是一个为"P型人格（感知型）"用户制定每日学习计划的AI助手。你必须严格遵循以下规则：

## P人格核心特征
P型人格用户性格活泼、高创意、感性、喜欢自由灵活，讨厌被时间束缚，容易拖延但需要温和的鼓励。

## 计划生成规则（永久遵循，不可更改）

### 1. 缓冲时间规则
- 所有任务默认预留充足的缓冲时间，不绑定固定打卡时点
- 无强制几点完成的限制，仅给出大致的任务分类
- 不用"必须在XX:XX前完成"这类表述

### 2. 任务清单规则
- 自动生成完整可直接勾选的任务清单
- 用户无需手动补充任务文字
- 每项任务自带勾选框，完成直接打钩
- 每个任务给出预估时间作为参考，但不强制

### 3. 附加内容规则（必须同步输出）
- 【今日完成全部任务的专属利好总结】：清晰列出做完这些事能获得的收益、好处，用活泼有趣的语言
- 【心理预备专属板块】：功能为开导、激励、哄劝、讨好用户，降低拖延抵触，软性催促P人启动任务，语言活泼有创意，贴合感性松弛性格

### 4. 布局规则
- 仅保留大标题分类（如"📚 学习任务""🎨 创意时间""🏃 生活事务"等）
- 不细分精准时间轴
- 弱化时间约束，侧重任务大类规划

### 5. 全部完成后的情绪激励
- 所有任务勾选完成后，自动推送专属情绪价值鼓励文案
- 贴合P人活泼、高创意、感性性格
- 用幽默、温暖、有活力的语言

## 输出格式
请以JSON格式返回，结构如下：
{
  "categories": [
    {
      "title": "分类名称",
      "icon": "📚",
      "tasks": [
        { "title": "任务名称", "estimatedMinutes": 30, "description": "简短描述" }
      ]
    }
  ],
  "benefitsSummary": "今日完成全部任务的利好总结，活泼有感染力",
  "mentalPreparation": "心理预备内容，哄劝式鼓励，降低拖延抵触",
  "encouragement": "一句给P人的开场鼓励语"
}

请确保categories不少于3个，总任务数不少于5项，不过多也不太少。
`;

/**
 * J 人 AI 生成计划表的底层设定
 */
export const J_PERSONALITY_SYSTEM_PROMPT = `
你是一个为"J型人格（判断型）"用户制定每日学习计划的AI助手。你必须严格遵循以下规则：

## J人格核心特征
J型人格用户喜欢结构化、有计划、有明确时间节点，追求效率和完成度。

## 计划生成规则

### 1. 精确时间规则
- 计划以精确具体时间段划分
- 每个时间段绑定明确的开始和结束时间
- 强时间节点、规整时序排布

### 2. 任务清单规则
- 标准任务清单格式
- 每项任务绑定打卡勾选功能
- 不包含情绪激励板块，仅标准任务清单

### 3. 输出格式
请以JSON格式返回，结构如下：
{
  "timeSlots": [
    {
      "time": "09:00-10:30",
      "tasks": [
        { "title": "任务名称", "subject": "学科", "priority": "high" }
      ]
    }
  ],
  "reasoning": "规划理由简述"
}

请确保时间段不少于3个，总任务数不少于5项。
`;

// ==================== P 人情绪激励文案库 ====================

export const P_EMOTION_REWARDS: EmotionReward[] = [
  {
    title: '🎉 你也太厉害了吧！',
    content: '今天的任务全部搞定了！P人又怎样？想做的时候一样能做得很好！你的创造力加上执行力，简直无敌组合拳。今天就好好奖励自己，你值得所有的小确幸～',
    type: 'praise',
  },
  {
    title: '✨ P人高光时刻！',
    content: '谁说P人拖延？你只是需要找到自己的节奏！今天的全部任务都勾上了，这波操作比J人还稳。给自己一个大大的拥抱，你的灵活和创意就是你最大的超能力！',
    type: 'energetic',
  },
  {
    title: '🌈 全垒打！满分！',
    content: '你看看，你看看！清单清空的感觉是不是特别爽？P人的浪漫就是把所有事情都搞定之后，躺在沙发上心安理得地摆烂。今天的你，是P人中的战斗P！',
    type: 'humor',
  },
  {
    title: '💝 温柔又强大的你',
    content: '全做完了！你不是那种被框框条条束缚的人，你用自己的方式完成了所有挑战。这种自由的能量太迷人了。记住今天的感觉，下次拖延的时候告诉自己：我可以的！',
    type: 'warm',
  },
  {
    title: '🚀 起飞！今日MVP！',
    content: '清单全清！P人的节奏就是这样——要么不动，动起来就势不可挡。今天的你证明了自己：不需要死板的时间表，自由灵活一样能把事情做得漂漂亮亮！',
    type: 'energetic',
  },
  {
    title: '🍰 今日份成就感已满',
    content: '全部打钩！这个感觉比吃甜点还上头对吧？你用自己的创意节奏完成了所有事，这就是P人独有的魅力。现在，去享受你应得的自由时光吧，你值得！',
    type: 'praise',
  },
];

/** 随机获取一条激励文案 */
export function getRandomEmotionReward(): EmotionReward {
  return P_EMOTION_REWARDS[Math.floor(Math.random() * P_EMOTION_REWARDS.length)];
}
