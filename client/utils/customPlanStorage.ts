/**
 * 自定义计划导入 本地存储工具
 * 支持：计划CRUD、任务管理、打卡、进度统计
 */

import { StorageAdapter } from './storageAdapter';
import {
  CustomPlan,
  CustomPlanTask,
  CustomPlanProgress,
  CustomPlanStatus,
} from '@/types/studyTask';
import dayjs from 'dayjs';

const CUSTOM_PLANS_KEY = '@custom_plans';

// ==================== 计划管理 ====================

export const CustomPlanStorage = {
  async getAll(): Promise<CustomPlan[]> {
    const data = await StorageAdapter.getItem(CUSTOM_PLANS_KEY);
    return data ? JSON.parse(data) : [];
  },

  async saveAll(plans: CustomPlan[]): Promise<void> {
    await StorageAdapter.setItem(CUSTOM_PLANS_KEY, JSON.stringify(plans));
  },

  async addPlan(
    plan: Omit<CustomPlan, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'checkInDates'>
  ): Promise<CustomPlan> {
    const plans = await this.getAll();
    const now = new Date().toISOString();
    const newPlan: CustomPlan = {
      ...plan,
      id: 'custom_plan_' + Date.now(),
      status: 'active',
      createdAt: now,
      updatedAt: now,
      checkInDates: [],
    };
    plans.push(newPlan);
    await this.saveAll(plans);
    return newPlan;
  },

  async getById(id: string): Promise<CustomPlan | null> {
    const plans = await this.getAll();
    return plans.find((p) => p.id === id) || null;
  },

  async updatePlan(id: string, updates: Partial<CustomPlan>): Promise<void> {
    const plans = await this.getAll();
    const idx = plans.findIndex((p) => p.id === id);
    if (idx !== -1) {
      plans[idx] = { ...plans[idx], ...updates, updatedAt: new Date().toISOString() };
      await this.saveAll(plans);
    }
  },

  async deletePlan(id: string): Promise<void> {
    const plans = await this.getAll();
    await this.saveAll(plans.filter((p) => p.id !== id));
  },

  async updateStatus(id: string, status: CustomPlanStatus): Promise<void> {
    await this.updatePlan(id, { status });
  },

  async getActive(): Promise<CustomPlan[]> {
    const plans = await this.getAll();
    return plans.filter((p) => p.status === 'active');
  },
};

// ==================== 任务管理 ====================

export const CustomPlanTaskStorage = {
  async getAllTasks(planId: string): Promise<CustomPlanTask[]> {
    const plan = await CustomPlanStorage.getById(planId);
    return plan ? plan.tasks : [];
  },

  async addTask(planId: string, task: Omit<CustomPlanTask, 'id' | 'order' | 'completed'>): Promise<void> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan) return;
    const newTask: CustomPlanTask = {
      ...task,
      id: 'task_' + Date.now(),
      order: plan.tasks.length,
      completed: false,
    };
    plan.tasks.push(newTask);
    await CustomPlanStorage.updatePlan(planId, { tasks: plan.tasks });
  },

  async updateTask(planId: string, taskId: string, updates: Partial<CustomPlanTask>): Promise<void> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan) return;
    const idx = plan.tasks.findIndex((t) => t.id === taskId);
    if (idx !== -1) {
      plan.tasks[idx] = { ...plan.tasks[idx], ...updates };
      await CustomPlanStorage.updatePlan(planId, { tasks: plan.tasks });
    }
  },

  async deleteTask(planId: string, taskId: string): Promise<void> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan) return;
    await CustomPlanStorage.updatePlan(
      planId,
      { tasks: plan.tasks.filter((t) => t.id !== taskId).map((t, i) => ({ ...t, order: i })) }
    );
  },

  async toggleTaskComplete(planId: string, taskId: string): Promise<boolean> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan) return false;
    const idx = plan.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return false;
    const completed = !plan.tasks[idx].completed;
    plan.tasks[idx] = {
      ...plan.tasks[idx],
      completed,
      completedAt: completed ? new Date().toISOString() : undefined,
    };
    await CustomPlanStorage.updatePlan(planId, { tasks: plan.tasks });
    return completed;
  },
};

// ==================== 打卡与进度 ====================

export const CustomPlanCheckInStorage = {
  async toggleCheckIn(planId: string, date?: string): Promise<boolean> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan) return false;
    const targetDate = date || dayjs().format('YYYY-MM-DD');
    const dates = new Set(plan.checkInDates);
    const isChecked = dates.has(targetDate);
    if (isChecked) {
      dates.delete(targetDate);
    } else {
      dates.add(targetDate);
    }
    await CustomPlanStorage.updatePlan(planId, { checkInDates: Array.from(dates) });
    return !isChecked;
  },

  async isCheckedOn(planId: string, date?: string): Promise<boolean> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan) return false;
    const targetDate = date || dayjs().format('YYYY-MM-DD');
    return plan.checkInDates.includes(targetDate);
  },

  async getStreak(planId: string): Promise<number> {
    const plan = await CustomPlanStorage.getById(planId);
    if (!plan || plan.checkInDates.length === 0) return 0;

    const sorted = [...plan.checkInDates].sort((a, b) => dayjs(b).diff(dayjs(a)));
    const today = dayjs().format('YYYY-MM-DD');
    const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
    if (!sorted.includes(today) && !sorted.includes(yesterday)) return 0;

    let streak = 0;
    let cursor = dayjs().format('YYYY-MM-DD');
    for (const date of sorted) {
      const diff = dayjs(cursor).diff(dayjs(date), 'day');
      if (diff <= 1) {
        streak++;
        cursor = date;
      } else {
        break;
      }
    }
    return streak;
  },
};

// ==================== 进度统计 ====================

export function calculateCustomPlanProgress(plan: CustomPlan): CustomPlanProgress {
  const totalTasks = plan.tasks.length;
  const completedTasks = plan.tasks.filter((t) => t.completed).length;

  let totalDays = 1;
  if (plan.endDate && plan.startDate) {
    totalDays = Math.max(1, dayjs(plan.endDate).diff(dayjs(plan.startDate), 'day') + 1);
  }
  const checkedDays = plan.checkInDates.length;
  const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  const consistencyRate = totalDays === 0 ? 0 : Math.round((checkedDays / totalDays) * 100);
  const streak = (() => {
    if (plan.checkInDates.length === 0) return 0;
    const sorted = [...plan.checkInDates].sort((a, b) => dayjs(b).diff(dayjs(a)));
    const today = dayjs().format('YYYY-MM-DD');
    const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
    if (!sorted.includes(today) && !sorted.includes(yesterday)) return 0;
    let s = 0;
    let cursor = today;
    for (const date of sorted) {
      const diff = dayjs(cursor).diff(dayjs(date), 'day');
      if (diff <= 1) {
        s++;
        cursor = date;
      } else {
        break;
      }
    }
    return s;
  })();

  return {
    totalTasks,
    completedTasks,
    totalDays,
    checkedDays,
    completionRate,
    consistencyRate,
    streak,
  };
}

export async function getAllCustomPlanProgress(): Promise<Record<string, CustomPlanProgress>> {
  const plans = await CustomPlanStorage.getAll();
  const result: Record<string, CustomPlanProgress> = {};
  for (const plan of plans) {
    result[plan.id] = calculateCustomPlanProgress(plan);
  }
  return result;
}
