/**
 * SkinContext - 主题换肤管理
 * 管理全局主题颜色：预设颜色 / 自定义图片 / 模糊度 / 颜色调节
 * 切换主题后自动应用到整个软件的所有页面
 */
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ===== 预设低饱和度主题颜色 =====
export const PRESET_THEMES = [
  { id: 'mint-white', name: '薄荷白巧', colors: ['#FFECAE', '#79BD6E'] },
  { id: 'red', name: '柔红', colors: ['#E8C5C0', '#D4A0A0'] },
  { id: 'orange', name: '暖橙', colors: ['#F0D5B8', '#E0B888'] },
  { id: 'yellow', name: '鹅黄', colors: ['#FDE8B6', '#FDCB6E'] },
  { id: 'green', name: '浅绿', colors: ['#C8DFC5', '#A8C8A0'] },
  { id: 'teal', name: '青碧', colors: ['#C0D8D4', '#A0C0B8'] },
  { id: 'blue', name: '淡蓝', colors: ['#C5D0E0', '#A0B0C8'] },
  { id: 'purple', name: '薄紫', colors: ['#D5C8E0', '#B8A8C8'] },
];

export type SkinConfig = {
  type: 'preset' | 'custom';
  presetId: string;
  customImageUri: string | null;
  blurRadius: number;
  customColors: string[];
};

// 默认主题（薄荷白巧）
export const DEFAULT_SKIN: SkinConfig = {
  type: 'preset',
  presetId: 'mint-white',
  customImageUri: null,
  blurRadius: 0,
  customColors: ['#FFECAE', '#79BD6E'],
};

// ===== 全局主题调色板 =====
// 从两个渐变颜色推导出一套完整的 UI 色板
export interface SkinPalette {
  // 主色 - 从第二个颜色（较深的）推导
  primary: string;
  primaryLight: string;
  primaryDark: string;
  // 背景色
  background: string;
  backgroundLight: string;
  cardBackground: string;
  // 强调色/装饰色
  accent: string;
  accentLight: string;
  // 文字色
  textPrimary: string;
  textSecondary: string;
  // Tab/选中色
  tabActive: string;
  tabInactive: string;
  // 边框色
  border: string;
  borderLight: string;
  // 渐变颜色（原始）
  gradientColors: [string, string];
}

// 将 hex 颜色转为 HSL
function hexToHSL(hex: string): { h: number; s: number; l: number } {
  let r = 0, g = 0, b = 0;
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    r = parseInt(cleanHex[0] + cleanHex[0], 16);
    g = parseInt(cleanHex[1] + cleanHex[1], 16);
    b = parseInt(cleanHex[2] + cleanHex[2], 16);
  } else {
    r = parseInt(cleanHex.substring(0, 2), 16);
    g = parseInt(cleanHex.substring(2, 4), 16);
    b = parseInt(cleanHex.substring(4, 6), 16);
  }
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// 从 HSL 生成 hex
function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// 从两个颜色推导完整的全局调色板
export function derivePalette(colors: [string, string]): SkinPalette {
  const [color1, color2] = colors;
  const hsl1 = hexToHSL(color1);
  const hsl2 = hexToHSL(color2);

  // 使用两个颜色的平均色相，偏向第二个颜色的色相
  const hue = hsl2.h;
  // 饱和度取两者的平均值，保持低饱和特性
  const saturation = Math.round((hsl1.s + hsl2.s) / 2);

  // primary = 第二个颜色（较深的主色）
  const primary = color2;
  // primaryLight = 主色提亮
  const primaryLight = hslToHex(hue, Math.min(saturation, 40), 88);
  // primaryDark = 主色加深
  const primaryDark = hslToHex(hue, Math.min(saturation + 5, 50), Math.max(hsl2.l - 12, 30));

  // accent = 更深一点用于强调
  const accent = hslToHex(hue, Math.min(saturation + 10, 55), Math.max(hsl2.l - 8, 35));
  const accentLight = hslToHex(hue, Math.min(saturation, 30), 92);

  // 背景 = 第一个颜色（较浅的）
  const backgroundLight = color1;
  const background = hslToHex(hue, Math.min(saturation, 20), 96);
  const cardBackground = '#FFFFFF';

  // 文字
  const textPrimary = '#1C1917';
  const textSecondary = '#78716c';

  // Tab
  const tabActive = primary;
  const tabInactive = '#B2BEC3';

  // 边框
  const border = hslToHex(hue, Math.min(saturation, 25), 88);
  const borderLight = hslToHex(hue, Math.min(saturation, 15), 94);

  return {
    primary,
    primaryLight,
    primaryDark,
    background,
    backgroundLight,
    cardBackground,
    accent,
    accentLight,
    textPrimary,
    textSecondary,
    tabActive,
    tabInactive,
    border,
    borderLight,
    gradientColors: colors,
  };
}

