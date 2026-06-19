import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';

// 设置存储 key
const SETTINGS_KEY = 'app_settings';

// 默认设置
const defaultSettings = {
  fontSize: 'medium', // small, medium, large
  language: 'zh-CN',
  themeMode: 'system', // light, dark, system
  notificationEnabled: true,
  soundEnabled: true,
};

// 语言选项
const LANGUAGES = [
  { code: 'zh-CN', name: '简体中文' },
  { code: 'zh-TW', name: '繁體中文' },
  { code: 'en-US', name: 'English' },
  { code: 'ja-JP', name: '日本語' },
];

// 字体大小选项
const FONT_SIZES = [
  { value: 'small', label: '小' },
  { value: 'medium', label: '中' },
  { value: 'large', label: '大' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [settings, setSettings] = useState(defaultSettings);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showFontSizeModal, setShowFontSizeModal] = useState(false);
  const [cacheSize, setCacheSize] = useState('12.5 MB');
  const [appVersion] = useState('1.0.0');

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      if (stored) {
        setSettings({ ...defaultSettings, ...JSON.parse(stored) });
      }
    } catch (error) {
      console.error('加载设置失败:', error);
    }
  };

  const saveSettings = async (newSettings: typeof defaultSettings) => {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('保存设置失败:', error);
    }
  };

  const calculateCacheSize = () => {
    // 模拟计算缓存大小
    const randomSize = (Math.random() * 20 + 5).toFixed(1);
    setCacheSize(`${randomSize} MB`);
  };

  useEffect(() => {
    loadSettings();
    calculateCacheSize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFontSizeChange = (size: string) => {
    saveSettings({ ...settings, fontSize: size });
    setShowFontSizeModal(false);
    Toast.show({ type: 'success', text1: '设置成功', text2: `字体大小已设为${FONT_SIZES.find(f => f.value === size)?.label}` });
  };

  const handleLanguageChange = (code: string) => {
    saveSettings({ ...settings, language: code });
    setShowLanguageModal(false);
    Toast.show({ type: 'success', text1: '设置成功', text2: `语言已设为${LANGUAGES.find(l => l.code === code)?.name}` });
  };

  const handleThemeModeChange = (mode: string) => {
    saveSettings({ ...settings, themeMode: mode });
    const modeNames: Record<string, string> = { light: '浅色模式', dark: '深色模式', system: '跟随系统' };
    Toast.show({ type: 'success', text1: '设置成功', text2: `已切换为${modeNames[mode]}` });
  };

  const clearCache = () => {
    Toast.show({ type: 'success', text1: '清除成功', text2: '缓存已清除' });
    setCacheSize('0 MB');
  };

  const getLanguageName = (code: string) => {
    return LANGUAGES.find(l => l.code === code)?.name || '简体中文';
  };

  const getFontSizeLabel = (size: string) => {
    return FONT_SIZES.find(f => f.value === size)?.label || '中';
  };

  const getThemeModeLabel = (mode: string) => {
    const labels: Record<string, string> = { light: '浅色', dark: '深色', system: '跟随系统' };
    return labels[mode] || '跟随系统';
  };

  return (
    <Screen>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <FontAwesome6 name="arrow-left" size={20} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>设置</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* 个性化设置 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>个性化设置</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={() => setShowFontSizeModal(true)}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="font" size={18} color={theme.primary} />
              <Text style={styles.menuText}>文字大小</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={styles.menuValue}>{getFontSizeLabel(settings.fontSize)}</Text>
              <FontAwesome6 name="chevron-right" size={14} color="#ccc" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => setShowLanguageModal(true)}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="language" size={18} color={theme.primary} />
              <Text style={styles.menuText}>语言</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={styles.menuValue}>{getLanguageName(settings.language)}</Text>
              <FontAwesome6 name="chevron-right" size={14} color="#ccc" />
            </View>
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="moon" size={18} color={theme.primary} />
              <Text style={styles.menuText}>模式跟随</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={styles.menuValue}>{getThemeModeLabel(settings.themeMode)}</Text>
            </View>
          </View>

          <View style={styles.themeButtons}>
            <TouchableOpacity 
              style={[styles.themeButton, settings.themeMode === 'light' && styles.themeButtonActive]}
              onPress={() => handleThemeModeChange('light')}
            >
              <FontAwesome6 name="sun" size={16} color={settings.themeMode === 'light' ? '#fff' : '#666'} />
              <Text style={[styles.themeButtonText, settings.themeMode === 'light' && styles.themeButtonTextActive]}>浅色</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.themeButton, settings.themeMode === 'dark' && styles.themeButtonActive]}
              onPress={() => handleThemeModeChange('dark')}
            >
              <FontAwesome6 name="moon" size={16} color={settings.themeMode === 'dark' ? '#fff' : '#666'} />
              <Text style={[styles.themeButtonText, settings.themeMode === 'dark' && styles.themeButtonTextActive]}>深色</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.themeButton, settings.themeMode === 'system' && styles.themeButtonActive]}
              onPress={() => handleThemeModeChange('system')}
            >
              <FontAwesome6 name="circle-half-stroke" size={16} color={settings.themeMode === 'system' ? '#fff' : '#666'} />
              <Text style={[styles.themeButtonText, settings.themeMode === 'system' && styles.themeButtonTextActive]}>系统</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 通知设置 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>通知设置</Text>
          
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="bell" size={18} color={theme.primary} />
              <Text style={styles.menuText}>消息弹窗</Text>
            </View>
            <Switch
              value={settings.notificationEnabled}
              onValueChange={(value) => {
                saveSettings({ ...settings, notificationEnabled: value });
                Toast.show({ type: 'success', text1: '设置成功', text2: value ? '已开启消息弹窗' : '已关闭消息弹窗' });
              }}
              trackColor={{ false: '#ccc', true: theme.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="volume-high" size={18} color={theme.primary} />
              <Text style={styles.menuText}>声音提示</Text>
            </View>
            <Switch
              value={settings.soundEnabled}
              onValueChange={(value) => {
                saveSettings({ ...settings, soundEnabled: value });
                Toast.show({ type: 'success', text1: '设置成功', text2: value ? '已开启声音提示' : '已关闭声音提示' });
              }}
              trackColor={{ false: '#ccc', true: theme.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* 存储管理 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>存储管理</Text>
          
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="hard-drive" size={18} color={theme.primary} />
              <Text style={styles.menuText}>占用内存</Text>
            </View>
            <Text style={styles.menuValue}>{cacheSize}</Text>
          </View>

          <TouchableOpacity style={styles.clearCacheButton} onPress={clearCache}>
            <FontAwesome6 name="trash" size={16} color="#EF4444" />
            <Text style={styles.clearCacheText}>清除缓存</Text>
          </TouchableOpacity>
        </View>

        {/* 关于 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>关于</Text>
          
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="circle-info" size={18} color={theme.primary} />
              <Text style={styles.menuText}>版本</Text>
            </View>
            <Text style={styles.menuValue}>v{appVersion}</Text>
          </View>

          <TouchableOpacity style={styles.menuItem} onPress={() => {
            Toast.show({ type: 'info', text1: '会议录音助手', text2: '智能记录，高效工作' });
          }}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="heart" size={18} color={theme.primary} />
              <Text style={styles.menuText}>关于我们</Text>
            </View>
            <FontAwesome6 name="chevron-right" size={14} color="#ccc" />
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* 字体大小选择弹窗 */}
      {showFontSizeModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>选择字体大小</Text>
            {FONT_SIZES.map((item) => (
              <TouchableOpacity 
                key={item.value}
                style={[styles.modalOption, settings.fontSize === item.value && styles.modalOptionActive]} 
                onPress={() => handleFontSizeChange(item.value)}
              >
                <Text style={[styles.modalOptionText, settings.fontSize === item.value && styles.modalOptionTextActive]}>
                  {item.label}
                </Text>
                {settings.fontSize === item.value && (
                  <FontAwesome6 name="check" size={16} color={theme.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => setShowFontSizeModal(false)}
            >
              <Text style={styles.modalCloseText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 语言选择弹窗 */}
      {showLanguageModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>选择语言</Text>
            {LANGUAGES.map((item) => (
              <TouchableOpacity 
                key={item.code}
                style={[styles.modalOption, settings.language === item.code && styles.modalOptionActive]} 
                onPress={() => handleLanguageChange(item.code)}
              >
                <Text style={[styles.modalOptionText, settings.language === item.code && styles.modalOptionTextActive]}>
                  {item.name}
                </Text>
                {settings.language === item.code && (
                  <FontAwesome6 name="check" size={16} color={theme.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => setShowLanguageModal(false)}
            >
              <Text style={styles.modalCloseText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontSize: 13,
    color: '#999',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuText: {
    fontSize: 15,
    color: '#333',
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuValue: {
    fontSize: 14,
    color: '#999',
  },
  themeButtons: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  themeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
  },
  themeButtonActive: {
    backgroundColor: '#667eea',
  },
  themeButtonText: {
    fontSize: 13,
    color: '#666',
  },
  themeButtonTextActive: {
    color: '#fff',
    fontWeight: '500',
  },
  clearCacheButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  clearCacheText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '500',
  },
  bottomSpace: {
    height: 40,
  },
  // Modal 样式
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  modalOptionActive: {
    backgroundColor: '#F0F4FF',
  },
  modalOptionText: {
    fontSize: 15,
    color: '#333',
  },
  modalOptionTextActive: {
    color: '#667eea',
    fontWeight: '500',
  },
  modalCloseButton: {
    marginTop: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  modalCloseText: {
    fontSize: 15,
    color: '#999',
  },
});
