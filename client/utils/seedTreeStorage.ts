/**
 * 种子与小树成长系统
 * 
 * 规则：
 * - 每日打卡：获得 1 颗种子
 * - 连续打卡 7 天：额外获得 3 颗种子
 * - 10 颗种子 = 1 次浇水
 * - 浇水让小树积累经验，升级成长
 * - 树等级：Lv.1 种子 → Lv.2 嫩芽 → Lv.3 小苗 → Lv.4 小树 → Lv.5 大树
 */

import { StorageAdapter } from './storageAdapter';
import { CheckInStorage } from './checkInStorage';
import dayjs from 'dayjs';

const SEED_TREE_KEY = '@seed_tree_state';
const SEED_HISTORY_KEY = '@seed_history';

export interface SeedTreeState {
  seeds: number;           // 当前拥有种子数
  totalSeedsEarned: number; // 累计获得种子
  waterDrops: number;      // 当前水滴数（10种子=1水滴）
  treeLevel: number;       // 树等级 1-5
  treeExp: number;         // 树当前经验（浇水+1）
  expToNext: number;       // 升级到下一级所需经验
  lastCheckInDate?: string; // 上次领取种子日期
}

export interface SeedHistoryRecord {
  id: string;
  type: 'checkin' | 'streak_bonus' | 'water' | 'plant';
  amount: number;        // 正数为获得，负数为消耗
  description: string;
  date: string;          // YYYY-MM-DD
  createdAt: string;
}

export const TREE_LEVELS = [
  { level: 1, name: '沉睡种子', emoji: '🌰', expToNext: 1, desc: '一颗等待发芽的种子' },
  { level: 2, name: '破土嫩芽', emoji: '🌱', expToNext: 3, desc: '嫩芽刚刚探出土壤' },
  { level: 3, name: '青翠小苗', emoji: '🌿', expToNext: 5, desc: '小苗正在努力生长' },
  { level: 4, name: '茁壮小树', emoji: '🌳', expToNext: 10, desc: '小树已经枝繁叶茂' },
  { level: 5, name: '参天大树', emoji: '🌲', expToNext: 0, desc: '大树结出更多种子' },
];

const SEEDS_PER_CHECKIN = 1;
const STREAK_BONUS_DAYS = 7;
const STREAK_BONUS_SEEDS = 3;
const SEEDS_PER_WATER = 10;

// ==================== 状态管理 ====================

export const SeedTreeStorage = {
  async getState(): Promise<SeedTreeState> {
    const data = await StorageAdapter.getItem(SEED_TREE_KEY);
    if (data) {
      const parsed = JSON.parse(data) as SeedTreeState;
      return this.normalizeState(parsed);
    }
    return this.getDefaultState();
  },

  async saveState(state: SeedTreeState): Promise<void> {
    await StorageAdapter.setItem(SEED_TREE_KEY, JSON.stringify(state));
  },

  getDefaultState(): SeedTreeState {
    return {
      seeds: 0,
      totalSeedsEarned: 0,
      waterDrops: 0,
      treeLevel: 1,
      treeExp: 0,
      expToNext: TREE_LEVELS[0].expToNext,
    };
  },

  normalizeState(state: Partial<SeedTreeState>): SeedTreeState {
    const level = Math.max(1, Math.min(5, state.treeLevel || 1));
    const expToNext = TREE_LEVELS[level - 1].expToNext;
    return {
      seeds: Math.max(0, state.seeds || 0),
      totalSeedsEarned: Math.max(0, state.totalSeedsEarned || 0),
      waterDrops: Math.max(0, state.waterDrops || 0),
      treeLevel: level,
      treeExp: Math.max(0, state.treeExp || 0),
      expToNext,
      lastCheckInDate: state.lastCheckInDate,
    };
  },
};

// ==================== 历史记录 ====================

