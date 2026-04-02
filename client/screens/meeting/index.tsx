import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  Platform,
  Text as RNText,
} from 'react-native';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  RecordingPresets,
} from 'expo-audio';
import { useAudioRecorder } from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { createStyles } from './styles';
import { createFormDataFile } from '@/utils';
import RNSSE from 'react-native-sse';

type RecordingResult = {
  text: string;
  keywords: string[];
  mindmap: string;
  translation: string;
};

type RealTimeSegment = {
  id: string;
  text: string;
  timestamp: number;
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

// 音频分段上传间隔（毫秒）
const SEGMENT_UPLOAD_INTERVAL = 3000;

// 检测是否为 Web 环境
const isWeb = Platform.OS === 'web';

export default function MeetingRecordingScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasPermission, setHasPermission] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<RecordingResult | null>(null);

  // 实时识别文本
  const [realTimeSegments, setRealTimeSegments] = useState<RealTimeSegment[]>([]);

  const [targetLanguage, setTargetLanguage] = useState('en-US');
  const [showTargetLangModal, setShowTargetLangModal] = useState(false);

  // 仅在移动端使用 expo-audio
  const recorder = !isWeb ? useAudioRecorder(
    RecordingPresets.HIGH_QUALITY,
    (status) => {
      // 记录状态变化（可选）
    }
  ) : null;

  // Web 环境的 MediaRecorder 引用
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const uploadTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 清理函数
  const cleanup = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (uploadTimerRef.current) {
      clearInterval(uploadTimerRef.current);
      uploadTimerRef.current = null;
    }
  };

  // 音频分段上传函数
  const uploadSegment = async (fileUri: string) => {
    if (!isRecording || !fileUri) return;

    try {
      // 检查文件是否存在
      const fileExists = await FileSystem.getInfoAsync(fileUri);
      if (!fileExists.exists) return;

      // 创建 FormData 上传片段
      const formData = new FormData();
      const file = await createFormDataFile(fileUri, `segment_${Date.now()}.m4a`, 'audio/mp4');
      formData.append('file', file as any);
      formData.append('targetLanguage', targetLanguage);
      formData.append('isRealtime', 'true');
      formData.append('timestamp', Date.now().toString());

      // 发送到后端识别
      const response = await fetch(`${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/segment`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        if (data.text) {
          const newSegment: RealTimeSegment = {
            id: Date.now().toString(),
            text: data.text,
            timestamp: Date.now(),
          };
          setRealTimeSegments((prev) => {
            // 检查是否已经存在相同的文本，避免重复
            const lastSegment = prev[prev.length - 1];
            if (lastSegment && lastSegment.text === data.text) {
              return prev;
            }
            return [...prev, newSegment];
          });
        }
      }
    } catch (error) {
      console.error('分段上传失败:', error);
    }
  };

  useEffect(() => {
    (async () => {
      if (isWeb) {
        // Web 环境：使用原生 getUserMedia API
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          setHasPermission(true);
          // 不立即开始录音，只获取权限
          stream.getTracks().forEach(track => track.stop());
        } catch (error) {
          console.error('麦克风权限获取失败:', error);
          Alert.alert('需要权限', '请授予麦克风权限');
          setHasPermission(false);
        }
      } else {
        // 移动端：使用 expo-audio
        const { status } = await requestRecordingPermissionsAsync();
        setHasPermission(status === 'granted');
      }
    })();

    return () => {
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      // 启动分段上传定时器（仅移动端）
      if (!isWeb && recorder && recorder.uri) {
        uploadTimerRef.current = setInterval(() => {
          uploadSegment(recorder.uri);
        }, SEGMENT_UPLOAD_INTERVAL);
      }
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
    };
  }, [isRecording, uploadSegment]);

  const startRecording = async () => {
    if (!hasPermission) {
      if (isWeb) {
        // Web 环境：请求权限
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          setHasPermission(true);
          stream.getTracks().forEach(track => track.stop());
        } catch (error) {
          console.error('麦克风权限获取失败:', error);
          Alert.alert('需要权限', '请授予麦克风权限');
          return;
        }
      } else {
        // 移动端：请求权限
        const { status } = await requestRecordingPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('需要权限', '请授予录音权限');
          return;
        }
        setHasPermission(true);
      }
    }

    try {
      if (isWeb) {
        // Web 环境：使用 MediaRecorder（完全绕过 expo-audio）
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        
        audioChunksRef.current = [];
        
        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };
        
        mediaRecorder.start();
        mediaRecorderRef.current = mediaRecorder;
      } else {
        // 移动端：使用 expo-audio
        // 设置音频模式
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });

        // 开始录音
        if (recorder) {
          recorder.record();
        }
      }

      setIsRecording(true);
      setRecordingTime(0);
      setRealTimeSegments([]);
      setResult(null);
    } catch (error) {
      console.error('录音失败:', error);
      Alert.alert('错误', '录音启动失败');
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    try {
      let audioUri: string | null = null;

      if (isWeb) {
        // Web 环境：停止 MediaRecorder
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
          mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        }
        
        // 等待录音完成
        await new Promise<void>((resolve) => {
          if (mediaRecorderRef.current) {
            mediaRecorderRef.current.onstop = () => resolve();
          } else {
            resolve();
          }
        });
        
        // 创建音频文件
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          audioUri = URL.createObjectURL(audioBlob);
        }
      } else {
        // 移动端：停止 expo-audio
        if (recorder) {
          await recorder.stop();
          audioUri = recorder.uri;
        }
      }

      // 清理定时器
      cleanup();

      setIsRecording(false);

      // 处理完整的录音
      if (audioUri) {
        await handleRecordingComplete(audioUri);
      }
    } catch (error) {
      console.error('停止录音失败:', error);
      Alert.alert('错误', '停止录音失败');
      setIsRecording(false);
    }
  };

  const handleRecordingComplete = async (audioUri: string) => {
    setIsProcessing(true);

    try {
      const formData = new FormData();
      
      if (isWeb) {
        // Web 环境：使用 Blob
        const response = await fetch(audioUri);
        const blob = await response.blob();
        formData.append('file', blob, `recording_${Date.now()}.webm`);
      } else {
        // 移动端：使用文件 URI
        const file = await createFormDataFile(audioUri, `recording_${Date.now()}.m4a`, 'audio/mp4');
        formData.append('file', file as any);
      }
      
      formData.append('targetLanguage', targetLanguage);
      formData.append('fullText', realTimeSegments.map(s => s.text).join('\n'));

      const sse = new RNSSE(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/process`,
        {
          method: 'POST',
          body: formData,
          headers: {},
        }
      );

      let fullText = realTimeSegments.map(s => s.text).join('\n');
      let keywords: string[] = [];
      let mindmap = '';
      let translation = '';

      sse.addEventListener('message', (event: any) => {
        if (event.data === '[DONE]') {
          sse.close();
          setResult({
            text: fullText,
            keywords,
            mindmap,
            translation,
          });
          setIsProcessing(false);
          return;
        }

        try {
          const data = JSON.parse(event.data);

          if (data.type === 'text') {
            fullText += data.content;
          } else if (data.type === 'keywords') {
            keywords = data.content;
          } else if (data.type === 'mindmap') {
            mindmap += data.content;
          } else if (data.type === 'translation') {
            translation += data.content;
          }
        } catch (e) {
          console.error('解析SSE消息失败:', e);
        }
      });

      sse.addEventListener('error', (error: any) => {
        console.error('SSE错误:', error);
        sse.close();
        setIsProcessing(false);
        Alert.alert('错误', '处理录音失败');
      });
    } catch (error) {
      console.error('处理录音失败:', error);
      setIsProcessing(false);
      Alert.alert('错误', '处理录音失败');
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ThemedView level="root" style={styles.header}>
          <ThemedText variant="h3" color={theme.textPrimary}>
            会议/课程记录
          </ThemedText>
          <ThemedText variant="caption" color={theme.textSecondary}>
            点击开始录音，自动转换为文本、关键词和思维导图
          </ThemedText>
        </ThemedView>

        <View style={styles.shadowDark}>
          <View style={styles.shadowLight}>
            <ThemedText variant="h4" color={theme.textPrimary} style={styles.sectionTitle}>
              语言设置
            </ThemedText>

            <TouchableOpacity
              style={styles.languageSelector}
              onPress={() => setShowTargetLangModal(true)}
              disabled={isRecording || isProcessing}
            >
              <FontAwesome6 name="language" size={20} color={theme.primary} />
              <View style={styles.languageInfo}>
                <ThemedText variant="caption" color={theme.textSecondary}>
                  翻译为
                </ThemedText>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {TARGET_LANGUAGES.find(l => l.code === targetLanguage)?.name}
                </ThemedText>
              </View>
              <FontAwesome6 name="chevron-down" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.shadowDark}>
          <View style={styles.shadowLight}>
            <View style={styles.recordingArea}>
              <TouchableOpacity
                style={[
                  styles.recordButton,
                  isRecording && styles.recordButtonActive,
                ]}
                onPress={isRecording ? stopRecording : startRecording}
                disabled={isProcessing}
              >
                <FontAwesome6
                  name={isRecording ? 'stop' : 'microphone'}
                  size={32}
                  color={isRecording ? '#FFFFFF' : theme.primary}
                />
              </TouchableOpacity>

              <View style={styles.recordingInfo}>
                <ThemedText
                  variant="h2"
                  color={isRecording ? theme.primary : theme.textPrimary}
                >
                  {formatTime(recordingTime)}
                </ThemedText>
                <ThemedText
                  variant="caption"
                  color={theme.textMuted}
                  style={styles.statusText}
                >
                  {isProcessing
                    ? '处理中...'
                    : isRecording
                    ? '正在录音'
                    : '点击开始录音'}
                </ThemedText>
              </View>
            </View>
          </View>
        </View>

        {/* 实时识别文本 */}
        {realTimeSegments.length > 0 && (
          <>
            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                实时识别
              </ThemedText>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                {realTimeSegments.map((segment) => (
                  <View key={segment.id} style={styles.segmentItem}>
                    <ThemedText variant="caption" color={theme.textMuted}>
                      {formatTime(Math.floor(segment.timestamp / 1000))}
                    </ThemedText>
                    <ThemedText variant="body" color={theme.textPrimary}>
                      {segment.text}
                    </ThemedText>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {result && (
          <>
            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                识别文本
              </ThemedText>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {result.text}
                </ThemedText>
              </View>
            </View>

            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                关键词
              </ThemedText>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                <View style={styles.keywordsContainer}>
                  {result.keywords.map((keyword, index) => (
                    <View key={index} style={styles.keywordTag}>
                      <ThemedText variant="small" color={theme.primary}>
                        {keyword}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                思维导图
              </ThemedText>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {result.mindmap}
                </ThemedText>
              </View>
            </View>

            <ThemedView level="root" style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                翻译
              </ThemedText>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={styles.shadowLight}>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {result.translation}
                </ThemedText>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <Modal
        visible={showTargetLangModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTargetLangModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowTargetLangModal(false)}
        >
          <View style={styles.modalContent}>
            <ThemedView level="root" style={styles.modalHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>
                选择翻译目标语言
              </ThemedText>
              <TouchableOpacity onPress={() => setShowTargetLangModal(false)}>
                <FontAwesome6 name="xmark" size={24} color={theme.textPrimary} />
              </TouchableOpacity>
            </ThemedView>

            <ScrollView style={styles.languageList}>
              {TARGET_LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.languageItem,
                    targetLanguage === lang.code && styles.languageItemSelected,
                  ]}
                  onPress={() => {
                    setTargetLanguage(lang.code);
                    setShowTargetLangModal(false);
                  }}
                >
                  <ThemedText
                    variant="body"
                    color={targetLanguage === lang.code ? theme.primary : theme.textPrimary}
                  >
                    {lang.name}
                  </ThemedText>
                  {targetLanguage === lang.code && (
                    <FontAwesome6 name="check" size={18} color={theme.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </Screen>
  );
}
