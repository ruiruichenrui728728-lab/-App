export interface CoachInsight {
  title: string;
  message: string;
  actions: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface NoteCardPlan {
  summary: string;
  keywords: string[];
  cards: Array<{
    title: string;
    content: string;
    difficulty: number;
    keywords: string[];
  }>;
  nextActions: string[];
}

// ==================== AI 教练相关类型 ====================

// 学习阶段
export type LearningPhase = 'planning' | 'studying' | 'reviewing' | 'reflecting';

// 每日学习状态
export interface DailyLearningStatus {
  date: string;
  notesCreated: number;
  cardsReviewed: number;
  cardsMastered: number;
  timeSpent: number; // 分钟
  streakDays: number;
  tasksCompleted: number;
  tasksTotal: number;
}

// AI 教练输入
export interface CoachInput {
  notesCount?: number;
  cardCount?: number;
  dueCount?: number;
  streakDays?: number;
  progress?: number;
  objective?: string;
  currentPhase?: LearningPhase;
  todayStatus?: DailyLearningStatus;
}

// 个性化计划
export interface PersonalizedPlan {
  date: string;
  focus: string; // 今日重点
  tasks: Array<{
    id: string;
    title: string;
    type: 'review' | 'learn' | 'practice' | 'reflect';
    priority: 'high' | 'medium' | 'low';
    estimatedMinutes: number;
    reason: string; // 为什么推荐这个任务
  }>;
  motivationalMessage: string;
  tips: string[]; // 学习小贴士
}

// 复盘报告
export interface ReflectionReport {
  date: string;
  summary: string; // 今日总结
  achievements: string[]; // 成就
  improvements: string[]; // 改进点
  tomorrowFocus: string; // 明日重点
  encouragingMessage: string;
}

// 智能提醒
export interface SmartReminder {
  type: 'study' | 'review' | 'break' | 'motivation';
  title: string;
  message: string;
  actionLabel: string;
  actionRoute?: string;
  priority: 'high' | 'medium' | 'low';
}

// 学习洞察
export interface LearningInsight {
  type: 'strength' | 'weakness' | 'pattern' | 'suggestion';
  title: string;
  description: string;
  evidence: string; // 基于什么数据
  actionableSteps: string[];
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, ' ').trim();
}

function extractKeywords(title: string, content: string): string[] {
  const source = `${title} ${content}`;
  const tokens = normalize(source).split(/\s+/).filter(Boolean);
  const stopWords = new Set(['和', '与', '的', '了', '在', '是', '今天', '学习', '知识', '内容', '关于', '进行', '可以', '我们', '你', '我', '这', '那', '有', '节', '点', '对', '做', '从', '到', '为', '把', '要', '一个', '一些', '通过', '方法', '技巧', '复习', '总结']);
  const ranked = tokens
    .filter((token) => token.length > 1 && !stopWords.has(token))
    .reduce<Record<string, number>>((acc, token) => {
      acc[token] = (acc[token] || 0) + 1;
      return acc;
    }, {});

  return Object.entries(ranked)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([token]) => token);
}

export function buildNoteToCardPlan(title: string, content: string): NoteCardPlan {
  const keywords = extractKeywords(title, content);
  const topic = keywords[0] || '核心概念';

  const cards = [
    {
      title: `理解${topic}`,
      content: `用简短语言概括${topic}的定义、用途和关键步骤。`,
      difficulty: 2,
      keywords: keywords.slice(0, 2),
    },
    {
      title: `${topic}应用练习`,
      content: `整理一个典型例题或场景，说明何时使用${topic}。`,
      difficulty: 3,
      keywords: keywords.slice(0, 3),
    },
    {
      title: `${topic}易错点`,
      content: `记录常见误区、容易混淆的地方和检查清单。`,
      difficulty: 2,
      keywords: keywords.slice(0, 2),
    },
  ];

  const summary = `这篇笔记围绕${topic}展开，建议把“概念理解、应用练习、易错点”三类内容自动拆成知识卡片，便于后续复习。`;
  const nextActions = [
    '先把核心概念做成一张理解卡',
    '再补一张例题卡帮助记忆',
    '把容易混淆的点单独做成易错卡',
  ];

  return { summary, keywords, cards, nextActions };
}