interface SkinContextType {
  skin: SkinConfig;
  palette: SkinPalette;
  setPresetTheme: (presetId: string) => void;
  setCustomImage: (uri: string | null) => void;
  setBlurRadius: (radius: number) => void;
  setCustomColor: (index: 0 | 1, color: string) => void;
  resetToDefault: () => void;
}

const defaultPalette = derivePalette(DEFAULT_SKIN.customColors as [string, string]);

const SKIN_STORAGE_KEY = 'app_skin_config';

const SkinContext = createContext<SkinContextType>({
  skin: DEFAULT_SKIN,
  palette: defaultPalette,
  setPresetTheme: () => {},
  setCustomImage: () => {},
  setBlurRadius: () => {},
  setCustomColor: () => {},
  resetToDefault: () => {},
});

export function SkinProvider({ children }: { children: React.ReactNode }) {
  const [skin, setSkin] = useState<SkinConfig>(DEFAULT_SKIN);
  const [loaded, setLoaded] = useState(false);

  // 从 skin.customColors 实时计算全局调色板
  const palette = useMemo(() => {
    return derivePalette(skin.customColors as [string, string]);
  }, [skin.customColors]);

  // 加载保存的皮肤配置
  useEffect(() => {
    AsyncStorage.getItem(SKIN_STORAGE_KEY).then((saved) => {
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setSkin({ ...DEFAULT_SKIN, ...parsed });
        } catch (e) {
          console.error('加载皮肤配置失败:', e);
        }
      }
      setLoaded(true);
    });
  }, []);

  // 保存皮肤配置
  const saveSkin = useCallback(async (newSkin: SkinConfig) => {
    setSkin(newSkin);
    try {
      await AsyncStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(newSkin));
    } catch (e) {
      console.error('保存皮肤配置失败:', e);
    }
  }, []);

  const setPresetTheme = useCallback((presetId: string) => {
    const preset = PRESET_THEMES.find((t) => t.id === presetId);
    if (preset) {
      saveSkin({
        type: 'preset',
        presetId,
        customImageUri: null,
        blurRadius: 0,
        customColors: preset.colors,
      });
    }
  }, [saveSkin]);

  const setCustomImage = useCallback((uri: string | null) => {
    setSkin((prev) => {
      const next = {
        ...prev,
        type: 'custom' as const,
        presetId: '',
        customImageUri: uri,
      };
      AsyncStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const setBlurRadius = useCallback((radius: number) => {
    setSkin((prev) => {
      const next = { ...prev, blurRadius: radius };
      AsyncStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const setCustomColor = useCallback((index: 0 | 1, color: string) => {
    setSkin((prev) => {
      const newColors = [...prev.customColors];
      newColors[index] = color;
      const next = { ...prev, customColors: newColors };
      AsyncStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetToDefault = useCallback(() => {
    saveSkin(DEFAULT_SKIN);
  }, [saveSkin]);

  if (!loaded) return null; // 等待加载完成

  return (
    <SkinContext.Provider
      value={{ skin, palette, setPresetTheme, setCustomImage, setBlurRadius, setCustomColor, resetToDefault }}
    >
      {children}
    </SkinContext.Provider>
  );
}

export function useSkin() {
  return useContext(SkinContext);
}
