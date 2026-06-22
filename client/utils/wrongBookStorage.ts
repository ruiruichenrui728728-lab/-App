import { StorageAdapter } from './storageAdapter';

// ==================== 类型定义 ====================

export interface WrongQuestion {
  id: string;
  /** 题目内容 */
  question: string;
  /** 我的答案 */
  myAnswer: string;
  /** 正确答案 */
  correctAnswer: string;
  /** 所属学科 */
  subject: string;
  /** 涉及的知识点 */
  knowledgePoints: string[];
  /** 错误类型/易错点 */
  mistakeType: string;
  /** 添加时间 */
  createdAt: string;
  /** 是否已掌握 */
  mastered: boolean;
  /** 复习次数 */
  reviewCount: number;
  /** 上次复习时间 */
  lastReviewAt: string | null;
  /** 来源批次ID */
  batchId: string;
}

export interface WrongQuestionBatch {
  id: string;
  /** 批次标题 */
  title: string;
  /** 创建时间 */
  createdAt: string;
  /** AI 分析总结 */
  aiSummary: {
    /** 整体知识点梳理 */
    knowledgePoints: string[];
    /** 常见易错点 */
    commonMistakes: string[];
    /** 学科 */
    subject: string;
    /** 建议 */
    suggestions: string;
  } | null;
  /** 包含的题目ID列表 */
  questionIds: string[];
}

const BATCHES_KEY = '@wrong_question_batches';
const QUESTIONS_KEY = '@wrong_questions';

// ==================== 存储操作 ====================

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

