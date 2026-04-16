/**
 * 跨平台存储适配器
 * 在 Web 环境下使用 localStorage，在原生环境下使用 AsyncStorage
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// 检测是否为 Web 环境
const isWeb = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

// Web 环境下的 localStorage 包装
const webStorage = {
  getItem: (key: string): Promise<string | null> => {
    try {
      if (isWeb) {
        const value = window.localStorage.getItem(key);
        console.log('[StorageAdapter] Web getItem:', key, value ? '(found)' : '(not found)');
        return Promise.resolve(value);
      }
      console.log('[StorageAdapter] Web getItem: localStorage not available');
      return Promise.resolve(null);
    } catch (error) {
      console.error('[StorageAdapter] Web getItem error:', error);
      return Promise.resolve(null);
    }
  },
  setItem: (key: string, value: string): Promise<void> => {
    try {
      if (isWeb) {
        window.localStorage.setItem(key, value);
        console.log('[StorageAdapter] Web setItem:', key);
      }
      return Promise.resolve();
    } catch (error) {
      console.error('[StorageAdapter] Web setItem error:', error);
      return Promise.resolve();
    }
  },
  removeItem: (key: string): Promise<void> => {
    try {
      if (isWeb) {
        window.localStorage.removeItem(key);
        console.log('[StorageAdapter] Web removeItem:', key);
      }
      return Promise.resolve();
    } catch (error) {
      console.error('[StorageAdapter] Web removeItem error:', error);
      return Promise.resolve();
    }
  },
};

// 根据平台选择存储后端
const storage = isWeb ? webStorage : AsyncStorage;

console.log('[StorageAdapter] Platform.OS:', Platform.OS, 'isWeb:', isWeb);

export const StorageAdapter = {
  getItem: storage.getItem.bind(storage),
  setItem: storage.setItem.bind(storage),
  removeItem: storage.removeItem.bind(storage),
};

export default StorageAdapter;
