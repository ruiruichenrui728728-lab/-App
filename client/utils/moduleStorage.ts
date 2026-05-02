/**
 * 学习模块存储管理
 * 使用 AsyncStorage/LocalStorage 持久化学习模块数据
 */
import { StorageAdapter } from './storageAdapter';
import { LearningModule, ModuleConfig, ModuleTask } from '@/types/studyTask';

const MODULES_STORAGE_KEY = 'learning_modules';

// 生成唯一 ID
const generateId = (): string => {
  return `module_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// 生成任务 ID
const generateTaskId = (): string => {
  return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

export const ModuleStorage = {
  /**
   * 获取所有学习模块
   */
  async getModules(): Promise<LearningModule[]> {
    try {
      const data = await StorageAdapter.getItem(MODULES_STORAGE_KEY);
      if (!data) return [];
      
      const modules = JSON.parse(data);
      // 转换日期字符串为 Date 对象
      return modules.map((m: any) => ({
        ...m,
        createdAt: new Date(m.createdAt),
        updatedAt: new Date(m.updatedAt),
      }));
    } catch (error) {
      console.error('Failed to get modules:', error);
      return [];
    }
  },

  /**
   * 根据 ID 获取单个模块
   */
  async getModule(id: string): Promise<LearningModule | null> {
    try {
      const modules = await this.getModules();
      return modules.find(m => m.id === id) || null;
    } catch (error) {
      console.error('Failed to get module:', error);
      return null;
    }
  },

  /**
   * 保存所有模块
   */
  async saveModules(modules: LearningModule[]): Promise<void> {
    try {
      await StorageAdapter.setItem(MODULES_STORAGE_KEY, JSON.stringify(modules));
    } catch (error) {
      console.error('Failed to save modules:', error);
      throw error;
    }
  },

  /**
   * 添加新模块
   */
  async addModule(
    moduleData: Omit<LearningModule, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<LearningModule> {
    const modules = await this.getModules();
    
    const newModule: LearningModule = {
      ...moduleData,
      id: generateId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    modules.push(newModule);
    await this.saveModules(modules);
    
    return newModule;
  },

  /**
   * 更新模块基本信息
   */
  async updateModule(
    id: string,
    updates: Partial<Pick<LearningModule, 'name' | 'description' | 'icon' | 'color' | 'isActive'>>
  ): Promise<LearningModule | null> {
    const modules = await this.getModules();
    const index = modules.findIndex(m => m.id === id);
    
    if (index === -1) return null;
    
    modules[index] = {
      ...modules[index],
      ...updates,
      updatedAt: new Date(),
    };
    
    await this.saveModules(modules);
    return modules[index];
  },

  /**
   * 删除模块
   */
  async deleteModule(id: string): Promise<boolean> {
    const modules = await this.getModules();
    const filteredModules = modules.filter(m => m.id !== id);
    
    if (filteredModules.length === modules.length) return false;
    
    await this.saveModules(filteredModules);
    return true;
  },

  /**
   * 向模块添加任务
   */
  async addTask(
    moduleId: string,
    taskData: Omit<ModuleTask, 'id' | 'isCompleted' | 'order'>
  ): Promise<ModuleTask | null> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return null;
    
    const newTask: ModuleTask = {
      ...taskData,
      id: generateTaskId(),
      isCompleted: false,
      order: modules[moduleIndex].tasks.length,
    };
    
    modules[moduleIndex].tasks.push(newTask);
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return newTask;
  },

  /**
   * 更新模块任务
   */
  async updateTask(
    moduleId: string,
    taskId: string,
    updates: Partial<Omit<ModuleTask, 'id' | 'order'>>
  ): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    const taskIndex = modules[moduleIndex].tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return false;
    
    modules[moduleIndex].tasks[taskIndex] = {
      ...modules[moduleIndex].tasks[taskIndex],
      ...updates,
    };
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 删除模块任务
   */
  async deleteTask(moduleId: string, taskId: string): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    const taskIndex = modules[moduleIndex].tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return false;
    
    modules[moduleIndex].tasks.splice(taskIndex, 1);
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 切换任务完成状态
   */
  async toggleTaskComplete(moduleId: string, taskId: string): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    const taskIndex = modules[moduleIndex].tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return false;
    
    modules[moduleIndex].tasks[taskIndex].isCompleted = !modules[moduleIndex].tasks[taskIndex].isCompleted;
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 更新模块配置
   */
  async updateConfig(
    moduleId: string,
    configKey: string,
    value: string
  ): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    const configIndex = modules[moduleIndex].configs.findIndex(c => c.key === configKey);
    if (configIndex === -1) return false;
    
    modules[moduleIndex].configs[configIndex].value = value;
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 更新模块所有配置
   */
  async updateModuleConfigs(
    moduleId: string,
    configs: ModuleConfig[]
  ): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    modules[moduleIndex].configs = configs;
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 添加配置项
   */
  async addConfig(
    moduleId: string,
    config: ModuleConfig
  ): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    modules[moduleIndex].configs.push(config);
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 删除配置项
   */
  async deleteConfig(moduleId: string, configKey: string): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    modules[moduleIndex].configs = modules[moduleIndex].configs.filter(c => c.key !== configKey);
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 重新排序任务
   */
  async reorderTasks(moduleId: string, taskIds: string[]): Promise<boolean> {
    const modules = await this.getModules();
    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    
    if (moduleIndex === -1) return false;
    
    const taskMap = new Map(modules[moduleIndex].tasks.map(t => [t.id, t]));
    modules[moduleIndex].tasks = taskIds
      .map((id, index) => {
        const task = taskMap.get(id);
        if (task) {
          return { ...task, order: index };
        }
        return null;
      })
      .filter((t): t is ModuleTask => t !== null);
    
    modules[moduleIndex].updatedAt = new Date();
    
    await this.saveModules(modules);
    return true;
  },

  /**
   * 获取模块统计信息
   */
  async getModuleStats(id: string): Promise<{
    total: number;
    completed: number;
    progress: number;
  } | null> {
    const module = await this.getModule(id);
    if (!module) return null;
    
    const total = module.tasks.length;
    const completed = module.tasks.filter(t => t.isCompleted).length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    return { total, completed, progress };
  },

  /**
   * 清空所有模块（谨慎使用）
   */
  async clearAll(): Promise<void> {
    await StorageAdapter.removeItem(MODULES_STORAGE_KEY);
  },

  /**
   * 更新模块顺序
   */
  async updateModuleOrder(id: string, order: number): Promise<boolean> {
    const modules = await this.getModules();
    const index = modules.findIndex(m => m.id === id);
    
    if (index === -1) return false;
    
    modules[index] = {
      ...modules[index],
      order,
      updatedAt: new Date(),
    };
    
    await this.saveModules(modules);
    return true;
  },
};

export default ModuleStorage;