export function generateCoachInsight(input: CoachInput): CoachInsight {
  const notesCount = input.notesCount || 0;
  const cardCount = input.cardCount || 0;
  const dueCount = input.dueCount || 0;
  const streakDays = input.streakDays || 0;
  const progress = input.progress || 0;
  const objective = input.objective || '提升学习效果';

  if (dueCount > 0) {
    return {
      title: '今日有待复习内容',
      message: `你现在有 ${dueCount} 张卡片需要复习，优先把它们过一遍，能显著提升${objective}的稳定性。`,
      actions: ['先复习待办卡片', '把今日笔记再回顾一遍', '给每张卡片打一个简短标签'],
      priority: 'high',
    };
  }

  if (notesCount > 0 && cardCount === 0) {
    return {
      title: '笔记还差一层自动衔接',
      message: `你已经积累了 ${notesCount} 篇笔记，建议把它们快速转成知识卡片，形成“笔记 → 卡片 → 复习”的闭环。`,
      actions: ['把最新笔记转成卡片', '提炼 3 个关键知识点', '把卡片关联到复习计划'],
      priority: 'medium',
    };
  }

  if (streakDays >= 5) {
    return {
      title: '连续学习状态良好',
      message: `你已经连续学习 ${streakDays} 天，建议把今天的进度再提升一点，保持节奏。`,
      actions: ['完成一个小目标', '整理今天的错题', '给明天留一个复盘入口'],
      priority: 'medium',
    };
  }

  return {
    title: '建议开启轻量复盘',
    message: `当前完成度 ${progress}%，建议用 3 分钟做一次复盘，确认今日掌握点和明天的重点。`,
    actions: ['回顾今天的核心收获', '标记下一个待复习点', '把计划调整为更具体的小步骤'],
    priority: 'low',
  };
}

// ==================== AI 教练核心功能 ====================

/**
 * 生成个性化学习计划
 */
export function generatePersonalizedPlan(
  todayStatus: DailyLearningStatus,
  recentNotesCount: number,
  dueCardsCount: number,
  streakDays: number
): PersonalizedPlan {
  const { date, cardsReviewed, tasksCompleted, tasksTotal } = todayStatus;
  const completionRate = tasksTotal > 0 ? Math.round((tasksCompleted / tasksTotal) * 100) : 0;

  // 智能判断今日重点
  let focus = '';
  const tasks: PersonalizedPlan['tasks'] = [];

  if (dueCardsCount > 5) {
    focus = '复习优先';
    tasks.push({
      id: 'review-due-cards',
      title: `复习 ${dueCardsCount} 张到期卡片`,
      type: 'review',
      priority: 'high',
      estimatedMinutes: Math.min(dueCardsCount * 5, 60),
      reason: `你有 ${dueCardsCount} 张卡片已到复习时间，及时复习效果最好`,
    });
  }

  if (recentNotesCount > 0) {
    tasks.push({
      id: 'convert-notes',
      title: '将笔记转化为知识卡片',
      type: 'learn',
      priority: dueCardsCount > 0 ? 'medium' : 'high',
      estimatedMinutes: 15,
      reason: `你有 ${recentNotesCount} 篇新笔记等待转化为卡片`,
    });
  }

  if (completionRate < 50 && tasksTotal > 0) {
    tasks.push({
      id: 'catch-up',
      title: '补上之前未完成的任务',
      type: 'practice',
      priority: 'high',
      estimatedMinutes: 30,
      reason: '学习节奏有些落后，补上进度能保持学习连贯性',
    });
  }

  // 添加复盘任务
  tasks.push({
    id: 'daily-reflection',
    title: '今日学习复盘',
    type: 'reflect',
    priority: 'medium',
    estimatedMinutes: 10,
    reason: '每天复盘能加深记忆，发现学习中的薄弱环节',
  });

  // 排序：高优先级在前
  tasks.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  // 生成激励消息
  let motivationalMessage = '';
  if (streakDays >= 7) {
    motivationalMessage = `🔥 连续学习 ${streakDays} 天！你已经超越了 90% 的人，保持这个节奏！`;
  } else if (streakDays >= 3) {
    motivationalMessage = `💪 不错的开始！连续学习 ${streakDays} 天，继续加油！`;
  } else if (cardsReviewed > 10) {
    motivationalMessage = `📚 今天已复习 ${cardsReviewed} 张卡片，效率很高！`;
  } else {
    motivationalMessage = `🌱 每天进步一点点，坚持带来大改变，开始今天的学习吧！`;
  }

  // 学习小贴士
  const tips = [
    '利用番茄工作法，25分钟专注学习 + 5分钟休息',
    '复习时先回忆再查看答案，效果更好',
    '睡前复习当天内容，记忆更持久',
  ];

  return {
    date,
    focus: focus || '巩固所学',
    tasks,
    motivationalMessage,
    tips,
  };
}

