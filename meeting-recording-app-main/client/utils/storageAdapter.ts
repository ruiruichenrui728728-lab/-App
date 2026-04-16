/**
 * 跨平台存储适配器
 * 在 Web 环境下使用 localStorage，在原生环境下使用 AsyncStorage
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Web 环境下的 localStorage 包装
const webStorage = {
  getItem: (key: string): Promise<string | null> => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const value = window.localStorage.getItem(key);
      return Promise.resolve(value);
    }
    return Promise.resolve(null);
  },
  setItem: (key: string, value: string): Promise<void> => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
    return Promise.resolve();
  },
  removeItem: (key: string): Promise<void> => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
    return Promise.resolve();
  },
};

// 根据平台选择存储后端
const storage = Platform.OS === 'web' ? webStorage : AsyncStorage;

export const StorageAdapter = {
  getItem: storage.getItem.bind(storage),
  setItem: storage.setItem.bind(storage),
  removeItem: storage.removeItem.bind(storage),
};

export default StorageAdapter;
