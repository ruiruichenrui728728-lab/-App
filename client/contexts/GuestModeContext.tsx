/**
 * 游客模式上下文
 * 所有功能共享免费体验次数（默认 4 次），超出后需登录
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

/** 全局免费体验次数 */
const TOTAL_FREE_USES = 4;

interface GuestModeContextType {
  /** 检查功能是否可用（返回 true 表示可以使用，false 表示需要登录） */
  checkFeatureAccess: (featureId?: string) => boolean;
  /** 记录功能使用（超出次数时返回 false 并触发登录提示） */
  recordFeatureUsage: (featureId?: string) => boolean;
  /** 标记功能已使用（不检查限制，静默计数） */
  markFeatureUsed: (featureId?: string) => void;
  /** 重置功能使用记录（用户登录后调用） */
  resetFeatureUsage: () => void;
  /** 获取当前总共已使用次数 */
  getTotalUsage: () => number;
  /** 获取剩余免费次数 */
  getRemainingUses: () => number;
  /** 是否显示登录提示 */
  showLoginPrompt: boolean;
  /** 关闭登录提示 */
  closeLoginPrompt: () => void;
  /** 用户已登录 */
  isLoggedIn: boolean;
}

const GuestModeContext = createContext<GuestModeContextType | undefined>(undefined);

const USAGE_STORAGE_KEY = 'guest_total_usage';

export const GuestModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [totalUsage, setTotalUsage] = useState(0);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  // 加载保存的使用计数
  useEffect(() => {
    loadTotalUsage();
  }, []);

  // 用户登录后重置
  useEffect(() => {
    if (isAuthenticated) {
      setTotalUsage(0);
      AsyncStorage.removeItem(USAGE_STORAGE_KEY);
    }
  }, [isAuthenticated]);

  const loadTotalUsage = async () => {
    try {
      const stored = await AsyncStorage.getItem(USAGE_STORAGE_KEY);
      if (stored) {
        setTotalUsage(parseInt(stored, 10) || 0);
      }
    } catch (error) {
      console.error('加载使用计数失败:', error);
    }
  };

  const saveTotalUsage = async (count: number) => {
    try {
      await AsyncStorage.setItem(USAGE_STORAGE_KEY, String(count));
    } catch (error) {
      console.error('保存使用计数失败:', error);
    }
  };

  const checkFeatureAccess = useCallback((_featureId?: string): boolean => {
    if (isAuthenticated) return true;
    return totalUsage < TOTAL_FREE_USES;
  }, [isAuthenticated, totalUsage]);

  const recordFeatureUsage = useCallback((_featureId?: string): boolean => {
    if (isAuthenticated) return true;

    if (totalUsage < TOTAL_FREE_USES) {
      const newCount = totalUsage + 1;
      setTotalUsage(newCount);
      saveTotalUsage(newCount);
      return true;
    }

    // 超出免费次数，弹登录提示
    setShowLoginPrompt(true);
    return false;
  }, [isAuthenticated, totalUsage]);

  const markFeatureUsed = useCallback((_featureId?: string) => {
    if (isAuthenticated) return;
    const newCount = totalUsage + 1;
    setTotalUsage(newCount);
    saveTotalUsage(newCount);
  }, [isAuthenticated, totalUsage]);

  const getTotalUsage = useCallback((): number => {
    return totalUsage;
  }, [totalUsage]);

  const getRemainingUses = useCallback((): number => {
    return Math.max(0, TOTAL_FREE_USES - totalUsage);
  }, [totalUsage]);

  const resetFeatureUsage = useCallback(() => {
    setTotalUsage(0);
    AsyncStorage.removeItem(USAGE_STORAGE_KEY);
  }, []);

  const closeLoginPrompt = useCallback(() => {
    setShowLoginPrompt(false);
  }, []);

  return (
    <GuestModeContext.Provider
      value={{
        checkFeatureAccess,
        recordFeatureUsage,
        markFeatureUsed,
        resetFeatureUsage,
        getTotalUsage,
        getRemainingUses,
        showLoginPrompt,
        closeLoginPrompt,
        isLoggedIn: isAuthenticated,
      }}
    >
      {children}
    </GuestModeContext.Provider>
  );
};

/**
 * 使用游客模式的 Hook
 */
export const useGuestMode = (): GuestModeContextType => {
  const context = useContext(GuestModeContext);
  if (!context) {
    throw new Error('useGuestMode must be used within GuestModeProvider');
  }
  return context;
};
