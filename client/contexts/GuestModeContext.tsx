/**
 * 游客模式上下文
 * 追踪用户对各功能的使用次数，首次使用免登录，第二次使用需登录
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

interface GuestModeContextType {
  /** 检查功能是否可用（返回 true 表示可以使用，false 表示需要登录） */
  checkFeatureAccess: (featureId: string) => boolean;
  /** 记录功能使用（第二次使用时返回 false 并触发登录提示） */
  recordFeatureUsage: (featureId: string) => boolean;
  /** 标记功能已使用（用于需要强制登录的场景） */
  markFeatureUsed: (featureId: string) => void;
  /** 重置功能使用记录（用户登录后调用） */
  resetFeatureUsage: () => void;
  /** 当前功能使用次数 */
  getFeatureUsageCount: (featureId: string) => number;
  /** 是否显示登录提示 */
  showLoginPrompt: boolean;
  /** 需要登录的功能 ID */
  pendingFeatureId: string | null;
  /** 关闭登录提示 */
  closeLoginPrompt: () => void;
  /** 用户已登录 */
  isLoggedIn: boolean;
}

const GuestModeContext = createContext<GuestModeContextType | undefined>(undefined);

// 功能使用记录存储键
const USAGE_STORAGE_KEY = 'guest_feature_usage';

// 功能配置：每个功能的免费使用次数
const FEATURE_CONFIG: Record<string, { name: string; freeUses: number }> = {
  recording: { name: '录音功能', freeUses: 1 },
  photo_recognize: { name: '拍照识别', freeUses: 1 },
  ai_builder: { name: 'AI 建构', freeUses: 1 },
  study_tasks: { name: '学习任务', freeUses: 1 },
  cards: { name: '知识卡片', freeUses: 1 },
  notes: { name: '笔记功能', freeUses: 1 },
  wrong_questions: { name: '错题本', freeUses: 1 },
  check_in: { name: '每日打卡', freeUses: 1 },
};

export const GuestModeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [featureUsage, setFeatureUsage] = useState<Record<string, number>>({});
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [pendingFeatureId, setPendingFeatureId] = useState<string | null>(null);

  // 加载保存的使用记录
  useEffect(() => {
    loadFeatureUsage();
  }, []);

  // 用户登录后，重置使用记录
  useEffect(() => {
    if (isAuthenticated) {
      setFeatureUsage({});
      AsyncStorage.removeItem(USAGE_STORAGE_KEY);
    }
  }, [isAuthenticated]);

  const loadFeatureUsage = async () => {
    try {
      const stored = await AsyncStorage.getItem(USAGE_STORAGE_KEY);
      if (stored) {
        setFeatureUsage(JSON.parse(stored));
      }
    } catch (error) {
      console.error('加载功能使用记录失败:', error);
    }
  };

  const saveFeatureUsage = async (usage: Record<string, number>) => {
    try {
      await AsyncStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(usage));
    } catch (error) {
      console.error('保存功能使用记录失败:', error);
    }
  };

  /**
   * 检查功能是否可访问（不增加使用次数）
   */
  const checkFeatureAccess = useCallback((featureId: string): boolean => {
    // 已登录用户总是可以访问
    if (isAuthenticated) return true;
    
    // 未登录用户，检查使用次数
    const config = FEATURE_CONFIG[featureId];
    const freeUses = config?.freeUses ?? 1;
    const currentUses = featureUsage[featureId] || 0;
    
    return currentUses < freeUses;
  }, [isAuthenticated, featureUsage]);

  /**
   * 记录功能使用（增加使用次数，第二次使用返回 false）
   */
  const recordFeatureUsage = useCallback((featureId: string): boolean => {
    // 已登录用户直接使用
    if (isAuthenticated) return true;

    // 获取功能配置
    const config = FEATURE_CONFIG[featureId];
    const freeUses = config?.freeUses ?? 1;
    const currentUses = featureUsage[featureId] || 0;

    // 首次使用，增加计数并允许使用
    if (currentUses < freeUses) {
      const newUsage = { ...featureUsage, [featureId]: currentUses + 1 };
      setFeatureUsage(newUsage);
      saveFeatureUsage(newUsage);
      return true;
    }

    // 超过免费次数，需要登录
    setPendingFeatureId(featureId);
    setShowLoginPrompt(true);
    return false;
  }, [isAuthenticated, featureUsage]);

  /**
   * 标记功能已使用（用于需要强制登录的场景）
   */
  const markFeatureUsed = useCallback((featureId: string) => {
    if (isAuthenticated) return;

    const currentUses = featureUsage[featureId] || 0;
    const newUsage = { ...featureUsage, [featureId]: currentUses + 1 };
    setFeatureUsage(newUsage);
    saveFeatureUsage(newUsage);
  }, [isAuthenticated, featureUsage]);

  /**
   * 获取功能使用次数
   */
  const getFeatureUsageCount = useCallback((featureId: string): number => {
    return featureUsage[featureId] || 0;
  }, [featureUsage]);

  /**
   * 重置功能使用记录
   */
  const resetFeatureUsage = useCallback(() => {
    setFeatureUsage({});
    AsyncStorage.removeItem(USAGE_STORAGE_KEY);
  }, []);

  /**
   * 关闭登录提示
   */
  const closeLoginPrompt = useCallback(() => {
    setShowLoginPrompt(false);
    setPendingFeatureId(null);
  }, []);

  return (
    <GuestModeContext.Provider
      value={{
        checkFeatureAccess,
        recordFeatureUsage,
        markFeatureUsed,
        resetFeatureUsage,
        getFeatureUsageCount,
        showLoginPrompt,
        pendingFeatureId,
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

/**
 * 需要游客模式的功能列表
 */
export const FEATURE_LIST = Object.entries(FEATURE_CONFIG).map(([id, config]) => ({
  id,
  name: config.name,
}));
