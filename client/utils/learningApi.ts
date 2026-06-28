/**
 * 全链路学习流 - API 服务
 * 连接后端学习流模块 API
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildNoteToCardPlan } from './aiAgent';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
const TOKEN_KEY = 'auth_token';
const LOCAL_NOTES_KEY = '@learning_flow_notes';
const LOCAL_CARDS_KEY = '@learning_flow_cards';

// ==================== 类型定义 ====================

// 笔记类型
export interface Note {
  id: number;
  user_id: number;
  title: string;
  content: string;
  source_type: string;
  source_url?: string;
  summary?: string;
  keywords: string[];
  is_processed: boolean;
  created_at: string;
  updated_at: string;
}

// 知识卡片类型
export interface KnowledgeCard {
  id: number;
  note_id: number;
  user_id: number;
  title: string;
  content: string;
  difficulty: number;
  category?: string;
  keywords: string[];
  review_count: number;
  last_review_at?: string;
  next_review_at?: string;
  created_at: string;
  is_due: boolean;
}

// 错题类型
export interface WrongQuestion {
  id: number;
  user_id: number;
  card_id?: number;
  note_id?: number;
  question: string;
  answer: string;
  wrong_answer?: string;
  reason?: string;
  category?: string;
  times_reviewed: number;
  mastered: boolean;
  last_reviewed_at?: string;
  next_review_at?: string;
  created_at: string;
}

// 打卡类型
export interface CheckIn {
  id: number;
  user_id: number;
  date: string;
  cards_reviewed: number;
  questions_solved: number;
  time_spent: number;
  notes_count: number;
  new_cards_added: number;
  streak_days: number;
  status: string;
  created_at: string;
}

// 打卡统计
export interface CheckInStats {
  total_days: number;
  current_streak: number;
  longest_streak: number;
  this_week_days: number;
  this_month_days: number;
  total_cards_reviewed: number;
  total_questions_solved: number;
}

// 复习计划
export interface ReviewPlan {
  id: number;
  user_id: number;
  date: string;
  cards_to_review: number[];
  questions_to_review: number[];
  cards_completed: number;
  questions_completed: number;
  status: string;
  progress: number;
  total_items: number;
  completed_items: number;
  started_at?: string;
  completed_at?: string;
}

// 学习概览
export interface LearningOverview {
  today_plan?: ReviewPlan;
  today_check_in?: CheckIn;
  cards_to_review_today: number;
  questions_to_review_today: number;
  streak_days: number;
  total_cards: number;
  total_wrong_questions: number;
  mastery_rate: number;
  motivational_message?: string;
}

// ==================== API 请求辅助函数 ====================

async function getAuthToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAuthToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  
  // 设置 60 秒超时
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);
  
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: '请求失败' }));
      throw new Error(error.detail || '请求失败');
    }
    
    return response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

async function readLocalItem<T>(key: string, fallback: T): Promise<T> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeLocalItem<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

async function getLocalNotes(): Promise<Note[]> {
  return readLocalItem<Note[]>(LOCAL_NOTES_KEY, []);
}

async function saveLocalNotes(notes: Note[]): Promise<void> {
  await writeLocalItem(LOCAL_NOTES_KEY, notes);
}

async function getLocalCards(): Promise<KnowledgeCard[]> {
  return readLocalItem<KnowledgeCard[]>(LOCAL_CARDS_KEY, []);
}

async function saveLocalCards(cards: KnowledgeCard[]): Promise<void> {
  await writeLocalItem(LOCAL_CARDS_KEY, cards);
}

function createLocalNoteId(): number {
  return Date.now();
}

function createLocalCardId(): number {
  return Date.now() + Math.floor(Math.random() * 1000);
}

function buildLocalAnalysis(title: string, content: string) {
  const plan = buildNoteToCardPlan(title, content);
  return {
    summary: plan.summary,
    knowledge_points: plan.cards.map((card) => ({ title: card.title, content: card.content })),
    keywords: plan.keywords,
    questions: [],
    cards_count: plan.cards.length,
  };
}

function buildLocalCard(note: Note, cardPlan: { title: string; content: string; difficulty: number; keywords: string[] }, index: number): KnowledgeCard {
  return {
    id: createLocalCardId() + index,
    note_id: note.id,
    user_id: note.user_id || 1,
    title: cardPlan.title,
    content: cardPlan.content,
    difficulty: cardPlan.difficulty,
    category: 'ai-generated',
    keywords: cardPlan.keywords,
    review_count: 0,
    created_at: new Date().toISOString(),
    is_due: true,
  };
}

// ==================== 笔记 API ====================

export const NotesApi = {
  // 获取笔记列表
  async getList(skip = 0, limit = 20, isProcessed?: boolean): Promise<Note[]> {
    let url = `/api/v1/notes?skip=${skip}&limit=${limit}`;
    if (isProcessed !== undefined) {
      url += `&is_processed=${isProcessed}`;
    }

    try {
      return await apiRequest<Note[]>(url);
    } catch {
      const notes = await getLocalNotes();
      const filtered = isProcessed === undefined ? notes : notes.filter((item) => item.is_processed === isProcessed);
      return filtered.slice(skip, skip + limit);
    }
  },
  
  // 获取笔记详情
  async getById(id: number): Promise<Note> {
    return apiRequest<Note>(`/api/v1/notes/${id}`);
  },
  
  // 创建笔记
  async create(data: { title: string; content: string; source_type?: string }): Promise<Note> {
    try {
      return await apiRequest<Note>('/api/v1/notes', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      const note: Note = {
        id: createLocalNoteId(),
        user_id: 1,
        title: data.title,
        content: data.content,
        source_type: data.source_type || 'manual',
        keywords: [],
        is_processed: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const notes = await getLocalNotes();
      await saveLocalNotes([note, ...notes]);
      return note;
    }
  },
  
  // 更新笔记
  async update(id: number, data: { title?: string; content?: string }): Promise<Note> {
    return apiRequest<Note>(`/api/v1/notes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  
  // 删除笔记
  async delete(id: number): Promise<void> {
    return apiRequest<void>(`/api/v1/notes/${id}`, { method: 'DELETE' });
  },
  
  // AI 分析笔记
  async analyze(id: number): Promise<{
    summary: string;
    knowledge_points: any[];
    keywords: string[];
    questions: any[];
    cards_count: number;
  }> {
    try {
      return await apiRequest(`/api/v1/notes/${id}/analyze`, { method: 'POST' });
    } catch {
      const notes = await getLocalNotes();
      const note = notes.find((item) => item.id === id);
      if (!note) {
        throw new Error('找不到对应笔记');
      }

      const analysis = buildLocalAnalysis(note.title, note.content);
      const existingCards = await getLocalCards();
      const cards = existingCards.filter((card) => card.note_id === id);
      if (cards.length === 0) {
        const planCards = buildNoteToCardPlan(note.title, note.content).cards;
        const generatedCards = planCards.map((cardPlan, index) => buildLocalCard(note, cardPlan, index));
        await saveLocalCards([...generatedCards, ...existingCards]);
      }

      note.is_processed = true;
      note.summary = analysis.summary;
      note.keywords = analysis.keywords;
      note.updated_at = new Date().toISOString();
      await saveLocalNotes(notes.map((item) => (item.id === id ? note : item)));

      return analysis;
    }
  },

  // 创建笔记 + 自动 AI 分析（一键操作）
  async createAndAnalyze(data: { title: string; content: string; source_type?: string }): Promise<{
    note: Note;
    analysis: {
      summary: string;
      knowledge_points: any[];
      keywords: string[];
      questions: any[];
      cards_count: number;
    };
    message: string;
  }> {
    try {
      return await apiRequest('/api/v1/notes/create-and-analyze', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      const note = await NotesApi.create(data);
      const analysis = await NotesApi.analyze(note.id);
      return {
        note,
        analysis,
        message: '已完成本地智能分析并自动生成知识卡片。',
      };
    }
  },
};

// ==================== 知识卡片 API ====================

export const CardsApi = {
  // 获取卡片列表
  async getList(skip = 0, limit = 20, category?: string, difficulty?: number): Promise<KnowledgeCard[]> {
    let url = `/api/v1/cards?skip=${skip}&limit=${limit}`;
    if (category) url += `&category=${category}`;
    if (difficulty) url += `&difficulty=${difficulty}`;

    try {
      return await apiRequest<KnowledgeCard[]>(url);
    } catch {
      const cards = await getLocalCards();
      const filtered = cards.filter((card) => {
        if (category && card.category !== category) return false;
        if (difficulty && card.difficulty !== difficulty) return false;
        return true;
      });
      return filtered.slice(skip, skip + limit);
    }
  },
  
  // 获取今日待复习卡片
  async getTodayCards(): Promise<KnowledgeCard[]> {
    try {
      return await apiRequest<KnowledgeCard[]>('/api/v1/cards/today');
    } catch {
      const cards = await getLocalCards();
      return cards.filter((card) => card.is_due);
    }
  },
  
  // 获取待复习数量
  async getDueCount(): Promise<{ count: number }> {
    return apiRequest<{ count: number }>('/api/v1/cards/due-count');
  },
  
  // 获取卡片详情
  async getById(id: number): Promise<KnowledgeCard> {
    return apiRequest<KnowledgeCard>(`/api/v1/cards/${id}`);
  },
  
  // 创建卡片
  async create(data: {
    note_id: number;
    title: string;
    content: string;
    difficulty?: number;
    category?: string;
    keywords?: string[];
  }): Promise<KnowledgeCard> {
    try {
      return await apiRequest<KnowledgeCard>('/api/v1/cards', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      const card: KnowledgeCard = {
        id: createLocalCardId(),
        note_id: data.note_id,
        user_id: 1,
        title: data.title,
        content: data.content,
        difficulty: data.difficulty || 2,
        category: data.category,
        keywords: data.keywords || [],
        review_count: 0,
        created_at: new Date().toISOString(),
        is_due: true,
      };

      const cards = await getLocalCards();
      await saveLocalCards([card, ...cards]);
      return card;
    }
  },
  
  // 提交复习结果
  async submitReview(
    cardId: number,
    result: 'again' | 'hard' | 'good' | 'easy',
    timeSpent = 0
  ): Promise<{
    card_id: number;
    next_review_at: string;
    interval_days: number;
    message: string;
  }> {
    try {
      return await apiRequest(`/api/v1/cards/${cardId}/review?time_spent=${timeSpent}`, {
        method: 'POST',
        body: JSON.stringify({ result }),
      });
    } catch {
      const cards = await getLocalCards();
      const nextCard = cards.find((card) => card.id === cardId);
      if (!nextCard) {
        throw new Error('找不到卡片');
      }
      nextCard.review_count += 1;
      nextCard.last_review_at = new Date().toISOString();
      nextCard.next_review_at = new Date(Date.now() + 86400000).toISOString();
      nextCard.is_due = false;
      await saveLocalCards(cards.map((card) => (card.id === cardId ? nextCard : card)));
      return {
        card_id: cardId,
        next_review_at: nextCard.next_review_at,
        interval_days: 1,
        message: '本地复习记录已更新。',
      };
    }
  },
  
  // 删除卡片
  async delete(id: number): Promise<void> {
    try {
      await apiRequest<void>(`/api/v1/cards/${id}`, { method: 'DELETE' });
    } catch {
      const cards = await getLocalCards();
      await saveLocalCards(cards.filter((card) => card.id !== id));
    }
  },
  
  // 获取卡片统计
  async getStats(): Promise<{
    total: number;
    mastered: number;
    due_today: number;
    mastery_rate: number;
    avg_difficulty: number;
  }> {
    return apiRequest('/api/v1/cards/stats/summary');
  },

  // 从会议记录生成知识卡片
  async generateFromMeeting(meetingId: number): Promise<{
    success: boolean;
    message: string;
    cards: KnowledgeCard[];
  }> {
    return apiRequest('/api/v1/cards/generate-from-meeting', {
      method: 'POST',
      body: JSON.stringify({ meeting_id: meetingId }),
    });
  },
};

// ==================== 错题本 API ====================

export const WrongQuestionsApi = {
  // 获取错题列表
  async getList(skip = 0, limit = 20, category?: string, mastered?: boolean): Promise<WrongQuestion[]> {
    let url = `/api/v1/wrong-questions?skip=${skip}&limit=${limit}`;
    if (category) url += `&category=${category}`;
    if (mastered !== undefined) url += `&mastered=${mastered}`;
    return apiRequest<WrongQuestion[]>(url);
  },
  
  // 获取今日待复习错题
  async getTodayQuestions(): Promise<WrongQuestion[]> {
    return apiRequest<WrongQuestion[]>('/api/v1/wrong-questions/today');
  },
  
  // 获取待复习数量
  async getDueCount(): Promise<{ count: number }> {
    return apiRequest<{ count: number }>('/api/v1/wrong-questions/due-count');
  },
  
  // 获取错题详情
  async getById(id: number): Promise<WrongQuestion> {
    return apiRequest<WrongQuestion>(`/api/v1/wrong-questions/${id}`);
  },
  
  // 创建错题
  async create(data: {
    question: string;
    answer: string;
    wrong_answer?: string;
    reason?: string;
    category?: string;
    card_id?: number;
    note_id?: number;
  }): Promise<WrongQuestion> {
    return apiRequest<WrongQuestion>('/api/v1/wrong-questions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  
  // 复习错题
  async submitReview(
    questionId: number,
    wasCorrect: boolean,
    confidence?: number
  ): Promise<{
    question_id: number;
    was_correct: boolean;
    next_review_at: string;
    times_reviewed: number;
    mastered: boolean;
    message: string;
  }> {
    return apiRequest(`/api/v1/wrong-questions/${questionId}/review`, {
      method: 'POST',
      body: JSON.stringify({ was_correct: wasCorrect, confidence }),
    });
  },
  
  // 删除错题
  async delete(id: number): Promise<void> {
    return apiRequest<void>(`/api/v1/wrong-questions/${id}`, { method: 'DELETE' });
  },
  
  // 获取错题统计
  async getStats(): Promise<{
    total: number;
    mastered: number;
    due_today: number;
    mastery_rate: number;
  }> {
    return apiRequest('/api/v1/wrong-questions/stats/summary');
  },
};

// ==================== 打卡 API ====================

export const CheckInApi = {
  // 今日打卡
  async checkIn(data?: {
    cards_reviewed?: number;
    questions_solved?: number;
    time_spent?: number;
    notes_count?: number;
    new_cards_added?: number;
  }): Promise<CheckIn> {
    return apiRequest<CheckIn>('/api/v1/check-in', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },
  
  // 获取今日打卡状态
  async getTodayStatus(): Promise<CheckIn | null> {
    return apiRequest<CheckIn | null>('/api/v1/check-in/today');
  },
  
  // 获取打卡统计
  async getStats(): Promise<CheckInStats> {
    return apiRequest<CheckInStats>('/api/v1/check-in/stats');
  },
  
  // 获取打卡历史
  async getHistory(days = 30): Promise<CheckIn[]> {
    return apiRequest<CheckIn[]>(`/api/v1/check-in/history?days=${days}`);
  },
  
  // 获取打卡日历
  async getCalendar(year: number, month: number): Promise<{
    year: number;
    month: number;
    checked_days: number[];
    daily_details: Record<number, {
      cards_reviewed: number;
      questions_solved: number;
      time_spent: number;
      notes_count: number;
      new_cards_added: number;
      streak_days: number;
    }>;
    total_days: number;
  }> {
    return apiRequest(`/api/v1/check-in/calendar?year=${year}&month=${month}`);
  },
};

// ==================== 复习计划 API ====================

export const PlansApi = {
  // 获取今日计划概览
  async getTodayPlan(): Promise<{
    date: string;
    total_cards: number;
    total_questions: number;
    plan?: ReviewPlan;
    check_in?: CheckIn;
    motivational_message: string;
  }> {
    try {
      return await apiRequest('/api/v1/plans/today');
    } catch {
      const cards = await getLocalCards();
      const dueCount = cards.filter((card) => card.is_due).length;
      const date = new Date().toISOString().split('T')[0];
      return {
        date,
        total_cards: cards.length,
        total_questions: 0,
        plan: {
          id: 1,
          user_id: 1,
          date,
          cards_to_review: cards.map((card) => card.id),
          questions_to_review: [],
          cards_completed: 0,
          questions_completed: 0,
          status: 'active',
          progress: Math.max(0, Math.round(((cards.length - dueCount) / Math.max(cards.length, 1)) * 100)),
          total_items: Math.max(cards.length, 1),
          completed_items: Math.max(cards.length - dueCount, 0),
          started_at: new Date().toISOString(),
        },
        check_in: undefined,
        motivational_message: dueCount > 0 ? `今日建议优先复习 ${dueCount} 张卡片。` : '你的计划已完成，继续保持节奏。',
      };
    }
  },
  
  // 获取本周计划
  async getWeekPlan(): Promise<{
    week_start: string;
    plans: Array<{
      date: string;
      day_name: string;
      is_today: boolean;
      status: string;
      cards_count: number;
      questions_count: number;
    }>;
  }> {
    return apiRequest('/api/v1/plans/week');
  },
  
  // 生成今日计划
  async generatePlan(): Promise<ReviewPlan> {
    try {
      return await apiRequest<ReviewPlan>('/api/v1/plans/generate', { method: 'POST' });
    } catch {
      const cards = await getLocalCards();
      return {
        id: Date.now(),
        user_id: 1,
        date: new Date().toISOString().split('T')[0],
        cards_to_review: cards.map((card) => card.id),
        questions_to_review: [],
        cards_completed: 0,
        questions_completed: 0,
        status: 'active',
        progress: 0,
        total_items: Math.max(cards.length, 1),
        completed_items: 0,
      };
    }
  },
  
  // 开始执行计划
  async startPlan(planId: number): Promise<ReviewPlan> {
    return apiRequest<ReviewPlan>(`/api/v1/plans/${planId}/start`, { method: 'PUT' });
  },
  
  // 完成复习计划
  async completePlan(
    planId: number,
    cardsCompleted = 0,
    questionsCompleted = 0
  ): Promise<ReviewPlan> {
    return apiRequest<ReviewPlan>(
      `/api/v1/plans/${planId}/complete?cards_completed=${cardsCompleted}&questions_completed=${questionsCompleted}`,
      { method: 'PUT' }
    );
  },
  
  // 获取计划详情
  async getPlanDetail(planId: number): Promise<ReviewPlan & { cards: KnowledgeCard[]; questions: WrongQuestion[] }> {
    return apiRequest(`/api/v1/plans/${planId}`);
  },
};

// ==================== 学习概览 API ====================

export const LearningApi = {
  // 获取学习概览
  async getOverview(): Promise<LearningOverview> {
    try {
      return await apiRequest<LearningOverview>('/api/v1/learning/overview');
    } catch {
      const notes = await getLocalNotes();
      const cards = await getLocalCards();
      const dueCards = cards.filter((card) => card.is_due);
      const masteryRate = cards.length > 0 ? Math.round(((cards.length - dueCards.length) / cards.length) * 100) : 0;
      return {
        cards_to_review_today: dueCards.length,
        questions_to_review_today: 0,
        streak_days: 0,
        total_cards: cards.length,
        total_wrong_questions: 0,
        mastery_rate: masteryRate,
        motivational_message: `你当前已经整理了 ${notes.length} 篇笔记，继续把知识卡片串起来。`,
      };
    }
  },
  
  // 获取本周统计
  async getWeeklyStats(): Promise<{
    week_start: string;
    week_end: string;
    daily_data: Array<{
      date: string;
      day_name: string;
      is_today: boolean;
      is_past: boolean;
      cards_reviewed: number;
      questions_solved: number;
      time_spent: number;
      notes_created: number;
      new_cards: number;
      streak_days: number;
    }>;
  }> {
    return apiRequest('/api/v1/learning/stats/weekly');
  },
  
  // 获取总体统计
  async getStatsSummary(): Promise<{
    notes: { total: number; processed: number; processing_rate: number };
    cards: { total: number; mastered: number; total_reviews: number; mastery_rate: number };
    wrong_questions: { total: number; mastered: number; mastery_rate: number };
    check_ins: { total_days: number; longest_streak: number; total_time_minutes: number; total_time_hours: number };
  }> {
    return apiRequest('/api/v1/learning/stats/summary');
  },
};

// ==================== 独立导出函数 (兼容旧调用方式) ====================

// 笔记相关
export const getNotes = (skip = 0, limit = 20) => NotesApi.getList(skip, limit);
export const createNote = (data: { title: string; content: string; source_type?: string }) => NotesApi.create(data);
export const analyzeNote = (id: number) => NotesApi.analyze(id);
export const deleteNote = (id: number) => NotesApi.delete(id);

// 知识卡片相关
export const getTodayCards = () => CardsApi.getTodayCards();
export const getCardsDueCount = () => CardsApi.getDueCount();
export const reviewCard = (cardId: number, result: 'again' | 'hard' | 'good' | 'easy', timeSpent = 0) => 
  CardsApi.submitReview(cardId, result, timeSpent);

// 错题相关
export const getTodayQuestions = () => WrongQuestionsApi.getTodayQuestions();
export const getQuestionsDueCount = () => WrongQuestionsApi.getDueCount();
export const reviewQuestion = (questionId: number, wasCorrect: boolean, confidence?: number) =>
  WrongQuestionsApi.submitReview(questionId, wasCorrect, confidence);

// 打卡相关
export const doCheckIn = (data?: { cards_reviewed?: number; questions_solved?: number; time_spent?: number; notes_count?: number; new_cards_added?: number }) => 
  CheckInApi.checkIn(data);
export const getTodayCheckIn = () => CheckInApi.getTodayStatus();
export const getCheckInStats = () => CheckInApi.getStats();
export const getCheckInCalendar = (year: number, month: number) => CheckInApi.getCalendar(year, month);

// 复习计划相关
export const getReviewPlans = () => PlansApi.getTodayPlan();
export const generateReviewPlan = () => PlansApi.generatePlan();
export const deleteReviewPlan = async (token: string, planId: number) => {
  // 后端暂无删除接口，使用禁用功能替代
  console.log('Delete plan:', planId);
};
export const togglePlanActive = async (token: string, planId: number, isActive: boolean) => {
  // 后端暂无切换接口
  console.log('Toggle plan:', planId, isActive);
};

// 学习概览相关
export const getLearningOverview = () => LearningApi.getOverview();
export const getWeeklyStats = () => LearningApi.getWeeklyStats();
export const getStatsSummary = () => LearningApi.getStatsSummary();