/**
 * 生成每日复盘报告
 */
export function generateReflectionReport(
  todayStatus: DailyLearningStatus,
  yesterdayStatus?: DailyLearningStatus
): ReflectionReport {
  const {
    date,
    notesCreated,
    cardsReviewed,
    cardsMastered,
    timeSpent,
    streakDays,
    tasksCompleted,
    tasksTotal,
  } = todayStatus;

  const completionRate = tasksTotal > 0 ? Math.round((tasksCompleted / tasksTotal) * 100) : 0;

  // 生成成就列表
  const achievements: string[] = [];
  if (streakDays >= 7) achievements.push(`🔥 连续学习 ${streakDays} 天`);
  if (cardsReviewed >= 10) achievements.push(`📚 高效复习 ${cardsReviewed} 张卡片`);
  if (notesCreated >= 3) achievements.push(`✍️ 今日创建 ${notesCreated} 篇笔记`);
  if (cardsMastered >= 3) achievements.push(`🎯 掌握 ${cardsMastered} 个新知识点`);
  if (completionRate >= 80) achievements.push(`✅ 任务完成率 ${completionRate}%`);
  if (timeSpent >= 60) achievements.push(`⏰ 学习时长 ${timeSpent} 分钟`);

  // 生成的改进点
  const improvements: string[] = [];
  if (cardsReviewed < 5 && dueCardsCount > 0) {
    improvements.push('卡片复习数量偏少，建议增加复习频次');
  }
  if (notesCreated === 0) {
    improvements.push('今日未创建笔记，可以通过笔记整理来加深理解');
  }
  if (completionRate < 50) {
    improvements.push('任务完成率偏低，可能是任务设置过于繁重，考虑精简');
  }
  if (timeSpent < 30) {
    improvements.push('学习时间偏短，建议每天至少保证 30 分钟的专注学习');
  }

  // 如果没有明显改进点，给出通用建议
  if (improvements.length === 0 && achievements.length >= 2) {
    improvements.push('保持当前学习节奏，注意适时休息避免疲劳');
  }

  // 明日重点
  let tomorrowFocus = '继续巩固已学内容，保持学习节奏';
  if (cardsMastered > cardsReviewed * 0.5) {
    tomorrowFocus = '加强新学内容的复习，减少遗忘';
  } else if (notesCreated > 5) {
    tomorrowFocus = '整理本周笔记，建立知识体系';
  }

  // 鼓励消息
  let encouragingMessage = '';
  if (achievements.length >= 3) {
    encouragingMessage = '太棒了！今天的收获很丰富！记得给自己一个小奖励 🎉';
  } else if (improvements.length <= 1) {
    encouragingMessage = '今天表现不错，明天继续保持！';
  } else {
    encouragingMessage = '每天改进一点点，你就在变强的路上 💪';
  }

  // 总结
  const summary = cardsReviewed > 0
    ? `今日复习了 ${cardsReviewed} 张卡片，学习了 ${notesCreated} 个新知识，用时 ${timeSpent} 分钟`
    : `今日主要进行知识积累，创建了 ${notesCreated} 篇笔记`;

  return {
    date,
    summary,
    achievements: achievements.length > 0 ? achievements : ['今日完成基础学习任务'],
    improvements: improvements.length > 0 ? improvements : ['今天表现良好，继续保持'],
    tomorrowFocus,
    encouragingMessage,
  };
}

