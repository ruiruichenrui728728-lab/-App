import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Switch, TextInput, Modal, Alert,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

const AI_MODELS = [
  { value: 'qwen-turbo', label: 'Qwen Turbo', desc: '速度最快，适合实时场景', color: '#3B82F6' },
  { value: 'qwen-plus', label: 'Qwen Plus', desc: '性能与速度均衡', color: '#6366F1' },
  { value: 'qwen-max', label: 'Qwen Max', desc: '最强理解能力', color: '#8B5CF6' },
  { value: 'deepseek-chat', label: 'DeepSeek Chat', desc: '高性价比选择', color: '#10B981' },
  { value: 'gpt-4o', label: 'GPT-4o', desc: 'OpenAI 多模态旗舰', color: '#F59E0B' },
  { value: 'claude-3.5-sonnet', label: 'Claude 3.5 Sonnet', desc: '长文本理解出色', color: '#EC4899' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', desc: 'Google 最新模型', color: '#14B8A6' },
  { value: 'moonshot-v1', label: 'Moonshot v1', desc: '超长上下文处理', color: '#F97316' },
];

export default function AiSettingsScreen() {
  const router = useSafeRouter();
  const { palette } = useSkin();
  const { scale } = useFontSize();
  const s = useMemo(() => makeStyles(scale), [scale]);

  const [modelName, setModelName] = useState('qwen-plus');
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(2000);
  const [summaryPrecision, setSummaryPrecision] = useState('medium');
  const [autoTranscribe, setAutoTranscribe] = useState(true);
  const [realtimeSubtitle, setRealtimeSubtitle] = useState(false);
  const [smartSummary, setSmartSummary] = useState(true);
  const [apiKey, setApiKey] = useState('');
  const [savedApiKey, setSavedApiKey] = useState('');
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/ai-settings/`);
      if (res.ok) {
        const result = await res.json();
        if (result.data) {
          const d = result.data;
          setModelName(d.model_name || 'qwen-plus');
          setTemperature(d.temperature ?? 0.7);
          setMaxTokens(d.max_tokens ?? 2000);
          setSummaryPrecision(d.summary_precision || 'medium');
          setAutoTranscribe(d.auto_transcribe !== false);
          setRealtimeSubtitle(d.realtime_subtitle === true);
          setSmartSummary(d.smart_summary !== false);
          setSavedApiKey(d.has_api_key ? d.api_key : '');
        }
      }
    } catch (e) {
      console.log('加载AI设置失败:', e);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      const body: any = {
        model_name: modelName,
        temperature,
        max_tokens: maxTokens,
        summary_precision: summaryPrecision,
        auto_transcribe: autoTranscribe,
        realtime_subtitle: realtimeSubtitle,
        smart_summary: smartSummary,
      };
      if (apiKey.trim()) body.api_key = apiKey.trim();

      const res = await fetch(`${API_BASE_URL}/api/v1/ai-settings/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        Toast.show({ type: 'success', text1: '设置已保存' });
        setApiKey('');
        loadSettings();
      } else {
        Toast.show({ type: 'error', text1: '保存失败' });
      }
    } catch (e) {
      Toast.show({ type: 'error', text1: '保存失败', text2: '请检查后端服务' });
    }
  };

  const resetSettings = async () => {
    Alert.alert('确认重置', '确定要恢复默认设置吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '重置',
        style: 'destructive',
        onPress: async () => {
          try {
            await fetch(`${API_BASE_URL}/api/v1/ai-settings/reset`, { method: 'POST' });
            Toast.show({ type: 'success', text1: '已恢复默认设置' });
            loadSettings();
          } catch (e) {
            Toast.show({ type: 'error', text1: '重置失败' });
          }
        },
      },
    ]);
  };

  const tempPercent = Math.round(temperature * 100);
  const tokenPercent = Math.round((maxTokens / 8000) * 100);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <FontAwesome6 name="arrow-left" size={18} color="#333" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>AI 模型设置</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== 模型选择 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>🤖 模型选择</Text>
          <TouchableOpacity
            style={s.modelPicker}
            onPress={() => setShowModelPicker(true)}
          >
            <View style={[s.modelDot, { backgroundColor: AI_MODELS.find(m => m.value === modelName)?.color || '#6366F1' }]} />
            <View style={{ flex: 1 }}>
              <Text style={s.modelName}>{AI_MODELS.find(m => m.value === modelName)?.label || modelName}</Text>
              <Text style={s.modelDesc}>{AI_MODELS.find(m => m.value === modelName)?.desc || ''}</Text>
            </View>
            <FontAwesome6 name="chevron-down" size={14} color="#999" />
          </TouchableOpacity>
        </View>

        {/* ===== 参数调节面板 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>⚙️ 参数调节</Text>

          {/* 对话温度 */}
          <View style={s.paramItem}>
            <View style={s.paramHeader}>
              <Text style={s.paramLabel}>对话温度 (Temperature)</Text>
              <Text style={[s.paramValue, { color: palette.primary }]}>{temperature.toFixed(2)}</Text>
            </View>
            <Text style={s.paramHint}>值越低回答越确定，越高越有创意</Text>
            <View style={s.sliderTrack}>
              <View style={s.sliderRail} />
              <View style={[s.sliderFill, { width: `${tempPercent}%`, backgroundColor: palette.primary }]} />
              {[0, 0.25, 0.5, 0.75, 1.0].map(v => (
                <TouchableOpacity
                  key={v}
                  style={[s.sliderDot, { left: `${v * 100}%` }, Math.abs(temperature - v) < 0.01 && s.sliderDotActive]}
                  onPress={() => setTemperature(v)}
                />
              ))}
            </View>
            <View style={s.sliderLabels}>
              <Text style={s.sliderLabelText}>0 确定</Text>
              <Text style={s.sliderLabelText}>1 创意</Text>
            </View>
          </View>

          {/* 输出长度 */}
          <View style={s.paramItem}>
            <View style={s.paramHeader}>
              <Text style={s.paramLabel}>输出长度 (Max Tokens)</Text>
              <Text style={[s.paramValue, { color: palette.primary }]}>{maxTokens}</Text>
            </View>
            <Text style={s.paramHint}>控制 AI 回复的最大字数</Text>
            <View style={s.tokenButtons}>
              {[500, 1000, 2000, 4000, 8000].map(v => (
                <TouchableOpacity
                  key={v}
                  style={[s.tokenBtn, maxTokens === v && { backgroundColor: palette.primary, borderColor: palette.primary }]}
                  onPress={() => setMaxTokens(v)}
                >
                  <Text style={[s.tokenBtnText, maxTokens === v && { color: '#fff' }]}>{v >= 1000 ? `${v / 1000}k` : v}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* 摘要精度 */}
          <View style={s.paramItem}>
            <View style={s.paramHeader}>
              <Text style={s.paramLabel}>摘要精度</Text>
              <Text style={[s.paramValue, { color: palette.primary }]}>
                {summaryPrecision === 'low' ? '简洁' : summaryPrecision === 'medium' ? '标准' : '详细'}
              </Text>
            </View>
            <View style={s.tokenButtons}>
              {[
                { value: 'low', label: '简洁' },
                { value: 'medium', label: '标准' },
                { value: 'high', label: '详细' },
              ].map(item => (
                <TouchableOpacity
                  key={item.value}
                  style={[s.tokenBtn, { flex: 1 }, summaryPrecision === item.value && { backgroundColor: palette.primary, borderColor: palette.primary }]}
                  onPress={() => setSummaryPrecision(item.value)}
                >
                  <Text style={[s.tokenBtnText, summaryPrecision === item.value && { color: '#fff' }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* ===== 功能开关 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>🔧 功能开关</Text>

          <View style={s.switchItem}>
            <View style={s.switchLeft}>
              <FontAwesome6 name="file-audio" size={18} color="#5B8FF9" />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={s.switchLabel}>自动录音转写</Text>
                <Text style={s.switchHint}>录音完成后自动开始 AI 转写</Text>
              </View>
            </View>
            <Switch
              value={autoTranscribe}
              onValueChange={setAutoTranscribe}
              trackColor={{ false: '#DDD', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={s.switchItem}>
            <View style={s.switchLeft}>
              <FontAwesome6 name="closed-captioning" size={18} color="#10B981" />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={s.switchLabel}>实时字幕</Text>
                <Text style={s.switchHint}>录音时实时显示转写字幕</Text>
              </View>
            </View>
            <Switch
              value={realtimeSubtitle}
              onValueChange={setRealtimeSubtitle}
              trackColor={{ false: '#DDD', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[s.switchItem, { borderBottomWidth: 0 }]}>
            <View style={s.switchLeft}>
              <FontAwesome6 name="wand-magic-sparkles" size={18} color="#F59E0B" />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={s.switchLabel}>智能总结</Text>
                <Text style={s.switchHint}>转写完成后自动生成会议总结</Text>
              </View>
            </View>
            <Switch
              value={smartSummary}
              onValueChange={setSmartSummary}
              trackColor={{ false: '#DDD', true: palette.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* ===== API 密钥配置 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>🔑 API 密钥配置</Text>
          {savedApiKey ? (
            <View style={s.apiStatus}>
              <FontAwesome6 name="circle-check" size={16} color="#10B981" />
              <Text style={s.apiStatusText}>已配置 · {savedApiKey}</Text>
            </View>
          ) : null}
          <TextInput
            style={s.apiInput}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="请输入 API Key（sk-...）"
            placeholderTextColor="#999"
            secureTextEntry
            autoCapitalize="none"
          />
          <Text style={s.apiHint}>用于模型鉴权，密钥将加密存储在后端</Text>
        </View>

        {/* ===== 操作按钮 ===== */}
        <View style={s.btnRow}>
          <TouchableOpacity style={s.resetBtn} onPress={resetSettings}>
            <FontAwesome6 name="rotate-left" size={14} color="#EF4444" />
            <Text style={s.resetBtnText}>重置默认参数</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[s.saveBtn, { backgroundColor: palette.primary }]} onPress={saveSettings}>
            <FontAwesome6 name="floppy-disk" size={14} color="#fff" />
            <Text style={s.saveBtnText}>保存设置</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* 模型选择弹窗 */}
      <Modal visible={showModelPicker} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>选择 AI 模型</Text>
            <ScrollView style={{ maxHeight: 400 }}>
              {AI_MODELS.map(m => (
                <TouchableOpacity
                  key={m.value}
                  style={[s.modelOption, modelName === m.value && s.modelOptionActive]}
                  onPress={() => { setModelName(m.value); setShowModelPicker(false); }}
                >
                  <View style={[s.modelOptionDot, { backgroundColor: m.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.modelOptionName}>{m.label}</Text>
                    <Text style={s.modelOptionDesc}>{m.desc}</Text>
                  </View>
                  {modelName === m.value && <FontAwesome6 name="check" size={16} color={palette.primary} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={s.modalCancel} onPress={() => setShowModelPicker(false)}>
              <Text style={s.modalCancelText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (scale: number) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: Math.round(18 * scale), fontWeight: 'bold', color: '#333' },
  scroll: { flex: 1 },
  section: {
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16,
    borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  sectionTitle: { fontSize: Math.round(16 * scale), fontWeight: '700', color: '#1F2937', marginBottom: 14 },

  // Model picker
  modelPicker: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#F8F9FA', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#EEE',
  },
  modelDot: { width: 40, height: 40, borderRadius: 10 },
  modelName: { fontSize: Math.round(15 * scale), fontWeight: '600', color: '#333' },
  modelDesc: { fontSize: Math.round(12 * scale), color: '#999', marginTop: 2 },

  // Parameters
  paramItem: { marginBottom: 20 },
  paramHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  paramLabel: { fontSize: Math.round(14 * scale), fontWeight: '500', color: '#333' },
  paramValue: { fontSize: Math.round(14 * scale), fontWeight: '700' },
  paramHint: { fontSize: Math.round(11 * scale), color: '#999', marginBottom: 10 },

  sliderTrack: { height: 24, justifyContent: 'center', position: 'relative', marginVertical: 4 },
  sliderRail: { position: 'absolute', left: 0, right: 0, height: 4, backgroundColor: '#EEE', borderRadius: 2 },
  sliderFill: { position: 'absolute', left: 0, height: 4, borderRadius: 2 },
  sliderDot: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: '#DDD', borderWidth: 2, borderColor: '#FFF', marginLeft: -9, zIndex: 1 },
  sliderDotActive: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#6366F1', marginLeft: -11 },
  sliderLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  sliderLabelText: { fontSize: Math.round(10 * scale), color: '#AAA' },

  tokenButtons: { flexDirection: 'row', gap: 8 },
  tokenBtn: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8,
    borderWidth: 1, borderColor: '#E0E0E0', backgroundColor: '#F8F8F8',
  },
  tokenBtnText: { fontSize: Math.round(13 * scale), color: '#666', fontWeight: '500' },

  // Switches
  switchItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  switchLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 },
  switchLabel: { fontSize: Math.round(14 * scale), fontWeight: '500', color: '#333' },
  switchHint: { fontSize: Math.round(11 * scale), color: '#999', marginTop: 3 },

  // API Key
  apiStatus: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, backgroundColor: '#F0FFF4', padding: 10, borderRadius: 8 },
  apiStatusText: { fontSize: Math.round(13 * scale), color: '#065F46' },
  apiInput: {
    borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: Math.round(14 * scale),
    backgroundColor: '#FAFAFA', color: '#333',
  },
  apiHint: { fontSize: Math.round(11 * scale), color: '#BBB', marginTop: 6 },

  // Buttons
  btnRow: { flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 20 },
  resetBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, borderRadius: 12, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#FEE2E2',
  },
  resetBtnText: { fontSize: Math.round(14 * scale), color: '#EF4444', fontWeight: '500' },
  saveBtn: {
    flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, borderRadius: 12,
  },
  saveBtnText: { fontSize: Math.round(14 * scale), color: '#fff', fontWeight: '600' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '70%' },
  modalTitle: { fontSize: Math.round(18 * scale), fontWeight: 'bold', color: '#333', textAlign: 'center', marginBottom: 16 },
  modelOption: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingHorizontal: 12, borderRadius: 10, marginBottom: 4,
  },
  modelOptionActive: { backgroundColor: '#F5F3FF' },
  modelOptionDot: { width: 36, height: 36, borderRadius: 8 },
  modelOptionName: { fontSize: Math.round(15 * scale), fontWeight: '600', color: '#333' },
  modelOptionDesc: { fontSize: Math.round(12 * scale), color: '#999', marginTop: 2 },
  modalCancel: { alignItems: 'center', paddingVertical: 14, marginTop: 8 },
  modalCancelText: { fontSize: Math.round(15 * scale), color: '#999' },
});
