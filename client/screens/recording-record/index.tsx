import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Platform,
  Linking,
  Modal,
  FlatList,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter, useSafeSearchParams } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { createStyles } from './styles';
import RNSSE from 'react-native-sse';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { TaskStorage } from '@/utils/taskStorage';
import { StudyTask, PlanPeriod, DEFAULT_SUBJECTS } from '@/types/studyTask';
import AsyncStorage from '@react-native-async-storage/async-storage';

// 安全的 JSON 解析，避免 "Cannot read properties of undefined" 错误
const safeJsonParse = (jsonStr: string | undefined | null, fallback: any = []): any => {
  if (!jsonStr) return fallback;
  try {
    return JSON.parse(jsonStr);
  } catch {
    return fallback;
  }
};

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

  // 获取带认证信息的请求头
  const getAuthHeaders = async () => {
    const token = await AsyncStorage.getItem('auth_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  // 组件挂载状态守卫，防止卸载后执行 setState
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
  // 用 ref 跟踪最新翻译结果，避免 SSE 回调中的闭包陷阱
  const translationResultRef = useRef('');
  useEffect(() => {
    translationResultRef.current = translationResult;
  }, [translationResult]);

  // 对话状态
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const chatScrollRef = useRef<ScrollView>(null);

  // 导入学习任务状态
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTitle, setImportTitle] = useState('');
  const [importSubject, setImportSubject] = useState('');
  const [importPeriod, setImportPeriod] = useState<PlanPeriod>('daily');
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>(DEFAULT_SUBJECTS);

  // 加载学科列表
  useEffect(() => {
    const loadSubjects = async () => {
      const loadedSubjects = await TaskStorage.getSubjects();
      setSubjects(loadedSubjects);
    };
    loadSubjects();
  }, []);

  // 导入到学习任务
  const handleImportToStudy = async () => {
    if (!editMindmap || !editMindmap.trim()) {
      Alert.alert('提示', '思维导图为空，无法导入');
      return;
    }

    try {
      // 生成默认标题
      const defaultTitle = importTitle.trim() || `思维导图学习 - ${new Date().toLocaleDateString()}`;
      
      await TaskStorage.addTask({
        title: defaultTitle,
        subject: importSubject || '其他',
        difficulty: 'medium',
        estimatedTime: 30,
        isDaily: importPeriod === 'daily',
        studyContent: editMindmap,
        reviewMode: 'ebbinghaus',
        planPeriod: importPeriod,
      });

      Alert.alert('成功', '已添加到学习任务清单', [
        { text: '好的' },
        { text: '去查看', onPress: () => router.push('/study') },
      ]);
      
      setShowImportModal(false);
      setImportTitle('');
      setImportSubject('');
      setImportPeriod('daily');
    } catch (error) {
      console.error('导入失败:', error);
      Alert.alert('错误', '导入失败，请重试');
    }
  };

  const periodOptions: { label: string; value: PlanPeriod }[] = [
    { label: '日计划', value: 'daily' },
    { label: '周计划', value: 'weekly' },
    { label: '月计划', value: 'monthly' },
    { label: '年计划', value: 'yearly' },
  ];

  // 发送对话
  const handleSendChat = async () => {
    if (!chatInput.trim() || !record || isChatting) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', content: userMessage }]);

    setIsChatting(true);

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/chat/${record.id}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            question: userMessage,
            history: chatMessages,
          }),
        }
      );

      if (!response.ok) {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: '服务异常，请稍后重试。' }]);
        return;
      }

      const data = await response.json();

      if (data?.success && data?.answer) {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: data.answer }]);
      } else {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: '抱歉，回答失败了，请重试。' }]);
      }
    } catch (error) {
      console.error('对话失败:', error);
      setChatMessages((prev) => [...prev, { role: 'assistant', content: '网络错误，请检查连接。' }]);
    } finally {
      setIsChatting(false);
    }
  };

  // 音频播放状态
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 加载记录详情
  const loadRecord = async () => {
    if (!id) return;

    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records/${id}`,
        { headers }
      );

      if (response.ok) {
        const data = await response.json();
        const recordData = data?.data;
        console.log('[loadRecord] 完整数据:', JSON.stringify(recordData));
        console.log('[loadRecord] fileKey:', recordData?.fileKey, 'audioUrl:', recordData?.audioUrl);
        if (!recordData) {
          Alert.alert('错误', '记录数据为空');
          router.canGoBack() && router.back();
          return;
        }
        setRecord(recordData);
        // 初始化编辑状态
        setEditText(recordData?.text ?? '');
        setEditKeywords((Array.isArray(recordData?.keywords) ? recordData.keywords : safeJsonParse(recordData?.keywords, [])).join(', '));
        setEditMindmap(recordData?.mindmap ?? '');
      } else {
        Alert.alert('错误', '加载记录失败');
        router.canGoBack() && router.back();
      }
    } catch (error) {
      console.error('加载记录失败:', error);
      Alert.alert('错误', '加载记录失败');
      router.canGoBack() && router.back();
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

      const headers = await getAuthHeaders();
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers,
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
        if (data?.data) {
          setRecord(data.data);
        }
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

  // 下载录音
  const handleDownload = async () => {
    if (!record || !record.fileKey) {
      Alert.alert('错误', '没有可下载的音频文件');
      return;
    }

    try {
      const downloadUrl = `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/uploads/${record.fileKey}`;
      
      if (Platform.OS === 'web') {
        // Web 环境：创建隐藏的 <a> 标签下载
        const a = window.document.createElement('a');
        a.href = downloadUrl;
        a.download = record.fileKey;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
      } else {
        // 移动端：使用 Linking 打开链接
        const canOpen = await Linking.canOpenURL(downloadUrl);
        if (canOpen) {
          await Linking.openURL(downloadUrl);
        } else {
          Alert.alert('错误', '无法打开下载链接');
        }
      }
    } catch (error) {
      console.error('下载录音失败:', error);
      Alert.alert('错误', '下载录音失败');
    }
  };

  // 播放/暂停录音
  const togglePlayPause = () => {
    if (!record || !record.fileKey) return;

    if (!audioRef.current) {
      const audioUrl = `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/uploads/${record.fileKey}`;
      audioRef.current = new Audio(audioUrl);
      audioRef.current.addEventListener('loadedmetadata', () => {
        if (audioRef.current) {
          setDuration(audioRef.current.duration);
        }
      });
      audioRef.current.addEventListener('timeupdate', () => {
        if (audioRef.current) {
          setCurrentTime(audioRef.current.currentTime);
        }
      });
      audioRef.current.addEventListener('ended', () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });
    }

    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  // 格式化时间
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // 导出 Word 文档
  const handleExportWord = async () => {
    if (!record) {
      Alert.alert('错误', '没有可导出的记录');
      return;
    }

    try {
      // 解析关键词
      const keywords = Array.isArray(record?.keywords)
        ? record.keywords
        : safeJsonParse(record?.keywords, []);

      // 构建文档内容
      const sections: any[] = [
        // 标题
        new Paragraph({
          text: '会议录音记录',
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }),
        // 创建时间
        new Paragraph({
          children: [
            new TextRun({ text: '创建时间：', bold: true }),
            new TextRun({ text: record.createdAt ? new Date(record.createdAt).toLocaleString('zh-CN') : '' }),
          ],
          spacing: { after: 200 },
        }),
        // 原始文本
        new Paragraph({
          text: '原始文本',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),
        new Paragraph({
          text: record.text || '（暂无）',
          spacing: { after: 200 },
        }),
      ];

      // 关键词
      if (keywords.length > 0) {
        sections.push(
          new Paragraph({
            text: '关键词',
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            children: keywords.map((k: string, i: number) =>
              new TextRun({
                text: (i > 0 ? '、' : '') + k,
              })
            ),
            spacing: { after: 200 },
          })
        );
      }

      // 思维导图
      if (record.mindmap) {
        sections.push(
          new Paragraph({
            text: '思维导图',
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: record.mindmap,
            spacing: { after: 200 },
          })
        );
      }

      // 翻译
      if (record.translation) {
        sections.push(
          new Paragraph({
            text: '翻译',
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 400, after: 200 },
          }),
          new Paragraph({
            text: record.translation,
            spacing: { after: 200 },
          })
        );
      }

      const doc = new Document({
        sections: [
          {
            properties: {},
            children: sections,
          },
        ],
      });

      // 生成并下载
      const buffer = await Packer.toBlob(doc);
      const url = window.URL.createObjectURL(buffer);
      const a = document.createElement('a');
      a.href = url;
      a.download = `会议记录_${record.id}_${Date.now()}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      Alert.alert('成功', 'Word 文档已导出');
    } catch (error) {
      console.error('导出 Word 失败:', error);
      Alert.alert('错误', '导出 Word 文档失败');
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
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers,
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
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers,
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

  // 重新翻译 - Web环境下直接开始翻译
  const handleRetranslate = (targetLanguage: string) => {
    if (!record || !record.text) {
      Alert.alert('错误', '请先添加文本内容');
      return;
    }

    const langName = TARGET_LANGUAGES.find((l) => l.code === targetLanguage)?.name || targetLanguage;
    console.log('开始翻译到:', langName);
    startTranslation(targetLanguage);
  };

  // 开始翻译
  const startTranslation = (targetLanguage: string) => {
    if (!record) return;

    console.log('SSE 翻译请求:', { text: record.text?.substring(0, 50), targetLanguage });
    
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

    console.log('SSE 连接已建立');

    sse.addEventListener('message', (event: any) => {
      console.log('SSE 收到消息:', event.data?.substring(0, 100));
      if (event.data === '[DONE]') {
        console.log('SSE 翻译完成');
        sse.close();
        setTranslating(false);
        // 保存翻译结果
        saveTranslationResult(translationResultRef.current, targetLanguage);
        return;
      }

      try {
        const data = JSON.parse(event.data);

        if (data.type === 'translation') {
          setTranslationResult((prev) => prev + data.content);
        } else if (data.type === 'error') {
          console.error('翻译错误:', data.message);
          Alert.alert('错误', data.message);
          setTranslating(false);
        }
      } catch (e) {
        console.error('解析 SSE 消息失败:', e);
      }
    });

    sse.addEventListener('error', (error: any) => {
      console.error('SSE 错误:', error);
      sse.close();
      setTranslating(false);
      Alert.alert('错误', '翻译失败');
    });
  };

  // 保存翻译结果
  const saveTranslationResult = async (translation: string, targetLanguage: string) => {
    if (!id) return;

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/update/${id}`,
        {
          method: 'PUT',
          headers,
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
          <TouchableOpacity onPress={() => router.push('/recording-records')} style={styles.headerButton}>
            <FontAwesome6 name="arrow-left" size={20} color={theme.textPrimary} />
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity onPress={handleExportWord} style={styles.headerButton}>
              <FontAwesome6 name="file-word" size={20} color={theme.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDownload} style={styles.headerButton}>
              <FontAwesome6 name="download" size={20} color={theme.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} style={styles.headerButton} disabled={saving}>
              <FontAwesome6 name={saving ? 'rotate' : 'floppy-disk'} size={20} color={theme.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowImportModal(true)} style={styles.headerButton}>
              <FontAwesome6 name="book-open" size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* 录音播放器 */}
        {record.fileKey && (
          <View style={styles.audioPlayerContainer}>
            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                原录音
              </ThemedText>
            </ThemedView>
            <View style={styles.audioPlayer}>
              <TouchableOpacity style={styles.playButton} onPress={togglePlayPause}>
                <FontAwesome6
                  name={isPlaying ? 'pause' : 'play'}
                  size={24}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
              <View style={styles.progressContainer}>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%' },
                    ]}
                  />
                </View>
                <View style={styles.timeContainer}>
                  <ThemedText variant="caption" color={theme.textMuted}>
                    {formatTime(currentTime)}
                  </ThemedText>
                  <ThemedText variant="caption" color={theme.textMuted}>
                    {formatTime(duration)}
                  </ThemedText>
                </View>
              </View>
              <TouchableOpacity style={styles.downloadAudioButton} onPress={handleDownload}>
                <FontAwesome6 name="download" size={18} color={theme.primary} />
              </TouchableOpacity>
            </View>
          </View>
        )}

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
                placeholder="识别文本为空..."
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
                placeholder="请输入关键词，用逗号分隔..."
                placeholderTextColor={theme.textMuted}
                editable={!saving && !extractingKeywords}
              />
            </View>
          </View>
        </View>

        {/* 思维导图 */}
        <View style={styles.section}>
          <ThemedView level="root" style={styles.sectionHeader}>
            <ThemedText variant="h4" color={theme.textPrimary}>
              思维导图
            </ThemedText>
          </ThemedView>
          <View style={styles.shadowDark}>
            <View style={styles.shadowLight}>
              <TextInput
                style={[styles.textInput, styles.mindmapInput]}
                value={editMindmap}
                onChangeText={setEditMindmap}
                multiline
                placeholder="思维导图为空，录音结束后会自动生成..."
                placeholderTextColor={theme.textMuted}
                editable={!saving}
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
                onPress={() => {
                  console.log('点击翻译按钮:', lang.code, 'record.text:', record.text?.substring(0, 50));
                  handleRetranslate(lang.code);
                }}
                disabled={translating}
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
              {(translating || translationResult) ? (
                <View style={styles.translatingContainer}>
                  {translating && (
                    <>
                      <FontAwesome6 name="rotate" size={24} color={theme.primary} />
                      <ThemedText variant="body" color={theme.textPrimary} style={styles.translatingText}>
                        正在翻译...
                      </ThemedText>
                    </>
                  )}
                  <ThemedText variant="body" color={theme.textPrimary} style={styles.translationResult}>
                    {translationResult.trim() || '等待翻译结果...'}
                  </ThemedText>
                </View>
              ) : (
                <ThemedText variant="body" color={theme.textPrimary} style={styles.translationResult}>
                  {record.translation || "翻译结果为空，请点击'翻译'按钮进行翻译..."}
                </ThemedText>
              )}
            </View>
          </View>
        </View>

        {/* AI 对话 */}
        <View style={styles.section}>
          <ThemedView level="root" style={styles.sectionHeader}>
            <TouchableOpacity
              style={styles.sectionHeaderContent}
              onPress={() => setShowChat(!showChat)}
            >
              <View style={styles.sectionTitleRow}>
                <ThemedText variant="h4" color={theme.textPrimary}>
                  AI 对话
                </ThemedText>
                <FontAwesome6
                  name={showChat ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={theme.textSecondary}
                />
              </View>
              <ThemedText variant="caption" color={theme.textSecondary} style={styles.chatSubtitle}>
                你好，我是Anny，有问题可以和我对话~
              </ThemedText>
            </TouchableOpacity>
          </ThemedView>

          {showChat && (
            <View style={styles.chatContainer}>
              {/* 对话历史 */}
              <ScrollView
                ref={chatScrollRef}
                style={styles.chatHistory}
                onContentSizeChange={() => chatScrollRef.current?.scrollToEnd()}
              >
                {chatMessages.length === 0 && (
                  <View style={styles.chatEmpty}>
                    <ThemedText variant="caption" color={theme.textMuted}>
                      发送消息，针对录音内容进行问答
                    </ThemedText>
                  </View>
                )}
                {chatMessages.map((msg, index) => (
                  <View
                    key={index}
                    style={[
                      styles.chatMessage,
                      msg.role === 'user' ? styles.chatUserMessage : styles.chatAssistantMessage,
                    ]}
                  >
                    <ThemedText
                      variant="body"
                      color={msg.role === 'user' ? '#FFFFFF' : theme.textPrimary}
                    >
                      {msg.content}
                    </ThemedText>
                  </View>
                ))}
                {isChatting && (
                  <View style={[styles.chatMessage, styles.chatAssistantMessage]}>
                    <ThemedText variant="body" color={theme.textPrimary}>
                      思考中...
                    </ThemedText>
                  </View>
                )}
              </ScrollView>

              {/* 输入框 */}
              <View style={styles.chatInputContainer}>
                <TextInput
                  style={[styles.chatInput, { backgroundColor: theme.background, color: theme.text }]}
                  value={chatInput}
                  onChangeText={setChatInput}
                  placeholder="输入问题..."
                  placeholderTextColor={theme.textMuted}
                  onSubmitEditing={handleSendChat}
                  returnKeyType="send"
                  editable={!isChatting}
                />
                <TouchableOpacity
                  style={[styles.chatSendButton, { backgroundColor: theme.primary }]}
                  onPress={handleSendChat}
                  disabled={!chatInput.trim() || isChatting}
                >
                  <FontAwesome6 name="paper-plane" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 导入到学习任务弹窗 */}
      <Modal
        visible={showImportModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowImportModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowImportModal(false)}
        >
          <View
            style={[styles.importModal, { backgroundColor: theme.cardBackground }]}
            onStartShouldSetResponder={() => true}
          >
            <ThemedText style={styles.importModalTitle}>导入到学习任务</ThemedText>
            <ThemedText variant="caption" color={theme.textSecondary} style={styles.importModalSubtitle}>
              将思维导图添加到学习清单，随时复习
            </ThemedText>

            {/* 任务标题 */}
            <View style={styles.importField}>
              <ThemedText variant="small" color={theme.textSecondary}>任务标题</ThemedText>
              <TextInput
                style={[styles.importInput, { borderColor: theme.border, color: theme.text }]}
                value={importTitle}
                onChangeText={setImportTitle}
                placeholder={`思维导图学习 - ${new Date().toLocaleDateString()}`}
                placeholderTextColor={theme.textMuted}
              />
            </View>

            {/* 学科选择 */}
            <View style={styles.importField}>
              <ThemedText variant="small" color={theme.textSecondary}>学科</ThemedText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.importTags}>
                {subjects.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.importTag,
                      { backgroundColor: importSubject === s.name ? theme.primary : theme.background },
                    ]}
                    onPress={() => setImportSubject(s.name)}
                  >
                    <ThemedText
                      variant="small"
                      color={importSubject === s.name ? '#FFFFFF' : theme.textPrimary}
                    >
                      {s.name}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* 计划周期 */}
            <View style={styles.importField}>
              <ThemedText variant="small" color={theme.textSecondary}>计划周期</ThemedText>
              <View style={styles.importTags}>
                {periodOptions.map((p) => (
                  <TouchableOpacity
                    key={p.value}
                    style={[
                      styles.importTag,
                      { backgroundColor: importPeriod === p.value ? theme.primary : theme.background },
                    ]}
                    onPress={() => setImportPeriod(p.value)}
                  >
                    <ThemedText
                      variant="small"
                      color={importPeriod === p.value ? '#FFFFFF' : theme.textPrimary}
                    >
                      {p.label}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 操作按钮 */}
            <View style={styles.importButtons}>
              <TouchableOpacity
                style={[styles.importButton, { backgroundColor: theme.background }]}
                onPress={() => setShowImportModal(false)}
              >
                <ThemedText variant="body" color={theme.textPrimary}>取消</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.importButton, { backgroundColor: theme.primary }]}
                onPress={handleImportToStudy}
              >
                <ThemedText variant="body" color="#FFFFFF">确认导入</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </Screen>
  );
}