// 临时变量，用于复盘报告计算
const dueCardsCount = 0;

/**
 * 生成智能提醒
 */
export function generateSmartReminder(
  currentPhase: LearningPhase,
  todayStatus: DailyLearningStatus,
  hasOverdueCards: boolean
): SmartReminder | null {
  const { cardsReviewed, tasksCompleted, tasksTotal } = todayStatus;
  const completionRate = tasksTotal > 0 ? Math.round((tasksCompleted / tasksTotal) * 100) : 0;

  switch (currentPhase) {
    case 'studying':
      if (cardsReviewed === 0) {
        return {
          type: 'review',
          title: '📝 复习提醒',
          message: '学完新知识后，趁热打铁复习一下之前的卡片吧！',
          actionLabel: '去复习',
          actionRoute: '/learning-flow/cards/review',
          priority: 'medium',
        };
      }
      if (completionRate >= 50 && completionRate < 80) {
        return {
          type: 'motivation',
          title: '💪 进度不错',
          message: `今日任务已完成 ${completionRate}%，再坚持一下就完成了！`,
          actionLabel: '继续加油',
          priority: 'low',
        };
      }
      break;

    case 'reviewing':
      if (hasOverdueCards) {
        return {
          type: 'review',
          title: '⏰ 有卡片待复习',
          message: '有些卡片已经到期了，及时复习效果更好哦！',
          actionLabel: '立即复习',
          actionRoute: '/learning-flow/cards/review',
          priority: 'high',
        };
      }
      break;

    case 'reflecting':
      return {
        type: 'motivation',
        title: '🌙 今日复盘',
        message: '花几分钟回顾今天的收获，让学习更有效率！',
        actionLabel: '开始复盘',
        actionRoute: '/learning-flow/check-in',
        priority: 'medium',
      };
  }

  return null;
}

/**
 * 生成学习洞察
 */
export function generateLearningInsights(
  recentStatus: DailyLearningStatus[],
  streakDays: number
): LearningInsight[] {
  const insights: LearningInsight[] = [];

  if (recentStatus.length < 3) {
    return [{
      type: 'suggestion',
      title: '开始记录学习',
      description: '每天使用学习功能，让我更好地帮助你',
      evidence: '需要至少 3 天的数据来生成洞察',
      actionableSteps: ['每天完成学习打卡', '复习到期卡片', '创建新的笔记'],
    }];
  }

  // 计算平均每日复习卡片数
  const avgCardsReviewed = recentStatus.reduce((sum, s) => sum + s.cardsReviewed, 0) / recentStatus.length;

  // 计算任务完成率趋势
  const completionRates = recentStatus.map(s =>
    s.tasksTotal > 0 ? s.tasksCompleted / s.tasksTotal : 0
  );
  const isImproving = completionRates[completionRates.length - 1] > completionRates[0];

  // 找出薄弱环节
  const lowReviewDays = recentStatus.filter(s => s.cardsReviewed < 5).length;
  if (lowReviewDays >= recentStatus.length * 0.5) {
    insights.push({
      type: 'weakness',
      title: '复习频率偏低',
      description: '你的复习频率低于推荐值，可能导致知识遗忘',
      evidence: `过去 ${recentStatus.length} 天中，有 ${lowReviewDays} 天复习卡片不足 5 张`,
      actionableSteps: [
        '设置每日复习提醒',
        '将复习卡片作为每天第一个任务',
        '使用间隔重复提高效率',
      ],
    });
  }

  // 发现优势
  if (avgCardsReviewed >= 10) {
    insights.push({
      type: 'strength',
      title: '复习习惯良好',
      description: '你保持着较高的复习频率，这对长期记忆很有帮助',
      evidence: `平均每天复习 ${Math.round(avgCardsReviewed)} 张卡片`,
      actionableSteps: [
        '继续保持这个节奏',
        '可以适当增加新知识的学习',
      ],
    });
  }

  // 发现模式
  if (isImproving) {
    insights.push({
      type: 'pattern',
      title: '学习效率在提升',
      description: '你的任务完成率呈上升趋势，学习状态越来越好',
      evidence: '最近任务完成率相比早期有所提高',
      actionableSteps: [
        '总结最近做对了什么',
        '将好习惯延续到明天',
      ],
    });
  }

  // 连续学习洞察
  if (streakDays >= 7) {
    insights.push({
      type: 'strength',
      title: '持续学习能力强',
      description: `已经连续学习 ${streakDays} 天，这是非常难得的！`,
      evidence: `连续学习 ${streakDays} 天`,
      actionableSteps: [
        '给自己一个小奖励',
        '分享你的成果给朋友',
      ],
    });
  }

  // 确保至少有一个建议
  if (insights.length === 0) {
    insights.push({
      type: 'suggestion',
      title: '建议均衡发展',
      description: '尝试在复习、笔记、复盘等方面都投入一些时间',
      evidence: '你的学习数据比较均衡',
      actionableSteps: [
        '每天复习 5-10 张卡片',
        '创建 1-2 篇笔记',
        '进行简短的每日复盘',
      ],
    });
  }

  return insights.slice(0, 3); // 最多返回3个洞察
}

