/**
 * FontSize Context
 * 全局字体大小管理 - 用户可拖动滑块调节字体大小
 * 存储数值型 fontSize (12-24)，提供缩放系数
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const FONT_SIZE_KEY = 'app_font_size';

// 字体大小范围
export const FONT_SIZE_MIN = 12;
export const FONT_SIZE_MAX = 24;
export const FONT_SIZE_DEFAULT = 16;
export const FONT_SIZE_STEP = 1;

interface FontSizeContextType {
  /** 当前字体基准大小 (px) */
  fontSize: number;
  /** 缩放系数 (相对于默认16px) */
  scale: number;
  /** 更新字体大小 */
  setFontSize: (size: number) => void;
  /** 重置为默认 */
  resetFontSize: () => void;
  /** 是否已加载 */
  loaded: boolean;
}

const FontSizeContext = createContext<FontSizeContextType>({
  fontSize: FONT_SIZE_DEFAULT,
  scale: 1,
  setFontSize: () => {},
  resetFontSize: () => {},
  loaded: false,
});

export function FontSizeProvider({ children }: { children: React.ReactNode }) {
  const [fontSize, setFontSizeState] = useState(FONT_SIZE_DEFAULT);
  const [loaded, setLoaded] = useState(false);

  // 初始化：从 AsyncStorage 读取
  useEffect(() => {
    AsyncStorage.getItem(FONT_SIZE_KEY).then((stored) => {
      if (stored) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed >= FONT_SIZE_MIN && parsed <= FONT_SIZE_MAX) {
          setFontSizeState(parsed);
        }
      }
      setLoaded(true);
    }).catch(() => {
      setLoaded(true);
    });
  }, []);

  // 持久化
  const setFontSize = useCallback((size: number) => {
    const clamped = Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, Math.round(size)));
    setFontSizeState(clamped);
    AsyncStorage.setItem(FONT_SIZE_KEY, String(clamped)).catch(() => {});
  }, []);

  const resetFontSize = useCallback(() => {
    setFontSizeState(FONT_SIZE_DEFAULT);
    AsyncStorage.removeItem(FONT_SIZE_KEY).catch(() => {});
  }, []);

  const scale = fontSize / FONT_SIZE_DEFAULT;

  return (
    <FontSizeContext.Provider value={{ fontSize, scale, setFontSize, resetFontSize, loaded }}>
      {children}
    </FontSizeContext.Provider>
  );
}

/** 获取字体大小上下文 */
export function useFontSize() {
  return useContext(FontSizeContext);
}

/** 辅助 hook: 根据基准大小返回缩放后的 fontSize */
export function useScaledSize(baseSize: number): number {
  const { scale } = useFontSize();
  return Math.round(baseSize * scale);
}
