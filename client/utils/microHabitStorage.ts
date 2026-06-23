import { StorageAdapter } from './storageAdapter';
import { MicroHabit, MicroHabitCheckInProof } from '@/types/studyTask';
import dayjs from 'dayjs';

const MICRO_HABITS_KEY = '@micro_habits';

export class MicroHabitStorage {
  // 获取所有微习惯
  static async getHabits(): Promise<MicroHabit[]> {
    try {
      const data = await StorageAdapter.getItem(MICRO_HABITS_KEY);
      if (data) {
        const habits = JSON.parse(data);
        return habits.map((habit: any) => ({
          ...habit,
          createdAt: new Date(habit.createdAt),
          proofs: Array.isArray(habit.proofs) ? habit.proofs : [],
        }));
      }
      return [];
    } catch (error) {
      console.error('Error getting micro habits:', error);
      return [];
    }
  }

  // 保存所有微习惯
  static async saveHabits(habits: MicroHabit[]): Promise<void> {
    try {
      await StorageAdapter.setItem(MICRO_HABITS_KEY, JSON.stringify(habits));
    } catch (error) {
      console.error('Error saving micro habits:', error);
    }
  }

  // 添加微习惯
  static async addHabit(habit: Omit<MicroHabit, 'id' | 'createdAt' | 'completedDates' | 'proofs'>): Promise<MicroHabit> {
    const habits = await this.getHabits();
    const newHabit: MicroHabit = {
      ...habit,
      id: Date.now().toString(),
      createdAt: new Date(),
      completedDates: [],
      proofs: [],
    };
    habits.push(newHabit);
    await this.saveHabits(habits);
    return newHabit;
  }

  // 更新微习惯
  static async updateHabit(id: string, updates: Partial<Omit<MicroHabit, 'id' | 'createdAt'>>): Promise<void> {
    const habits = await this.getHabits();
    const index = habits.findIndex((h) => h.id === id);
    if (index !== -1) {
      habits[index] = { ...habits[index], ...updates };
      await this.saveHabits(habits);
    }
  }

  // 删除微习惯
  static async deleteHabit(id: string): Promise<void> {
    const habits = await this.getHabits();
    const filtered = habits.filter((h) => h.id !== id);
    await this.saveHabits(filtered);
  }

  // 打卡（需要验证数据：图片/文字说明）
  static async checkIn(habitId: string, proof?: { images?: string[]; note?: string }): Promise<boolean> {
    const habits = await this.getHabits();
    const index = habits.findIndex((h) => h.id === habitId);
    if (index === -1) return false;

    const today = dayjs().format('YYYY-MM-DD');
    const habit = habits[index];

    // 检查今天是否已打卡
    if (habit.completedDates.includes(today)) {
      // 取消打卡：同时删除当天的验证记录
      habit.completedDates = habit.completedDates.filter((d) => d !== today);
      if (habit.proofs) {
        habit.proofs = habit.proofs.filter((p) => p.date !== today);
      }
    } else {
      // 添加打卡 + 验证数据
      habit.completedDates.push(today);
      if (!habit.proofs) habit.proofs = [];
      const checkInProof: MicroHabitCheckInProof = {
        date: today,
        images: proof?.images || [],
        note: proof?.note || '',
        checkedInAt: new Date().toISOString(),
      };
      habit.proofs.push(checkInProof);
    }

    await this.saveHabits(habits);
    return true;
  }

  // 检查今日是否已打卡
  static async isCheckedInToday(habitId: string): Promise<boolean> {
    const habits = await this.getHabits();
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return false;
    const today = dayjs().format('YYYY-MM-DD');
    return habit.completedDates.includes(today);
  }

  // 获取连续打卡天数
  static async getConsecutiveDays(habitId: string): Promise<number> {
    const habits = await this.getHabits();
    const habit = habits.find((h) => h.id === habitId);
    if (!habit || habit.completedDates.length === 0) return 0;

    const sortedDates = [...habit.completedDates].sort((a, b) => dayjs(b).valueOf() - dayjs(a).valueOf());
    let consecutiveDays = 0;
    let currentDate = dayjs();

    for (const date of sortedDates) {
      const diff = currentDate.diff(dayjs(date), 'day');
      if (diff === 0 || diff === 1) {
        consecutiveDays++;
        currentDate = dayjs(date);
      } else {
        break;
      }
    }

    return consecutiveDays;
  }

  // 按分类获取微习惯
  static async getHabitsByCategory(category: string): Promise<MicroHabit[]> {
    const habits = await this.getHabits();
    return habits.filter((h) => h.category === category);
  }
}
