import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { zh } from './zh';
import { en } from './en';
import { zhTW } from './zhTW';
import { ja } from './ja';
import { ko } from './ko';
import { fr } from './fr';
import { de } from './de';
import { es } from './es';
import { ru } from './ru';
import { ar } from './ar';
import { pt } from './pt';
import { it } from './it';

// 语言类型
export type Language = 'zh-CN' | 'zh-TW' | 'en-US' | 'ja-JP' | 'ko-KR' | 'fr-FR' | 'de-DE' | 'es-ES' | 'ru-RU' | 'ar-SA' | 'pt-BR' | 'it-IT';

// 语言映射
const LANGUAGES: { code: Language; name: string; nativeName: string }[] = [
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文' },
  { code: 'en-US', name: 'English', nativeName: 'English' },
  { code: 'ja-JP', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko-KR', name: 'Korean', nativeName: '한국어' },
  { code: 'fr-FR', name: 'French', nativeName: 'Français' },
  { code: 'de-DE', name: 'German', nativeName: 'Deutsch' },
  { code: 'es-ES', name: 'Spanish', nativeName: 'Español' },
  { code: 'ru-RU', name: 'Russian', nativeName: 'Русский' },
  { code: 'ar-SA', name: 'Arabic', nativeName: 'العربية' },
  { code: 'pt-BR', name: 'Portuguese', nativeName: 'Português' },
  { code: 'it-IT', name: 'Italian', nativeName: 'Italiano' },
];

// 翻译类型
type Translation = typeof zh;

// 翻译内容
const translations: Record<Language, Translation> = {
  'zh-CN': zh,
  'zh-TW': zhTW, // 繁体中文
  'en-US': en,
  'ja-JP': ja, // 日语
  'ko-KR': ko, // 韩语
  'fr-FR': fr, // 法语
  'de-DE': de, // 德语
  'es-ES': es, // 西班牙语
  'ru-RU': ru, // 俄语
  'ar-SA': ar, // 阿拉伯语
  'pt-BR': pt, // 葡萄牙语
  'it-IT': it, // 意大利语
};

// 设置存储 key
const SETTINGS_KEY = 'app_settings';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  LANGUAGES: typeof LANGUAGES;
  getLanguageName: (code: Language) => string;
  getNativeLanguageName: (code: Language) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// 默认语言
const DEFAULT_LANGUAGE: Language = 'zh-CN';

// 支持的语言列表
export const SUPPORTED_LANGUAGES: Language[] = [
  'zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR', 'fr-FR', 'de-DE', 'es-ES', 'ru-RU', 'ar-SA', 'pt-BR', 'it-IT'
];

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);
  const [isLoaded, setIsLoaded] = useState(false);

  // 加载保存的语言设置
  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = async () => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      if (stored) {
        const settings = JSON.parse(stored);
        if (settings.language && translations[settings.language as Language]) {
          setLanguageState(settings.language);
        }
      }
    } catch (error) {
      console.error('Failed to load language setting:', error);
    } finally {
      setIsLoaded(true);
    }
  };

  const setLanguage = async (lang: Language) => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      const settings = stored ? JSON.parse(stored) : {};
      settings.language = lang;
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setLanguageState(lang);
    } catch (error) {
      console.error('Failed to save language setting:', error);
    }
  };

  // 翻译函数
  const t = (key: string, params?: Record<string, string | number>): string => {
    const keys = key.split('.');
    let value: any = translations[language];

    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        console.warn(`Translation key not found: ${key}`);
        return key;
      }
    }

    // 如果是数组，直接返回（用于随机选择）
    if (Array.isArray(value)) {
      return value.join('|');
    }

    if (typeof value !== 'string') {
      console.warn(`Translation value is not a string: ${key}`);
      return key;
    }

    // 替换参数
    if (params) {
      return value.replace(/\{(\w+)\}/g, (_, paramKey) => {
        return params[paramKey]?.toString() ?? `{${paramKey}}`;
      });
    }

    return value;
  };

  const getLanguageName = (code: Language): string => {
    return LANGUAGES.find(l => l.code === code)?.name ?? 'English';
  };

  const getNativeLanguageName = (code: Language): string => {
    return LANGUAGES.find(l => l.code === code)?.nativeName ?? 'English';
  };

  if (!isLoaded) {
    return null;
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        LANGUAGES,
        getLanguageName,
        getNativeLanguageName,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
}

// 导出语言列表供设置页面使用
export { LANGUAGES };
