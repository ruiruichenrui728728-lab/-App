import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Platform,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter, useSafeSearchParams } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { createStyles } from './styles';
import RNSSE from 'react-native-sse';

type RecordingRecord = {
  id: number;
  text: string;
  keywords: string[];
  mindmap: string;
  translation: string;
  targetLanguage: string;
  sourceLanguage?: string;
  duration?: number;
  audioUrl?: string;
  fileKey?: string;
  createdAt: string;
  updatedAt: string;
};

const TARGET_LANGUAGES = [
  { code: 'zh-CN', name: '中文（简体）' },
  { code: 'en-US', name: '英语' },
  { code: 'ja-JP', name: '日语' },
  { code: 'ko-KR', name: '韩语' },
  { code: 'es-ES', name: '西班牙语' },
  { code: 'fr-FR', name: '法语' },
  { code: 'de-DE', name: '德语' },
  { code: 'it-IT', name: '意大利语' },
  { code: 'ru-RU', name: '俄语' },
  { code: 'pt-BR', name: '葡萄牙语' },
  { code: 'ar-SA', name: '阿拉伯语' },
  { code: 'hi-IN', name: '印地语' },
];

export default function RecordingRecordDetailScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  const { id } = useSafeSearchParams<{ id: string }>();

  const [record, setRecord] = useState<RecordingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 可编辑状态
  const [editText, setEditText] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [editMindmap, setEditMindmap] = useState('');

  // 处理状态
  const [transcribing, setTranscribing] = useState(false);
  const [extractingKeywords, setExtractingKeywords] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [processingText, setProcessingText] = useState('');

  // 重新翻译状态
  const [translationResult, setTranslationResult] = useState('');

  // 加载记录详情
  const loadRecord = async () => {
    if (!id) return;

    try {
      setLoading(true);
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records/${id}`
      );

      if (response.ok) {
        const data = await response.json();
        setRecord(data.data);
        // 初始化编辑状态
        setEditText(data.data.text);
        setEditKeywords((Array.isArray(data.data.keywords) ? data.data.keywords : JSON.parse(data.data.keywords || '[]')).join(', '));
        setEditMindmap(data.data.mindmap);
      } else {
        Alert.alert('错误', '加载记录失败');
        router.back();
      }
    } catch (error) {
      console.error('加载记录失败:', error);
      Alert.alert('错误', '加载记录失败');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  // 保存修改
  const handleSave = async () => {
    if (!id || !record) return;

    try {
      setSaving(true);

      // 解析关键词
      const keywords = editKeywords
        .split(/[,，、\n]/)
        .map((k) => k.trim())
        .filter((k) => k.length > 0);

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: editText,
            keywords,
            mindmap: editMindmap,
            translation: record.translation,
            targetLanguage: record.targetLanguage,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        setRecord(data.data);
        Alert.alert('成功', '保存成功');
      } else {
        Alert.alert('错误', '保存失败');
      }
    } catch (error) {
      console.error('保存记录失败:', error);
      Alert.alert('错误', '保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 转文字
  const handleTranscribe = async () => {
    if (!record || !record.audioUrl) {
      Alert.alert('错误', '没有可用的音频文件');
      return;
    }

    setTranscribing(true);
    setProcessingText('');

    const sse = new RNSSE(
      `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/transcribe`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioUrl: record.audioUrl }),
      }
    );

    sse.addEventListener('message', (event: any) => {
      if (event.data === '[DONE]') {
        sse.close();
        setTranscribing(false);
        // 保存转写结果
        saveTranscriptionResult(processingText);
        return;
      }

      try {
        const data = JSON.parse(event.data);
        if (data.type === 'text') {
          setProcessingText((prev) => prev + data.content);
        } else if (data.type === 'error') {
          Alert.alert('错误', data.message);
          setTranscribing(false);
        }
      } catch (e) {
        console.error('解析 SSE 消息失败:', e);
      }
    });

    sse.addEventListener('error', (error: any) => {
      console.error('转文字错误:', error);
      sse.close();
      setTranscribing(false);
      Alert.alert('错误', '转文字失败');
    });
  };

  // 保存转写结果
  const saveTranscriptionResult = async (text: string) => {
    if (!id) return;

    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            keywords: [],
            mindmap: '',
            translation: '',
            targetLanguage: record?.targetLanguage || 'en-US',
          }),
        }
      );

      if (response.ok) {
        loadRecord(); // 重新加载记录
      } else {
        Alert.alert('错误', '保存转写结果失败');
      }
    } catch (error) {
      console.error('保存转写结果失败:', error);
      Alert.alert('错误', '保存转写结果失败');
    }
  };

  // 提取关键词
  const handleExtractKeywords = async () => {
    if (!record || !record.text) {
      Alert.alert('错误', '请先进行转文字');
      return;
    }

    setExtractingKeywords(true);

    const sse = new RNSSE(
      `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/keywords`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: record.text }),
      }
    );

    sse.addEventListener('message', (event: any) => {
      if (event.data === '[DONE]') {
        sse.close();
        setExtractingKeywords(false);
        loadRecord(); // 重新加载记录
        return;
      }

      try {
        const data = JSON.parse(event.data);
        if (data.type === 'keywords') {
          // 保存关键词
          saveKeywordsResult(data.content);
        } else if (data.type === 'error') {
          Alert.alert('错误', data.message);
          setExtractingKeywords(false);
        }
      } catch (e) {
        console.error('解析 SSE 消息失败:', e);
      }
    });

    sse.addEventListener('error', (error: any) => {
      console.error('提取关键词错误:', error);
      sse.close();
      setExtractingKeywords(false);
      Alert.alert('错误', '提取关键词失败');
    });
  };

  // 保存关键词结果
  const saveKeywordsResult = async (keywords: string[]) => {
    if (!id) return;

    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            keywords,
          }),
        }
      );

      if (response.ok) {
        loadRecord(); // 重新加载记录
      } else {
        Alert.alert('错误', '保存关键词失败');
      }
    } catch (error) {
      console.error('保存关键词失败:', error);
      Alert.alert('错误', '保存关键词失败');
    }
  };

  // 重新翻译
  const handleRetranslate = (targetLanguage: string) => {
    if (!record || !record.text) {
      Alert.alert('错误', '请先进行转文字');
      return;
    }

    Alert.alert(
      '确认翻译',
      `将翻译为 ${TARGET_LANGUAGES.find((l) => l.code === targetLanguage)?.name}`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '开始',
          onPress: () => startTranslation(targetLanguage),
        },
      ]
    );
  };

  // 开始翻译
  const startTranslation = (targetLanguage: string) => {
    if (!record) return;

    setTranslating(true);
    setTranslationResult('');

    const sse = new RNSSE(
      `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/translate`,
      {
        method: 'POST',
        body: JSON.stringify({ text: record.text, targetLanguage }),
        headers: { 'Content-Type': 'application/json' },
      }
    );

    sse.addEventListener('message', (event: any) => {
      if (event.data === '[DONE]') {
        sse.close();
        setTranslating(false);
        // 保存翻译结果
        saveTranslationResult(translationResult, targetLanguage);
        return;
      }

      try {
        const data = JSON.parse(event.data);

        if (data.type === 'translation') {
          setTranslationResult((prev) => prev + data.content);
        } else if (data.type === 'error') {
          Alert.alert('错误', data.message);
          setTranslating(false);
        }
      } catch (e) {
        console.error('解析 SSE 消息失败:', e);
      }
    });

    sse.addEventListener('error', (error: any) => {
      console.error('翻译错误:', error);
      sse.close();
      setTranslating(false);
      Alert.alert('错误', '翻译失败');
    });
  };

  // 保存翻译结果
  const saveTranslationResult = async (translation: string, targetLanguage: string) => {
    if (!id) return;

    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            translation,
            targetLanguage,
          }),
        }
      );

      if (response.ok) {
        loadRecord(); // 重新加载记录
      } else {
        Alert.alert('错误', '保存翻译失败');
      }
    } catch (error) {
      console.error('保存翻译失败:', error);
      Alert.alert('错误', '保存翻译失败');
    }
  };

  useEffect(() => {
    loadRecord();
  }, [id]);

  if (loading) {
    return (
      <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
        <View style={styles.container}>
          <ThemedText variant="body" color={theme.textMuted}>
            加载中...
          </ThemedText>
        </View>
      </Screen>
    );
  }

  if (!record) {
    return (
      <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
        <View style={styles.container}>
          <ThemedText variant="body" color={theme.textMuted}>
            记录不存在
          </ThemedText>
        </View>
      </Screen>
    );
  }

  const isProcessed = record.text && record.text.trim().length > 0;

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
        {/* 头部操作栏 */}
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
            <FontAwesome6 name="arrow-left" size={20} color={theme.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} style={styles.headerButton} disabled={saving}>
            <FontAwesome6 name={saving ? 'rotate' : 'floppy-disk'} size={20} color={theme.primary} />
          </TouchableOpacity>
        </View>

        {/* 处理状态提示 */}
        {!isProcessed && (
          <View style={styles.statusContainer}>
            <FontAwesome6 name="circle-exclamation" size={20} color="#FF9500" />
            <ThemedText variant="body" color={theme.textSecondary} style={styles.statusText}>
              该录音尚未处理，请点击下方按钮进行转文字、翻译和关键词提取
            </ThemedText>
          </View>
        )}

        {/* 快捷操作按钮 */}
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={[styles.actionButton, styles.actionButtonPrimary]}
            onPress={handleTranscribe}
            disabled={transcribing || !record.audioUrl}
          >
            <FontAwesome6
              name={transcribing ? 'rotate' : 'file-audio'}
              size={20}
              color="#FFFFFF"
            />
            <ThemedText variant="body" color="#FFFFFF" style={styles.actionButtonText}>
              {transcribing ? '转文字中...' : '转文字'}
            </ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionButton,
              styles.actionButtonSecondary,
              (!isProcessed || extractingKeywords) && styles.actionButtonDisabled,
            ]}
            onPress={handleExtractKeywords}
            disabled={!isProcessed || extractingKeywords}
          >
            <FontAwesome6
              name={extractingKeywords ? 'rotate' : 'tags'}
              size={20}
              color={theme.primary}
            />
            <ThemedText variant="body" color={theme.primary} style={styles.actionButtonText}>
              {extractingKeywords ? '提取中...' : '提取关键词'}
            </ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionButton,
              styles.actionButtonSecondary,
              (!isProcessed || translating) && styles.actionButtonDisabled,
            ]}
            onPress={() => handleRetranslate(record.targetLanguage)}
            disabled={!isProcessed || translating}
          >
            <FontAwesome6
              name={translating ? 'rotate' : 'language'}
              size={20}
              color={theme.primary}
            />
            <ThemedText variant="body" color={theme.primary} style={styles.actionButtonText}>
              {translating ? '翻译中...' : '翻译'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        {/* 转文字过程显示 */}
        {transcribing && processingText && (
          <View style={styles.section}>
            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                转文字结果（实时）
              </ThemedText>
            </ThemedView>
            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {processingText}
                </ThemedText>
              </View>
            </View>
          </View>
        )}

        {/* 识别文本 */}
        <View style={styles.section}>
          <ThemedView level="root" style={styles.sectionHeader}>
            <ThemedText variant="h4" color={theme.textPrimary}>
              识别文本
            </ThemedText>
          </ThemedView>
          <View style={styles.shadowDark}>
            <View style={styles.shadowLight}>
              <TextInput
                style={styles.textInput}
                value={editText}
                onChangeText={setEditText}
                multiline
                placeholder="识别文本为空，请点击'转文字'按钮进行转换..."
                placeholderTextColor={theme.textMuted}
                editable={!saving && !transcribing}
              />
            </View>
          </View>
        </View>

        {/* 关键词 */}
        <View style={styles.section}>
          <ThemedView level="root" style={styles.sectionHeader}>
            <ThemedText variant="h4" color={theme.textPrimary}>
              关键词（用逗号分隔）
            </ThemedText>
          </ThemedView>
          <View style={styles.shadowDark}>
            <View style={styles.shadowLight}>
              <TextInput
                style={styles.textInput}
                value={editKeywords}
                onChangeText={setEditKeywords}
                multiline
                placeholder="点击'提取关键词'按钮自动生成..."
                placeholderTextColor={theme.textMuted}
                editable={!saving && !extractingKeywords}
              />
            </View>
          </View>
        </View>

        {/* 翻译 */}
        <View style={styles.section}>
          <ThemedView level="root" style={styles.sectionHeader}>
            <View style={styles.sectionHeaderContent}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                翻译
              </ThemedText>
              <ThemedText variant="caption" color={theme.textSecondary}>
                当前：{TARGET_LANGUAGES.find((l) => l.code === record.targetLanguage)?.name}
              </ThemedText>
            </View>
          </ThemedView>

          {/* 语言选择 */}
          <View style={styles.languageButtons}>
            {TARGET_LANGUAGES.map((lang) => (
              <TouchableOpacity
                key={lang.code}
                style={[
                  styles.languageButton,
                  record.targetLanguage === lang.code && styles.languageButtonActive,
                  translating && styles.languageButtonDisabled,
                ]}
                onPress={() => handleRetranslate(lang.code)}
                disabled={translating || !isProcessed}
              >
                <ThemedText
                  variant="small"
                  color={record.targetLanguage === lang.code ? '#FFFFFF' : theme.textPrimary}
                >
                  {lang.name}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>

          {/* 翻译结果 */}
          <View style={[styles.shadowDark, { marginTop: 12 }]}>
            <View style={styles.shadowLight}>
              {translating ? (
                <View style={styles.translatingContainer}>
                  <FontAwesome6 name="rotate" size={24} color={theme.primary} />
                  <ThemedText variant="body" color={theme.textPrimary} style={styles.translatingText}>
                    正在翻译...
                  </ThemedText>
                  <ThemedText variant="caption" color={theme.textSecondary}>
                    {translationResult || '等待翻译结果...'}
                  </ThemedText>
                </View>
              ) : (
                <ThemedText variant="body" color={theme.textPrimary}>
                  {record.translation || "翻译结果为空，请点击'翻译'按钮进行翻译..."}
                </ThemedText>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