export const WrongBookStorage = {
  // ==================== 批次管理 ====================

  async getBatches(): Promise<WrongQuestionBatch[]> {
    const data = await StorageAdapter.getItem(BATCHES_KEY);
    return data ? JSON.parse(data) : [];
  },

  async getBatch(id: string): Promise<WrongQuestionBatch | null> {
    const batches = await this.getBatches();
    return batches.find(b => b.id === id) || null;
  },

  async createBatch(title: string, aiSummary: WrongQuestionBatch['aiSummary']): Promise<WrongQuestionBatch> {
    const batch: WrongQuestionBatch = {
      id: generateId(),
      title,
      createdAt: new Date().toISOString(),
      aiSummary,
      questionIds: [],
    };
    const batches = await this.getBatches();
    batches.unshift(batch);
    await StorageAdapter.setItem(BATCHES_KEY, JSON.stringify(batches));
    return batch;
  },

  async updateBatch(id: string, updates: Partial<WrongQuestionBatch>): Promise<void> {
    const batches = await this.getBatches();
    const index = batches.findIndex(b => b.id === id);
    if (index !== -1) {
      batches[index] = { ...batches[index], ...updates };
      await StorageAdapter.setItem(BATCHES_KEY, JSON.stringify(batches));
    }
  },

  async deleteBatch(id: string): Promise<void> {
    const batches = await this.getBatches();
    const filtered = batches.filter(b => b.id !== id);
    await StorageAdapter.setItem(BATCHES_KEY, JSON.stringify(filtered));
    // 同时删除该批次下的所有题目
    const questions = await this.getQuestions();
    const remaining = questions.filter(q => q.batchId !== id);
    await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify(remaining));
  },

  // ==================== 题目管理 ====================

  async getQuestions(): Promise<WrongQuestion[]> {
    const data = await StorageAdapter.getItem(QUESTIONS_KEY);
    return data ? JSON.parse(data) : [];
  },

  async getQuestionsByBatch(batchId: string): Promise<WrongQuestion[]> {
    const questions = await this.getQuestions();
    return questions.filter(q => q.batchId === batchId);
  },

  async getQuestionsBySubject(subject: string): Promise<WrongQuestion[]> {
    const questions = await this.getQuestions();
    return questions.filter(q => q.subject === subject);
  },

  async addQuestion(
    question: Omit<WrongQuestion, 'id' | 'createdAt' | 'mastered' | 'reviewCount' | 'lastReviewAt'>,
  ): Promise<WrongQuestion> {
    const newQuestion: WrongQuestion = {
      ...question,
      id: generateId(),
      createdAt: new Date().toISOString(),
      mastered: false,
      reviewCount: 0,
      lastReviewAt: null,
    };
    const questions = await this.getQuestions();
    questions.unshift(newQuestion);
    await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify(questions));

    // 更新批次的 questionIds
    const batches = await this.getBatches();
    const batchIndex = batches.findIndex(b => b.id === question.batchId);
    if (batchIndex !== -1) {
      batches[batchIndex].questionIds.push(newQuestion.id);
      await StorageAdapter.setItem(BATCHES_KEY, JSON.stringify(batches));
    }

    return newQuestion;
  },

  async addQuestions(
    questions: Omit<WrongQuestion, 'id' | 'createdAt' | 'mastered' | 'reviewCount' | 'lastReviewAt'>[],
  ): Promise<WrongQuestion[]> {
    const newQuestions: WrongQuestion[] = questions.map(q => ({
      ...q,
      id: generateId(),
      createdAt: new Date().toISOString(),
      mastered: false,
      reviewCount: 0,
      lastReviewAt: null,
    }));

    const existing = await this.getQuestions();
    await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify([...newQuestions, ...existing]));

    // 更新批次
    if (questions.length > 0) {
      const batchId = questions[0].batchId;
      const batches = await this.getBatches();
      const batchIndex = batches.findIndex(b => b.id === batchId);
      if (batchIndex !== -1) {
        batches[batchIndex].questionIds.push(...newQuestions.map(q => q.id));
        await StorageAdapter.setItem(BATCHES_KEY, JSON.stringify(batches));
      }
    }

    return newQuestions;
  },

  async updateQuestion(id: string, updates: Partial<WrongQuestion>): Promise<void> {
    const questions = await this.getQuestions();
    const index = questions.findIndex(q => q.id === id);
    if (index !== -1) {
      questions[index] = { ...questions[index], ...updates };
      await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify(questions));
    }
  },

  async deleteQuestion(id: string): Promise<void> {
    const questions = await this.getQuestions();
    const question = questions.find(q => q.id === id);
    const filtered = questions.filter(q => q.id !== id);
    await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify(filtered));

    // 从批次中移除
    if (question) {
      const batches = await this.getBatches();
      const batchIndex = batches.findIndex(b => b.id === question.batchId);
      if (batchIndex !== -1) {
        batches[batchIndex].questionIds = batches[batchIndex].questionIds.filter(qid => qid !== id);
        await StorageAdapter.setItem(BATCHES_KEY, JSON.stringify(batches));
      }
    }
  },

  async toggleMastered(id: string): Promise<boolean> {
    const questions = await this.getQuestions();
    const index = questions.findIndex(q => q.id === id);
    if (index !== -1) {
      questions[index].mastered = !questions[index].mastered;
      await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify(questions));
      return questions[index].mastered;
    }
    return false;
  },

  async markReviewed(id: string): Promise<void> {
    const questions = await this.getQuestions();
    const index = questions.findIndex(q => q.id === id);
    if (index !== -1) {
      questions[index].reviewCount += 1;
      questions[index].lastReviewAt = new Date().toISOString();
      await StorageAdapter.setItem(QUESTIONS_KEY, JSON.stringify(questions));
    }
  },

  // ==================== 统计 ====================

  async getStats() {
    const [batches, questions] = await Promise.all([
      this.getBatches(),
      this.getQuestions(),
    ]);

    const totalQuestions = questions.length;
    const masteredQuestions = questions.filter(q => q.mastered).length;
    const masteryRate = totalQuestions > 0 ? Math.round((masteredQuestions / totalQuestions) * 100) : 0;

    // 按学科统计
    const subjectStats: Record<string, { total: number; mastered: number }> = {};
    questions.forEach(q => {
      if (!subjectStats[q.subject]) {
        subjectStats[q.subject] = { total: 0, mastered: 0 };
      }
      subjectStats[q.subject].total += 1;
      if (q.mastered) {
        subjectStats[q.subject].mastered += 1;
      }
    });

    // 按知识点统计
    const knowledgePointCounts: Record<string, number> = {};
    questions.forEach(q => {
      q.knowledgePoints.forEach(kp => {
        knowledgePointCounts[kp] = (knowledgePointCounts[kp] || 0) + 1;
      });
    });

    // 按易错点统计
    const mistakeCounts: Record<string, number> = {};
    questions.forEach(q => {
      if (q.mistakeType) {
        mistakeCounts[q.mistakeType] = (mistakeCounts[q.mistakeType] || 0) + 1;
      }
    });

    return {
      totalBatches: batches.length,
      totalQuestions,
      masteredQuestions,
      masteryRate,
      subjectStats,
      knowledgePointCounts,
      mistakeCounts,
    };
  },

  // ==================== 搜索 ====================

  async searchQuestions(keyword: string): Promise<WrongQuestion[]> {
    const questions = await this.getQuestions();
    const lower = keyword.toLowerCase();
    return questions.filter(
      q =>
        q.question.toLowerCase().includes(lower) ||
        q.subject.toLowerCase().includes(lower) ||
        q.knowledgePoints.some(kp => kp.toLowerCase().includes(lower)) ||
        q.mistakeType.toLowerCase().includes(lower),
    );
  },
};
