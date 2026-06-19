/**
 * Theme Context
 * 提供主题相关的上下文
 */

import React, { createContext, useContext } from 'react';
import { useTheme as useThemeHook } from '@/hooks/useTheme';

// Theme context 类型
interface ThemeContextType {
  theme: {
    [key: string]: string;
  };
  isDark: boolean;
}

// 创建 context
const ThemeContext = createContext<ThemeContextType>({
  theme: {} as any,
  isDark: false,
});

// Provider 组件
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, isDark } = useThemeHook();
  
  return (
    <ThemeContext.Provider value={{ theme, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

// 自定义 hook
export function useTheme() {
  return useContext(ThemeContext);
}
