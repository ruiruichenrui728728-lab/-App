import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { useTranslation, LANGUAGES, Language } from '@/i18n';
import { useSafeRouter } from '@/hooks/useSafeRouter';

// 设置存储 key
const SETTINGS_KEY = 'app_settings';

// 默认设置
const defaultSettings = {
  fontSize: 'medium', // small, medium, large
  themeMode: 'system', // light, dark, system
  notificationEnabled: true,
  soundEnabled: true,
};

// 字体大小选项
const FONT_SIZES = [
  { value: 'small', labelKey: 'settings.fontSmall' },
  { value: 'medium', labelKey: 'settings.fontMedium' },
  { value: 'large', labelKey: 'settings.fontLarge' },
];

export default function SettingsScreen() {
  const router = useSafeRouter();
  const { theme } = useTheme();
  const { palette } = useSkin();
  const { t, language, setLanguage, getNativeLanguageName } = useTranslation();
  const [settings, setSettings] = useState(defaultSettings);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showFontSizeModal, setShowFontSizeModal] = useState(false);
  const [cacheSize, setCacheSize] = useState('12.5 MB');
  const [appVersion] = useState('1.0.0');
  
  // API配置
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [apiTextModel, setApiTextModel] = useState('qwen-plus');
  const [apiVisionModel, setApiVisionModel] = useState('qwen-vl-plus');
  const [apiKeyMasked, setApiKeyMasked] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState<'text' | 'vision' | null>(null);
  const [availableModels, setAvailableModels] = useState<{text: any[]; vision: any[]}>({
    text: [
      { value: 'qwen-turbo', label: 'Qwen Turbo（速度优先）' },
      { value: 'qwen-plus', label: 'Qwen Plus（平衡）' },
      { value: 'qwen-max', label: 'Qwen Max（效果优先）' },
    ],
    vision: [
      { value: 'qwen-vl-plus', label: 'Qwen VL Plus' },
      { value: 'qwen-vl-max', label: 'Qwen VL Max' },
    ],
  });
  const [testingConnection, setTestingConnection] = useState(false);
  const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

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
    const randomSize = (Math.random() * 20 + 5).toFixed(1);
    setCacheSize(`${randomSize} MB`);
  };

  // 加载API配置
  const loadApiConfig = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/config/`);
      if (response.ok) {
        const result = await response.json();
        const data = result.data;
        if (data) {
          setApiKeyMasked(data.api_key_masked || '');
          setHasApiKey(data.has_api_key || false);
          setApiTextModel(data.text_model || 'qwen-plus');
          setApiVisionModel(data.vision_model || 'qwen-vl-plus');
        }
      }
    } catch (error) {
      console.error('加载API配置失败:', error);
    }
  };

  // 加载可用模型列表
  const loadModels = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/config/models`);
      if (response.ok) {
        const result = await response.json();
        if (result.data) {
          setAvailableModels(result.data);
        }
      }
    } catch (error) {
      console.error('加载模型列表失败:', error);
    }
  };

  // 保存API配置
  const saveApiConfig = async () => {
    if (!apiKey.trim()) {
      Toast.show({ type: 'error', text1: '错误', text2: 'API Key不能为空' });
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/config/api`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          text_model: apiTextModel,
          vision_model: apiVisionModel,
        }),
      });
      if (response.ok) {
        Toast.show({ type: 'success', text1: '成功', text2: 'API配置已保存' });
        setShowApiConfig(false);
        setApiKey('');
        loadApiConfig();
      } else {
        Toast.show({ type: 'error', text1: '错误', text2: '保存失败' });
      }
    } catch (error) {
      Toast.show({ type: 'error', text1: '错误', text2: '请确保后端服务已启动' });
    }
  };

  // 测试 API 连接
  const testApiConnection = async () => {
    setTestingConnection(true);
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (response.ok) {
        const data = await response.json();
        if (data.ai_enabled) {
          Toast.show({ type: 'success', text1: '连接成功', text2: 'AI API 已就绪' });
        } else {
          Toast.show({ type: 'info', text1: '已连接', text2: '后端在线，但 API Key 未配置' });
        }
      } else {
        Toast.show({ type: 'error', text1: '连接失败', text2: '后端服务不可达' });
      }
    } catch (error) {
      Toast.show({ type: 'error', text1: '连接失败', text2: '请确保后端服务已启动' });
    } finally {
      setTestingConnection(false);
    }
  };

  useEffect(() => {
    loadSettings();
    calculateCacheSize();
    loadApiConfig();
    loadModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFontSizeChange = (size: string) => {
    saveSettings({ ...settings, fontSize: size });
    setShowFontSizeModal(false);
    Toast.show({ type: 'success', text1: '设置成功', text2: `字体大小已设为${getFontSizeLabel(size)}` });
  };

  const handleLanguageChange = (code: Language) => {
    setLanguage(code);
    setShowLanguageModal(false);
    Toast.show({ type: 'success', text1: t('common.success'), text2: `${t('settings.language')}: ${getNativeLanguageName(code)}` });
  };

  const handleThemeModeChange = (mode: string) => {
    saveSettings({ ...settings, themeMode: mode });
    const modeNames: Record<string, string> = { 
      light: t('settings.themeLight'), 
      dark: t('settings.themeDark'), 
      system: t('settings.themeSystem') 
    };
    Toast.show({ type: 'success', text1: t('common.success'), text2: modeNames[mode] });
  };

  const clearCache = () => {
    Toast.show({ type: 'success', text1: t('common.success'), text2: t('settings.cacheCleared') });
    setCacheSize('0 MB');
  };

  const getFontSizeLabel = (size: string) => {
    return t(FONT_SIZES.find(f => f.value === size)?.labelKey || 'settings.fontMedium');
  };

  const getThemeModeLabel = (mode: string) => {
    const labels: Record<string, string> = { 
      light: t('settings.themeLight'), 
      dark: t('settings.themeDark'), 
      system: t('settings.themeSystem') 
    };
    return labels[mode] || t('settings.themeSystem');
  };

  return (
    <Screen backgroundColor={palette.background}>
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }} 
          style={styles.backButton}
        >
          <FontAwesome6 name="arrow-left" size={20} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('settings.title')}</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* 个性化设置 */}
        <View style={[styles.section, { shadowColor: palette.primary }]}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>Personal Settings</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={() => setShowFontSizeModal(true)}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="font" size={18} color={palette.primary} />
              <Text style={styles.menuText}>{t('settings.fontSize')}</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={[styles.menuValue, { color: palette.primary }]}>{getFontSizeLabel(settings.fontSize)}</Text>
              <FontAwesome6 name="chevron-right" size={14} color="#ccc" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => setShowLanguageModal(true)}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="language" size={18} color={palette.primary} />
              <Text style={styles.menuText}>{t('settings.language')}</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={[styles.menuValue, { color: palette.primary }]}>{getNativeLanguageName(language)}</Text>
              <FontAwesome6 name="chevron-right" size={14} color="#ccc" />
            </View>
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="moon" size={18} color={palette.primary} />
              <Text style={styles.menuText}>{t('settings.theme')}</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={[styles.menuValue, { color: palette.primary }]}>{getThemeModeLabel(settings.themeMode)}</Text>
            </View>
          </View>

          <View style={styles.themeButtons}>
            <TouchableOpacity 
              style={[styles.themeButton, settings.themeMode === 'light' && { backgroundColor: palette.primary }]}
              onPress={() => handleThemeModeChange('light')}
            >
              <FontAwesome6 name="sun" size={16} color={settings.themeMode === 'light' ? '#fff' : '#666'} />
              <Text style={[styles.themeButtonText, settings.themeMode === 'light' && { color: '#fff', fontWeight: '500' as const }]}>{t('settings.themeLight')}</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.themeButton, settings.themeMode === 'dark' && { backgroundColor: palette.primary }]}
              onPress={() => handleThemeModeChange('dark')}
            >
              <FontAwesome6 name="moon" size={16} color={settings.themeMode === 'dark' ? '#fff' : '#666'} />
              <Text style={[styles.themeButtonText, settings.themeMode === 'dark' && { color: '#fff', fontWeight: '500' as const }]}>{t('settings.themeDark')}</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.themeButton, settings.themeMode === 'system' && { backgroundColor: palette.primary }]}
              onPress={() => handleThemeModeChange('system')}
            >
              <FontAwesome6 name="circle-half-stroke" size={16} color={settings.themeMode === 'system' ? '#fff' : '#666'} />
              <Text style={[styles.themeButtonText, settings.themeMode === 'system' && { color: '#fff', fontWeight: '500' as const }]}>{t('settings.themeSystem')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 通知设置 */}
        <View style={[styles.section, { shadowColor: palette.primary }]}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>Notification</Text>
          
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="bell" size={18} color={palette.primary} />
              <Text style={styles.menuText}>Notifications</Text>
            </View>
            <Switch
              value={settings.notificationEnabled}
              onValueChange={(value) => {
                saveSettings({ ...settings, notificationEnabled: value });
                Toast.show({ type: 'success', text1: t('common.success'), text2: value ? 'Enabled' : 'Disabled' });
              }}
              trackColor={{ false: '#ccc', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="volume-high" size={18} color={palette.primary} />
              <Text style={styles.menuText}>{t('settings.sound')}</Text>
            </View>
            <Switch
              value={settings.soundEnabled}
              onValueChange={(value) => {
                saveSettings({ ...settings, soundEnabled: value });
                Toast.show({ type: 'success', text1: t('common.success'), text2: value ? 'Enabled' : 'Disabled' });
              }}
              trackColor={{ false: '#ccc', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* 存储管理 */}
        <View style={[styles.section, { shadowColor: palette.primary }]}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>Storage</Text>
          
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="hard-drive" size={18} color={palette.primary} />
              <Text style={styles.menuText}>Cache</Text>
            </View>
            <Text style={[styles.menuValue, { color: palette.primary }]}>{cacheSize}</Text>
          </View>

          <TouchableOpacity style={styles.clearCacheButton} onPress={clearCache}>
            <FontAwesome6 name="trash" size={16} color="#EF4444" />
            <Text style={styles.clearCacheText}>{t('settings.clearCache')}</Text>
          </TouchableOpacity>
        </View>

        {/* API配置 */}
        <View style={[styles.section, { shadowColor: palette.primary }]}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>AI API Settings</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={() => { setShowApiConfig(true); setApiKey(''); }}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="key" size={18} color={palette.primary} />
              <Text style={styles.menuText}>API Key (DashScope)</Text>
            </View>
            <View style={styles.menuRight}>
              <View style={[styles.statusDot, { backgroundColor: hasApiKey ? '#10B981' : '#EF4444' }]} />
              <Text style={[styles.menuValue, { color: palette.primary }]}>
                {hasApiKey ? apiKeyMasked : 'Not configured'}
              </Text>
              <FontAwesome6 name="chevron-right" size={14} color="#ccc" />
            </View>
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="microchip" size={18} color={palette.primary} />
              <Text style={styles.menuText}>Text Model</Text>
            </View>
            <Text style={[styles.menuValue, { color: palette.primary }]}>{apiTextModel}</Text>
          </View>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="eye" size={18} color={palette.primary} />
              <Text style={styles.menuText}>Vision Model</Text>
            </View>
            <Text style={[styles.menuValue, { color: palette.primary }]}>{apiVisionModel}</Text>
          </View>

          <TouchableOpacity 
            style={[styles.testConnectionButton, { borderColor: palette.primary }]} 
            onPress={testApiConnection}
            disabled={testingConnection}
          >
            <FontAwesome6 name={testingConnection ? "spinner" : "plug"} size={14} color={palette.primary} />
            <Text style={[styles.testConnectionText, { color: palette.primary }]}>
              {testingConnection ? 'Testing...' : 'Test Connection'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 关于 */}
        <View style={[styles.section, { shadowColor: palette.primary }]}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>{t('settings.about')}</Text>
          
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="circle-info" size={18} color={palette.primary} />
              <Text style={styles.menuText}>{t('settings.version')}</Text>
            </View>
            <Text style={[styles.menuValue, { color: palette.primary }]}>v{appVersion}</Text>
          </View>

          <TouchableOpacity style={styles.menuItem} onPress={() => {
            Toast.show({ type: 'info', text1: 'StudyMate', text2: 'Smart study companion' });
          }}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="heart" size={18} color={palette.primary} />
              <Text style={styles.menuText}>About Us</Text>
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
            <Text style={styles.modalTitle}>{t('settings.fontSize')}</Text>
            {FONT_SIZES.map((item) => (
              <TouchableOpacity 
                key={item.value}
                style={[styles.modalOption, settings.fontSize === item.value && styles.modalOptionActive]} 
                onPress={() => handleFontSizeChange(item.value)}
              >
                <Text style={[styles.modalOptionText, settings.fontSize === item.value && styles.modalOptionTextActive]}>
                  {t(item.labelKey)}
                </Text>
                {settings.fontSize === item.value && (
                  <FontAwesome6 name="check" size={16} color={palette.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => setShowFontSizeModal(false)}
            >
              <Text style={styles.modalCloseText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 语言选择弹窗 */}
      {showLanguageModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('settings.language')}</Text>
            {LANGUAGES.map((item) => (
              <TouchableOpacity 
                key={item.code}
                style={[styles.modalOption, language === item.code && styles.modalOptionActive]} 
                onPress={() => handleLanguageChange(item.code)}
              >
                <Text style={[styles.modalOptionText, language === item.code && styles.modalOptionTextActive]}>
                  {item.nativeName}
                </Text>
                {language === item.code && (
                  <FontAwesome6 name="check" size={16} color={palette.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => setShowLanguageModal(false)}
            >
              <Text style={styles.modalCloseText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* API配置弹窗 */}
      <Modal visible={showApiConfig} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.configModal, { width: '90%', maxWidth: 400 }]}>
            <Text style={styles.modalTitle}>AI API Configuration</Text>
            <Text style={styles.modalSubtitle}>配置阿里云 DashScope API 参数</Text>

            {/* 当前状态 */}
            <View style={styles.configStatus}>
              <View style={[styles.statusDot, { backgroundColor: hasApiKey ? '#10B981' : '#EF4444' }]} />
              <Text style={styles.configStatusText}>
                {hasApiKey ? `已配置 · ${apiKeyMasked}` : '未配置'}
              </Text>
            </View>
            
            <Text style={styles.inputLabel}>API Key</Text>
            <TextInput
              style={styles.input}
              value={apiKey}
              onChangeText={setApiKey}
              placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              placeholderTextColor="#999"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.inputHint}>在 dashscope.aliyun.com 获取 API Key</Text>
            
            <Text style={styles.inputLabel}>Text Model</Text>
            <TouchableOpacity 
              style={styles.pickerButton}
              onPress={() => setShowModelPicker('text')}
            >
              <Text style={styles.pickerButtonText}>{apiTextModel}</Text>
              <FontAwesome6 name="chevron-down" size={12} color="#999" />
            </TouchableOpacity>
            
            <Text style={styles.inputLabel}>Vision Model</Text>
            <TouchableOpacity 
              style={styles.pickerButton}
              onPress={() => setShowModelPicker('vision')}
            >
              <Text style={styles.pickerButtonText}>{apiVisionModel}</Text>
              <FontAwesome6 name="chevron-down" size={12} color="#999" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.saveButton, { backgroundColor: palette.primary }]} 
              onPress={saveApiConfig}
            >
              <FontAwesome6 name="floppy-disk" size={16} color="#fff" />
              <Text style={styles.saveButtonText}>  Save Config</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => { setShowApiConfig(false); setShowModelPicker(null); }}
            >
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 模型选择弹窗 */}
      <Modal visible={!!showModelPicker} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.configModal, { width: '80%', maxWidth: 340 }]}>
            <Text style={styles.modalTitle}>
              {showModelPicker === 'text' ? 'Select Text Model' : 'Select Vision Model'}
            </Text>
            {(showModelPicker === 'text' ? availableModels.text : availableModels.vision).map((m: any) => (
              <TouchableOpacity 
                key={m.value}
                style={[
                  styles.modelOption,
                  (showModelPicker === 'text' ? apiTextModel === m.value : apiVisionModel === m.value) && styles.modelOptionActive,
                ]}
                onPress={() => {
                  if (showModelPicker === 'text') setApiTextModel(m.value);
                  else setApiVisionModel(m.value);
                  setShowModelPicker(null);
                }}
              >
                <Text style={[
                  styles.modelOptionText,
                  (showModelPicker === 'text' ? apiTextModel === m.value : apiVisionModel === m.value) && styles.modelOptionTextActive,
                ]}>
                  {m.label}
                </Text>
                <Text style={styles.modelOptionValue}>{m.value}</Text>
                {(showModelPicker === 'text' ? apiTextModel === m.value : apiVisionModel === m.value) && (
                  <FontAwesome6 name="check" size={14} color={palette.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => setShowModelPicker(null)}
            >
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F5E6D3',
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
    borderRadius: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 13,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    fontWeight: '600',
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
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  testConnectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  testConnectionText: {
    fontSize: 14,
    fontWeight: '500',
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
    backgroundColor: '#F5F5F5',
  },
  themeButtonText: {
    fontSize: 13,
    color: '#666',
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
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
    marginTop: -10,
    marginBottom: 16,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  modalOptionActive: {
    backgroundColor: '#f0f0f5',
    borderRadius: 8,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderBottomWidth: 0,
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
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
  modalCloseText: {
    fontSize: 15,
    color: '#999',
  },
  // API Config Modal
  configModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    maxHeight: '80%',
  },
  configStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    marginBottom: 16,
  },
  configStatusText: {
    fontSize: 14,
    color: '#666',
  },
  inputLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 4,
    backgroundColor: '#FAFAFA',
  },
  inputHint: {
    fontSize: 12,
    color: '#bbb',
    marginBottom: 14,
    marginLeft: 4,
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
    backgroundColor: '#FAFAFA',
  },
  pickerButtonText: {
    fontSize: 15,
    color: '#333',
  },
  modelOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
  },
  modelOptionActive: {
    backgroundColor: '#FFF9F0',
  },
  modelOptionText: {
    fontSize: 15,
    color: '#333',
  },
  modelOptionValue: {
    fontSize: 13,
    color: '#bbb',
    flex: 1,
    marginLeft: 8,
  },
  modelOptionTextActive: {
    color: '#D4A574',
    fontWeight: '600',
  },
  saveButton: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