/**
 * 评估学习健康度
 */
export function assessLearningHealth(
  notesCount: number,
  cardCount: number,
  dueCount: number,
  streakDays: number,
  todayReviewCount: number
): {
  score: number; // 0-100
  status: 'excellent' | 'good' | 'warning' | 'danger';
  message: string;
} {
  let score = 70; // 基础分

  // 连续学习加分
  if (streakDays >= 7) score += 15;
  else if (streakDays >= 3) score += 8;
  else if (streakDays === 0) score -= 10;

  // 卡片复习加分/减分
  if (todayReviewCount >= 10) score += 10;
  else if (todayReviewCount >= 5) score += 5;
  else if (todayReviewCount === 0 && dueCount > 0) score -= 15;

  // 待复习卡片惩罚
  if (dueCount > 20) score -= 20;
  else if (dueCount > 10) score -= 10;
  else if (dueCount === 0) score += 5;

  // 知识积累
  if (cardCount >= 50) score += 10;
  else if (cardCount >= 20) score += 5;
  else if (cardCount < 5 && notesCount > 0) score -= 5;

  // 确保分数在 0-100 范围内
  score = Math.max(0, Math.min(100, score));

  // 判断状态
  let status: 'excellent' | 'good' | 'warning' | 'danger';
  let message: string;

  if (score >= 85) {
    status = 'excellent';
    message = '🌟 学习状态极佳！保持下去！';
  } else if (score >= 70) {
    status = 'good';
    message = '👍 学习状态良好，可以更好！';
  } else if (score >= 50) {
    status = 'warning';
    message = '⚠️ 学习状态需要关注，别让问题积累！';
  } else {
    status = 'danger';
    message = '🚨 学习状态告急，需要立即行动！';
  }

  return { score, status, message };
}

/**
 * 智能生成下一步行动建议
 */
export function suggestNextAction(
  currentPhase: LearningPhase,
  todayStatus: DailyLearningStatus,
  dueCardsCount: number,
  recentNotesCount: number
): {
  action: string;
  route: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
} {
  // 高优先级：待复习卡片
  if (dueCardsCount > 0) {
    return {
      action: `复习 ${dueCardsCount} 张到期卡片`,
      route: '/learning-flow/cards/review',
      priority: 'high',
      reason: '卡片到期不复习会逐渐遗忘',
    };
  }

  // 有新笔记待转化
  if (recentNotesCount > 0) {
    return {
      action: '将笔记转化为知识卡片',
      route: '/learning-flow/notes',
      priority: 'medium',
      reason: '笔记转化为卡片后更便于复习',
    };
  }

  // 任务完成率低
  const completionRate = todayStatus.tasksTotal > 0
    ? todayStatus.tasksCompleted / todayStatus.tasksTotal
    : 1;
  if (completionRate < 0.5) {
    return {
      action: '继续完成今日任务',
      route: '/learning-flow',
      priority: 'medium',
      reason: '完成任务能带来成就感',
    };
  }

  // 默认建议
  return {
    action: '开始今日学习',
    route: '/learning-flow',
    priority: 'low',
    reason: '保持学习节奏很重要',
  };
}
