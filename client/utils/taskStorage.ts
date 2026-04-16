import { StorageAdapter } from './storageAdapter';
import { StudyTask, Subject, DEFAULT_SUBJECTS } from '@/types/studyTask';
import { ReviewReminderStorage } from './reviewReminderStorage';

const TASKS_STORAGE_KEY = '@study_tasks';
const SUBJECTS_STORAGE_KEY = '@study_subjects';

export class TaskStorage {
  // 获取所有任务
  static async getTasks(): Promise<StudyTask[]> {
    try {
      const data = await StorageAdapter.getItem(TASKS_STORAGE_KEY);
      if (data) {
        const tasks = JSON.parse(data);
        // 转换日期字符串为 Date 对象
        return tasks.map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          completedAt: task.completedAt ? new Date(task.completedAt) : undefined,
        }));
      }
      return [];
    } catch (error) {
      console.error('Error getting tasks:', error);
      return [];
    }
  }

  // 保存所有任务
  static async saveTasks(tasks: StudyTask[]): Promise<void> {
    try {
      await StorageAdapter.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error('Error saving tasks:', error);
    }
  }

  // 添加新任务
  static async addTask(task: Omit<StudyTask, 'id' | 'createdAt' | 'status'>): Promise<StudyTask> {
    const tasks = await this.getTasks();
    const newTask: StudyTask = {
      ...task,
      id: Date.now().toString(),
      status: 'pending',
      createdAt: new Date(),
    };
    tasks.push(newTask);
    await this.saveTasks(tasks);
    return newTask;
  }

  // 更新任务状态
  static async updateTaskStatus(
    taskId: string,
    status: StudyTask['status'],
    studyContent?: string
  ): Promise<void> {
    const tasks = await this.getTasks();
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex !== -1) {
      tasks[taskIndex].status = status;
      if (status === 'completed') {
        const completedAt = new Date();
        tasks[taskIndex].completedAt = completedAt;
        // 如果有学习内容，记录下来
        if (studyContent) {
          tasks[taskIndex].studyContent = studyContent;
        }
        // 自动创建艾宾浩斯复习提醒
        await ReviewReminderStorage.createReminder(
          tasks[taskIndex].id,
          tasks[taskIndex].title,
          tasks[taskIndex].subject,
          completedAt
        );
      } else {
        tasks[taskIndex].completedAt = undefined;
        // 如果取消完成，删除复习提醒
        await ReviewReminderStorage.deleteRemindersByTaskId(taskId);
      }
      await this.saveTasks(tasks);
    }
  }

  // 更新任务的学习内容
  static async updateTaskStudyContent(taskId: string, studyContent: string): Promise<void> {
    const tasks = await this.getTasks();
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex !== -1) {
      tasks[taskIndex].studyContent = studyContent || undefined;
      await this.saveTasks(tasks);
    }
  }

  // 删除任务
  static async deleteTask(taskId: string): Promise<void> {
    const tasks = await this.getTasks();
    const filteredTasks = tasks.filter((t) => t.id !== taskId);
    await this.saveTasks(filteredTasks);
    // 同时删除关联的复习提醒
    await ReviewReminderStorage.deleteRemindersByTaskId(taskId);
  }

  // 更新任务（通用方法）
  static async updateTask(taskId: string, updates: Partial<StudyTask>): Promise<void> {
    const tasks = await this.getTasks();
    const taskIndex = tasks.findIndex((t) => t.id === taskId);
    if (taskIndex !== -1) {
      tasks[taskIndex] = { ...tasks[taskIndex], ...updates };
      await this.saveTasks(tasks);
    }
  }

  // 清空已完成的任务
  static async clearCompletedTasks(): Promise<void> {
    try {
      const tasks = await this.getTasks();
      console.log('clearCompletedTasks - 当前任务数:', tasks.length);
      console.log('clearCompletedTasks - 已完成任务:', tasks.filter(t => t.status === 'completed').length);
      
      const activeTasks = tasks.filter((t) => t.status !== 'completed');
      console.log('clearCompletedTasks - 清空后任务数:', activeTasks.length);
      
      await this.saveTasks(activeTasks);
    } catch (error) {
      console.error('清空已完成任务失败:', error);
    }
  }

  // 重做已完成的任务
  static async redoCompletedTasks(): Promise<void> {
    try {
      const tasks = await this.getTasks();
      console.log('redoCompletedTasks - 当前任务数:', tasks.length);
      console.log('redoCompletedTasks - 已完成任务:', tasks.filter(t => t.status === 'completed').length);
      
      const updatedTasks = tasks.map((task) => {
        if (task.status === 'completed') {
          return {
            ...task,
            status: 'pending' as const,
            completedAt: undefined,
            id: Date.now().toString() + '_redo',
          };
        }
        return task;
      });
      console.log('redoCompletedTasks - 更新后任务数:', updatedTasks.length);
      
      await this.saveTasks(updatedTasks);
    } catch (error) {
      console.error('重做已完成任务失败:', error);
    }
  }

  // 获取自定义科目列表
  static async getSubjects(): Promise<Subject[]> {
    try {
      const data = await StorageAdapter.getItem(SUBJECTS_STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
      return DEFAULT_SUBJECTS;
    } catch (error) {
      console.error('Error getting subjects:', error);
      return DEFAULT_SUBJECTS;
    }
  }

  // 添加自定义科目
  static async addSubject(subject: Subject): Promise<void> {
    const subjects = await this.getSubjects();
    const exists = subjects.find((s) => s.name === subject.name);
    if (!exists) {
      subjects.push(subject);
      await StorageAdapter.setItem(SUBJECTS_STORAGE_KEY, JSON.stringify(subjects));
    }
  }
}