export const SeedHistoryStorage = {
  async getAll(): Promise<SeedHistoryRecord[]> {
    const data = await StorageAdapter.getItem(SEED_HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  },

  async saveAll(records: SeedHistoryRecord[]): Promise<void> {
    await StorageAdapter.setItem(SEED_HISTORY_KEY, JSON.stringify(records));
  },

  async add(record: Omit<SeedHistoryRecord, 'id' | 'createdAt'>): Promise<void> {
    const records = await this.getAll();
    records.unshift({
      ...record,
      id: 'seed_' + Date.now(),
      createdAt: new Date().toISOString(),
    });
    await this.saveAll(records.slice(0, 100)); // 只保留最近100条
  },
};

// ==================== 种子获取逻辑 ====================

export async function claimCheckInSeeds(): Promise<{
  earned: number;
  isStreakBonus: boolean;
  streakDays: number;
  state: SeedTreeState;
}> {
  const today = dayjs().format('YYYY-MM-DD');
  let state = await SeedTreeStorage.getState();

  // 如果今天已经领取过，直接返回
  if (state.lastCheckInDate === today) {
    const streakDays = await CheckInStorage.getConsecutiveDays();
    return { earned: 0, isStreakBonus: false, streakDays, state };
  }

  // 先确保有今天的打卡记录（同步打卡数据）
  const todayRecord = await CheckInStorage.getTodayRecord();
  if (!todayRecord) {
    await CheckInStorage.checkIn([]);
  }

  const streakDays = await CheckInStorage.getConsecutiveDays();
  let earned = SEEDS_PER_CHECKIN;
  let isStreakBonus = false;

  // 连续 7 天额外奖励（且今天刚好是第 7 天倍数）
  if (streakDays > 0 && streakDays % STREAK_BONUS_DAYS === 0) {
    earned += STREAK_BONUS_SEEDS;
    isStreakBonus = true;
  }

  state = await addSeeds(earned, isStreakBonus ? '连续打卡奖励' : '今日打卡');
  state.lastCheckInDate = today;
  await SeedTreeStorage.saveState(state);

  await SeedHistoryStorage.add({
    type: isStreakBonus ? 'streak_bonus' : 'checkin',
    amount: earned,
    description: isStreakBonus
      ? `连续打卡 ${streakDays} 天，额外获得 ${STREAK_BONUS_SEEDS} 颗种子`
      : '每日打卡获得 1 颗种子',
    date: today,
  });

  return { earned, isStreakBonus, streakDays, state };
}

export async function addSeeds(amount: number, reason: string): Promise<SeedTreeState> {
  const state = await SeedTreeStorage.getState();
  state.seeds += amount;
  state.totalSeedsEarned += amount;

  // 自动把 10 颗种子转换为 1 个水滴
  while (state.seeds >= SEEDS_PER_WATER) {
    state.seeds -= SEEDS_PER_WATER;
    state.waterDrops += 1;
  }

  await SeedTreeStorage.saveState(state);
  await SeedHistoryStorage.add({
    type: 'checkin',
    amount,
    description: reason,
    date: dayjs().format('YYYY-MM-DD'),
  });

  return state;
}

// ==================== 浇水/升级逻辑 ====================

export async function waterTree(): Promise<{
  success: boolean;
  leveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  remainingDrops: number;
  message: string;
}> {
  const state = await SeedTreeStorage.getState();
  const oldLevel = state.treeLevel;

  if (state.waterDrops <= 0) {
    return {
      success: false,
      leveledUp: false,
      oldLevel,
      newLevel: oldLevel,
      remainingDrops: state.waterDrops,
      message: '水滴不足，继续打卡收集种子吧！',
    };
  }

  state.waterDrops -= 1;
  state.treeExp += 1;

  let leveledUp = false;
  let levelInfo = TREE_LEVELS[state.treeLevel - 1];

  // 升级判定
  if (state.treeExp >= levelInfo.expToNext && state.treeLevel < 5) {
    state.treeLevel += 1;
    state.treeExp = 0;
    leveledUp = true;
    levelInfo = TREE_LEVELS[state.treeLevel - 1];
  }

  state.expToNext = levelInfo.expToNext;
  await SeedTreeStorage.saveState(state);

  await SeedHistoryStorage.add({
    type: 'water',
    amount: -1,
    description: leveledUp
      ? `浇水成功！小树升级为「${levelInfo.name}」`
      : `浇水成功，小树获得 1 点成长值`,
    date: dayjs().format('YYYY-MM-DD'),
  });

  return {
    success: true,
    leveledUp,
    oldLevel,
    newLevel: state.treeLevel,
    remainingDrops: state.waterDrops,
    message: leveledUp
      ? `🎉 小树升级啦！现在是 ${levelInfo.name} ${levelInfo.emoji}`
      : `💧 浇水成功，小树正在茁壮成长`,
  };
}

// ==================== 查询辅助 ====================

export async function getTodaySeedStatus(): Promise<{
  canClaim: boolean;
  claimedToday: boolean;
  streakDays: number;
  seeds: number;
  waterDrops: number;
}> {
  const state = await SeedTreeStorage.getState();
  const today = dayjs().format('YYYY-MM-DD');
  const streakDays = await CheckInStorage.getConsecutiveDays();
  return {
    canClaim: state.lastCheckInDate !== today,
    claimedToday: state.lastCheckInDate === today,
    streakDays,
    seeds: state.seeds,
    waterDrops: state.waterDrops,
  };
}

export function getTreeLevelInfo(level: number) {
  return TREE_LEVELS[Math.max(0, Math.min(4, level - 1))];
}

export function getTreeProgressPercent(state: SeedTreeState): number {
  if (state.treeLevel >= 5) return 100;
  const levelInfo = TREE_LEVELS[state.treeLevel - 1];
  if (levelInfo.expToNext <= 0) return 100;
  return Math.round((state.treeExp / levelInfo.expToNext) * 100);
}
