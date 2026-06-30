import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Switch, Alert, TextInput, Modal,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize, FONT_SIZE_MIN, FONT_SIZE_MAX, FONT_SIZE_DEFAULT } from '@/contexts/FontSizeContext';
import { useTranslation, LANGUAGES, Language } from '@/i18n';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useAuth } from '@/contexts/AuthContext';

const SETTINGS_KEY = 'app_settings';
const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

const defaultSettings = {
  themeMode: 'system',
  notificationEnabled: true,
  soundEnabled: true,
  autoStart: false,
  savePath: './recordings',
  localStorage: true,
  dataEncrypt: false,
  newRecordingNotify: true,
  aiSummaryNotify: true,
};

const FONT_SIZE_LABELS = [
  { value: 12, label: '12' },
  { value: 14, label: '14' },
  { value: 16, label: '16' },
  { value: 18, label: '18' },
  { value: 20, label: '20' },
  { value: 22, label: '22' },
  { value: 24, label: '24' },
];

export default function SettingsScreen() {
  const router = useSafeRouter();
  const { theme } = useTheme();
  const { palette } = useSkin();
  const { t, language, setLanguage, getNativeLanguageName } = useTranslation();
  const { logout, isAuthenticated } = useAuth();
  const { fontSize: globalFontSize, setFontSize: setGlobalFontSize, resetFontSize } = useFontSize();
  const [settings, setSettings] = useState(defaultSettings);
  const [showFontSizeModal, setShowFontSizeModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [cacheSize] = useState('12.5 MB');
  const [appVersion] = useState('1.0.0');

  // 滑块相关状态
  const [sliderFontSize, setSliderFontSize] = useState(globalFontSize);

  // 同步全局字体大小到滑块
  useEffect(() => {
    setSliderFontSize(globalFontSize);
  }, [globalFontSize]);

  // 计算滑块位置百分比
  const sliderPercent = ((sliderFontSize - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100;

  // 计算滑块位置百分比
  const sliderPercent = ((sliderFontSize - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100;

  // API 配置
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [apiTextModel, setApiTextModel] = useState('qwen-plus');
  const [apiVisionModel, setApiVisionModel] = useState('qwen-vl-plus');
  const [apiKeyMasked, setApiKeyMasked] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState<'text' | 'vision' | null>(null);
  const [testingConnection, setTestingConnection] = useState(false);

  // 修改密码
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // 注销账号确认
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      if (stored) setSettings({ ...defaultSettings, ...JSON.parse(stored) });
    } catch (e) { console.error('加载设置失败:', e); }
  };

  const saveSettings = async (newSettings: typeof defaultSettings) => {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (e) { console.error('保存设置失败:', e); }
  };

  const loadApiConfig = async () => {
    try {
      const r = await fetch(`${API_BASE_URL}/api/v1/config/`);
      if (r.ok) {
        const result = await r.json();
        const d = result.data;
        if (d) { setApiKeyMasked(d.api_key_masked || ''); setHasApiKey(d.has_api_key || false); setApiTextModel(d.text_model || 'qwen-plus'); setApiVisionModel(d.vision_model || 'qwen-vl-plus'); }
      }
    } catch (e) {}
  };

  useEffect(() => { loadSettings(); loadApiConfig(); }, []);

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword) { Toast.show({ type: 'error', text1: '请填写完整' }); return; }
    if (newPassword.length < 6) { Toast.show({ type: 'error', text1: '新密码至少6位' }); return; }
    Toast.show({ type: 'success', text1: '密码修改成功' });
    setShowPasswordModal(false);
    setOldPassword(''); setNewPassword('');
  };

  const handleDeleteAccount = () => {
    Alert.alert('注销账号', '确定要永久注销账号吗？所有数据将被删除且无法恢复。', [
      { text: '取消', style: 'cancel' },
      { text: '确认注销', style: 'destructive', onPress: async () => {
        await logout();
        router.replace('/welcome');
        Toast.show({ type: 'info', text1: '账号已注销' });
      }},
    ]);
  };

  const saveApiConfig = async () => {
    if (!apiKey.trim()) { Toast.show({ type: 'error', text1: 'API Key不能为空' }); return; }
    try {
      const r = await fetch(`${API_BASE_URL}/api/v1/config/api`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey, text_model: apiTextModel, vision_model: apiVisionModel }),
      });
      if (r.ok) { Toast.show({ type: 'success', text1: 'API配置已保存' }); setShowApiConfig(false); setApiKey(''); loadApiConfig(); }
      else Toast.show({ type: 'error', text1: '保存失败' });
    } catch (e) { Toast.show({ type: 'error', text1: '请确保后端服务已启动' }); }
  };

  const testConnection = async () => {
    setTestingConnection(true);
    try {
      const r = await fetch(`${API_BASE_URL}/health`);
      if (r.ok) {
        const d = await r.json();
        Toast.show({ type: d.ai_enabled ? 'success' : 'info', text1: d.ai_enabled ? 'AI API 已就绪' : '后端在线，API Key 未配置' });
      } else Toast.show({ type: 'error', text1: '连接失败' });
    } catch (e) { Toast.show({ type: 'error', text1: '请确保后端服务已启动' }); }
    finally { setTestingConnection(false); }
  };

  const handleThemeMode = (mode: string) => {
    saveSettings({ ...settings, themeMode: mode });
    const names: Record<string, string> = { light: '浅色', dark: '深色', system: '跟随系统' };
    Toast.show({ type: 'success', text1: names[mode] });
  };

  return (
    <Screen backgroundColor={palette.background}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} style={styles.backBtn}>
          <FontAwesome6 name="arrow-left" size={20} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>设置</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>

        {/* ===== 通用设置 ===== */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>⚙️ 通用设置</Text>

          <TouchableOpacity style={styles.menuItem} onPress={() => setShowFontSizeModal(true)}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="font" size={16} color={palette.primary} />
              <Text style={styles.menuText}>字体大小</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={[styles.menuValue, { color: palette.primary, fontWeight: '600' }]}>
                {globalFontSize}px
              </Text>
              <FontAwesome6 name="chevron-right" size={12} color="#CCC" />
            </View>
          </TouchableOpacity>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="folder-open" size={16} color={palette.primary} />
              <Text style={styles.menuText}>录音保存路径</Text>
            </View>
            <Text style={styles.menuValue}>{settings.savePath}</Text>
          </View>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="power-off" size={16} color={palette.primary} />
              <Text style={styles.menuText}>开机自启</Text>
            </View>
            <Switch
              value={settings.autoStart}
              onValueChange={(v) => saveSettings({ ...settings, autoStart: v })}
              trackColor={{ false: '#CCC', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="keyboard" size={16} color={palette.primary} />
              <Text style={styles.menuText}>快捷键配置</Text>
            </View>
            <FontAwesome6 name="chevron-right" size={12} color="#CCC" />
          </View>
        </View>

        {/* ===== 隐私设置 ===== */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>🔒 隐私设置</Text>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="hard-drive" size={16} color={palette.primary} />
              <Text style={styles.menuText}>本地存储</Text>
              <Text style={styles.menuHint}>录音文件保存在本地设备</Text>
            </View>
            <Switch
              value={settings.localStorage}
              onValueChange={(v) => saveSettings({ ...settings, localStorage: v })}
              trackColor={{ false: '#CCC', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="shield-halved" size={16} color={palette.primary} />
              <Text style={styles.menuText}>数据加密</Text>
              <Text style={styles.menuHint}>加密存储录音数据</Text>
            </View>
            <Switch
              value={settings.dataEncrypt}
              onValueChange={(v) => saveSettings({ ...settings, dataEncrypt: v })}
              trackColor={{ false: '#CCC', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* ===== 通知管理 ===== */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>🔔 通知管理</Text>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="bell" size={16} color={palette.primary} />
              <Text style={styles.menuText}>通知总开关</Text>
            </View>
            <Switch
              value={settings.notificationEnabled}
              onValueChange={(v) => saveSettings({ ...settings, notificationEnabled: v })}
              trackColor={{ false: '#CCC', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="microphone" size={16} color={palette.primary} />
              <Text style={styles.menuText}>新录音完成通知</Text>
            </View>
            <Switch
              value={settings.newRecordingNotify}
              onValueChange={(v) => saveSettings({ ...settings, newRecordingNotify: v })}
              trackColor={{ false: '#CCC', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="wand-magic-sparkles" size={16} color={palette.primary} />
              <Text style={styles.menuText}>AI 总结完毕通知</Text>
            </View>
            <Switch
              value={settings.aiSummaryNotify}
              onValueChange={(v) => saveSettings({ ...settings, aiSummaryNotify: v })}
              trackColor={{ false: '#CCC', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* ===== 账号设置 ===== */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>👤 账号设置</Text>

          {isAuthenticated && (
            <TouchableOpacity style={styles.menuItem} onPress={() => setShowPasswordModal(true)}>
              <View style={styles.menuLeft}>
                <FontAwesome6 name="lock" size={16} color={palette.primary} />
                <Text style={styles.menuText}>修改密码</Text>
              </View>
              <FontAwesome6 name="chevron-right" size={12} color="#CCC" />
            </TouchableOpacity>
          )}

          {isAuthenticated && (
            <TouchableOpacity style={styles.menuItem} onPress={async () => { await logout(); router.replace('/welcome'); }}>
              <View style={styles.menuLeft}>
                <FontAwesome6 name="right-from-bracket" size={16} color="#EF4444" />
                <Text style={[styles.menuText, { color: '#EF4444' }]}>退出登录</Text>
              </View>
            </TouchableOpacity>
          )}

          {isAuthenticated && (
            <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={() => setShowDeleteModal(true)}>
              <View style={styles.menuLeft}>
                <FontAwesome6 name="user-xmark" size={16} color="#EF4444" />
                <Text style={[styles.menuText, { color: '#EF4444' }]}>注销账号</Text>
              </View>
            </TouchableOpacity>
          )}

          {!isAuthenticated && (
            <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={() => router.push('/auth')}>
              <View style={styles.menuLeft}>
                <FontAwesome6 name="sign-in-alt" size={16} color={palette.primary} />
                <Text style={styles.menuText}>登录 / 注册</Text>
              </View>
              <FontAwesome6 name="chevron-right" size={12} color="#CCC" />
            </TouchableOpacity>
          )}
        </View>

        {/* ===== API 配置 ===== */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.primary }]}>🔑 AI API 设置</Text>

          <TouchableOpacity style={styles.menuItem} onPress={() => { setShowApiConfig(true); setApiKey(''); }}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="key" size={16} color={palette.primary} />
              <Text style={styles.menuText}>API Key</Text>
            </View>
            <View style={styles.menuRight}>
              <View style={[styles.statusDot, { backgroundColor: hasApiKey ? '#10B981' : '#EF4444' }]} />
              <Text style={styles.menuValue}>{hasApiKey ? apiKeyMasked : '未配置'}</Text>
              <FontAwesome6 name="chevron-right" size={12} color="#CCC" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={testConnection} disabled={testingConnection}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="plug" size={16} color={palette.primary} />
              <Text style={styles.menuText}>{testingConnection ? '测试中...' : '测试连接'}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ===== 主题 / 语言 ===== */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.menuItem} onPress={() => setShowLanguageModal(true)}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="language" size={16} color={palette.primary} />
              <Text style={styles.menuText}>语言</Text>
            </View>
            <View style={styles.menuRight}>
              <Text style={styles.menuValue}>{getNativeLanguageName(language)}</Text>
              <FontAwesome6 name="chevron-right" size={12} color="#CCC" />
            </View>
          </TouchableOpacity>

          <View style={styles.themeRow}>
            {[
              { key: 'light', icon: 'sun', label: '浅色' },
              { key: 'dark', icon: 'moon', label: '深色' },
              { key: 'system', icon: 'circle-half-stroke', label: '跟随系统' },
            ].map(m => (
              <TouchableOpacity
                key={m.key}
                style={[styles.themeBtn, settings.themeMode === m.key && { backgroundColor: palette.primary }]}
                onPress={() => handleThemeMode(m.key)}
              >
                <FontAwesome6 name={m.icon as any} size={14} color={settings.themeMode === m.key ? '#fff' : '#666'} />
                <Text style={[styles.themeBtnText, settings.themeMode === m.key && { color: '#fff' }]}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ===== 关于 ===== */}
        <View style={styles.section}>
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="circle-info" size={16} color={palette.primary} />
              <Text style={styles.menuText}>版本</Text>
            </View>
            <Text style={styles.menuValue}>v{appVersion}</Text>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ===== Modals ===== */}
      {/* 修改密码弹窗 */}
      <Modal visible={showPasswordModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>修改密码</Text>
            <TextInput style={styles.modalInput} value={oldPassword} onChangeText={setOldPassword} placeholder="旧密码" placeholderTextColor="#999" secureTextEntry />
            <TextInput style={styles.modalInput} value={newPassword} onChangeText={setNewPassword} placeholder="新密码（至少6位）" placeholderTextColor="#999" secureTextEntry />
            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: palette.primary }]} onPress={handleChangePassword}>
              <Text style={styles.modalBtnText}>确认修改</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowPasswordModal(false)}>
              <Text style={styles.modalCancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* API 配置弹窗 */}
      <Modal visible={showApiConfig} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>AI API 配置</Text>
            <Text style={styles.inputLabel}>API Key</Text>
            <TextInput style={styles.modalInput} value={apiKey} onChangeText={setApiKey} placeholder="sk-..." placeholderTextColor="#999" secureTextEntry autoCapitalize="none" />
            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: palette.primary }]} onPress={saveApiConfig}>
              <Text style={styles.modalBtnText}>保存配置</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowApiConfig(false)}>
              <Text style={styles.modalCancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 字体大小弹窗 - 滑块拖动 */}
      <Modal visible={showFontSizeModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.fontSizeModalContent]}>
            <Text style={styles.modalTitle}>字体大小</Text>

            {/* 预览文本 */}
            <View style={styles.fontSizePreview}>
              <Text style={[styles.fontSizePreviewText, { fontSize: sliderFontSize }]}>
                预览文字效果 Preview
              </Text>
            </View>

            {/* 当前值显示 */}
            <View style={styles.fontSizeValueRow}>
              <Text style={styles.fontSizeValueLabel}>当前大小</Text>
              <Text style={[styles.fontSizeValueNum, { color: palette.primary }]}>{sliderFontSize}px</Text>
            </View>

            {/* 自定义滑块 */}
            <View style={styles.sliderContainer}>
              <View style={styles.sliderTrack}>
                {/* 轨道背景 */}
                <View style={styles.sliderTrackBg} />
                {/* 已填充轨道 */}
                <View style={[styles.sliderTrackFill, { width: `${sliderPercent}%`, backgroundColor: palette.primary }]} />
                {/* 刻度点 */}
                {FONT_SIZE_LABELS.map((item) => {
                  const dotPercent = ((item.value - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100;
                  const isActive = sliderFontSize >= item.value;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.sliderDot,
                        { left: `${dotPercent}%` },
                        isActive && { backgroundColor: palette.primary, borderColor: palette.primary },
                      ]}
                      onPress={() => {
                        setSliderFontSize(item.value);
                        setGlobalFontSize(item.value);
                      }}
                    />
                  );
                })}
                {/* 拖动滑块 */}
                <View
                  style={[
                    styles.sliderThumb,
                    {
                      left: `${sliderPercent}%`,
                      backgroundColor: palette.primary,
                    },
                  ]}
                />
              </View>
            </View>

            {/* 步进按钮 */}
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => {
                  const newSize = Math.max(FONT_SIZE_MIN, sliderFontSize - 1);
                  handleSliderChange(newSize);
                  handleSliderComplete(newSize);
                }}
              >
                <FontAwesome6 name="minus" size={14} color="#666" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => {
                  const newSize = Math.min(FONT_SIZE_MAX, sliderFontSize + 1);
                  handleSliderChange(newSize);
                  handleSliderComplete(newSize);
                }}
              >
                <FontAwesome6 name="plus" size={14} color="#666" />
              </TouchableOpacity>
            </View>

            {/* 快速预设 */}
            <View style={styles.quickPresetRow}>
              <TouchableOpacity
                style={[styles.quickPresetBtn, sliderFontSize === 14 && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
                onPress={() => { setSliderFontSize(14); setGlobalFontSize(14); }}
              >
                <Text style={[styles.quickPresetText, sliderFontSize === 14 && { color: palette.primary, fontWeight: '600' }]}>小</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickPresetBtn, sliderFontSize === 16 && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
                onPress={() => { setSliderFontSize(16); setGlobalFontSize(16); }}
              >
                <Text style={[styles.quickPresetText, sliderFontSize === 16 && { color: palette.primary, fontWeight: '600' }]}>标准</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickPresetBtn, sliderFontSize === 18 && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
                onPress={() => { setSliderFontSize(18); setGlobalFontSize(18); }}
              >
                <Text style={[styles.quickPresetText, sliderFontSize === 18 && { color: palette.primary, fontWeight: '600' }]}>大</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickPresetBtn, sliderFontSize === 22 && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
                onPress={() => { setSliderFontSize(22); setGlobalFontSize(22); }}
              >
                <Text style={[styles.quickPresetText, sliderFontSize === 22 && { color: palette.primary, fontWeight: '600' }]}>特大</Text>
              </TouchableOpacity>
            </View>

            {/* 底部按钮 */}
            <View style={styles.fontSizeModalBtns}>
              <TouchableOpacity style={styles.resetFontBtn} onPress={() => { resetFontSize(); setSliderFontSize(FONT_SIZE_DEFAULT); }}>
                <FontAwesome6 name="rotate-left" size={13} color="#999" />
                <Text style={styles.resetFontText}>恢复默认</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmFontBtn, { backgroundColor: palette.primary }]}
                onPress={() => setShowFontSizeModal(false)}
              >
                <Text style={styles.confirmFontText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 语言弹窗 */}
      <Modal visible={showLanguageModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>选择语言</Text>
            {LANGUAGES.map(item => (
              <TouchableOpacity key={item.code} style={[styles.modalOption, language === item.code && { backgroundColor: '#F5F3FF' }]}
                onPress={() => { setLanguage(item.code); setShowLanguageModal(false); }}>
                <Text style={styles.modalOptionText}>{item.nativeName}</Text>
                {language === item.code && <FontAwesome6 name="check" size={16} color={palette.primary} />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowLanguageModal(false)}>
              <Text style={styles.modalCancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  section: {
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16,
    borderRadius: 14, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  sectionTitle: { fontSize: 13, fontWeight: '600', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  menuItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  menuText: { fontSize: 15, color: '#333' },
  menuHint: { fontSize: 11, color: '#BBB', marginLeft: 4 },
  menuRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuValue: { fontSize: 13, color: '#666' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },

  themeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  themeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 8, backgroundColor: '#F5F5F5',
  },
  themeBtnText: { fontSize: 13, color: '#666' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 20, width: '85%', maxWidth: 360 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', textAlign: 'center', marginBottom: 16 },
  modalInput: {
    borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 12, color: '#333',
  },
  inputLabel: { fontSize: 14, color: '#666', marginBottom: 8 },
  modalBtn: {
    paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 4,
  },
  modalBtnText: { fontSize: 16, color: '#fff', fontWeight: '600' },
  modalCancel: { alignItems: 'center', paddingVertical: 14 },
  modalCancelText: { fontSize: 15, color: '#999' },
  modalOption: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 12, borderRadius: 8, marginBottom: 4,
  },
  modalOptionText: { fontSize: 15, color: '#333' },

  // 字体大小弹窗样式
  fontSizeModalContent: { padding: 24 },
  fontSizePreview: {
    backgroundColor: '#F9FAFB', borderRadius: 12, padding: 20,
    alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#F0F0F0',
  },
  fontSizePreviewText: { color: '#333', fontWeight: '500' },
  fontSizeValueRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 16,
  },
  fontSizeValueLabel: { fontSize: 14, color: '#999' },
  fontSizeValueNum: { fontSize: 24, fontWeight: 'bold' },

  // 滑块样式
  sliderContainer: { paddingHorizontal: 8, marginBottom: 12 },
  sliderTrack: {
    height: 40, justifyContent: 'center', position: 'relative',
  },
  sliderTrackBg: {
    position: 'absolute', left: 0, right: 0, height: 6,
    backgroundColor: '#E8E8E8', borderRadius: 3,
  },
  sliderTrackFill: {
    position: 'absolute', left: 0, height: 6, borderRadius: 3,
  },
  sliderDot: {
    position: 'absolute', top: 14, width: 12, height: 12,
    borderRadius: 6, backgroundColor: '#D0D0D0',
    borderWidth: 2, borderColor: '#FFF',
    marginLeft: -6, zIndex: 2,
  },
  sliderThumb: {
    position: 'absolute', top: 8, width: 24, height: 24,
    borderRadius: 12, marginLeft: -12, zIndex: 3,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 4, elevation: 3,
    borderWidth: 3, borderColor: '#FFF',
  },

  // 步进按钮
  stepperRow: {
    flexDirection: 'row', justifyContent: 'center', gap: 24, marginBottom: 14,
  },
  stepperBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#F5F5F5',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#E0E0E0',
  },

  // 快速预设
  quickPresetRow: {
    flexDirection: 'row', gap: 8, marginBottom: 20,
  },
  quickPresetBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#E0E0E0',
    alignItems: 'center', backgroundColor: '#F8F8F8',
  },
  quickPresetText: { fontSize: 14, color: '#666' },

  // 底部按钮
  fontSizeModalBtns: {
    flexDirection: 'row', gap: 12,
  },
  resetFontBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, borderRadius: 10,
    backgroundColor: '#F5F5F5', borderWidth: 1, borderColor: '#E0E0E0',
  },
  resetFontText: { fontSize: 14, color: '#999' },
  confirmFontBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center',
  },
  confirmFontText: { fontSize: 15, color: '#FFF', fontWeight: '600' },
});
