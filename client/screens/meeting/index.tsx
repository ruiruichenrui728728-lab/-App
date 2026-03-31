import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
} from 'react-native';
import { Audio } from 'expo-av';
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

const SOURCE_LANGUAGES = [
  { code: 'zh-CN', name: '中文（简体）' },
  { code: 'zh-TW', name: '中文（繁体）' },
  { code: 'en-US', name: '英语（美式）' },
  { code: 'en-GB', name: '英语（英式）' },
  { code: 'ja-JP', name: '日语' },
  { code: 'ko-KR', name: '韩语' },
  { code: 'es-ES', name: '西班牙语' },
  { code: 'fr-FR', name: '法语' },
  { code: 'de-DE', name: '德语' },
  { code: 'it-IT', name: '意大利语' },
  { code: 'ru-RU', name: '俄语' },
  { code: 'ar-SA', name: '阿拉伯语' },
];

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

export default function MeetingRecordingScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasPermission, setHasPermission] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<RecordingResult | null>(null);

  const [sourceLanguage, setSourceLanguage] = useState('zh-CN');
  const [targetLanguage, setTargetLanguage] = useState('en-US');
  const [showSourceLangModal, setShowSourceLangModal] = useState(false);
  const [showTargetLangModal, setShowTargetLangModal] = useState(false);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Audio.requestPermissionsAsync();
      setHasPermission(status === 'granted');
    })();

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const startRecording = async () => {
    if (!hasPermission) {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('需要权限', '请授予录音权限');
        return;
      }
      setHasPermission(true);
    }

    if (recordingRef.current) {
      await recordingRef.current.stopAndUnloadAsync();
      recordingRef.current = null;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      await recording.startAsync();
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('录音失败:', error);
      Alert.alert('错误', '录音启动失败');
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;

    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;

      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      setIsRecording(false);

      if (uri) {
        await handleRecordingComplete(uri);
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
      const file = await createFormDataFile(
        audioUri,
        `recording_${Date.now()}.m4a`,
        'audio/mp4'
      );
      formData.append('file', file as any);
      formData.append('sourceLanguage', sourceLanguage);
      formData.append('targetLanguage', targetLanguage);

      const sse = new RNSSE(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/process`,
        {
          method: 'POST',
          body: formData,
          headers: {},
        }
      );

      let fullText = '';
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
    const secs = seconds % 60;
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
            <ThemedText variant="h5" color={theme.textPrimary} style={styles.sectionTitle}>
              语言设置
            </ThemedText>

            <View style={styles.languageRow}>
              <TouchableOpacity
                style={styles.languageSelector}
                onPress={() => setShowSourceLangModal(true)}
                disabled={isRecording || isProcessing}
              >
                <ThemedText variant="caption" color={theme.textSecondary}>
                  源语言
                </ThemedText>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {SOURCE_LANGUAGES.find(l => l.code === sourceLanguage)?.name}
                </ThemedText>
                <FontAwesome6 name="chevron-down" size={16} color={theme.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.languageSelector}
                onPress={() => setShowTargetLangModal(true)}
                disabled={isRecording || isProcessing}
              >
                <ThemedText variant="caption" color={theme.textSecondary}>
                  翻译为
                </ThemedText>
                <ThemedText variant="body" color={theme.textPrimary}>
                  {TARGET_LANGUAGES.find(l => l.code === targetLanguage)?.name}
                </ThemedText>
                <FontAwesome6 name="chevron-down" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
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
        visible={showSourceLangModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSourceLangModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowSourceLangModal(false)}
        >
          <View style={styles.modalContent}>
            <ThemedView level="root" style={styles.modalHeader}>
              <ThemedText variant="h5" color={theme.textPrimary}>
                选择源语言
              </ThemedText>
              <TouchableOpacity onPress={() => setShowSourceLangModal(false)}>
                <FontAwesome6 name="xmark" size={24} color={theme.textPrimary} />
              </TouchableOpacity>
            </ThemedView>

            <ScrollView style={styles.languageList}>
              {SOURCE_LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.languageItem,
                    sourceLanguage === lang.code && styles.languageItemSelected,
                  ]}
                  onPress={() => {
                    setSourceLanguage(lang.code);
                    setShowSourceLangModal(false);
                  }}
                >
                  <ThemedText
                    variant="body"
                    color={sourceLanguage === lang.code ? theme.primary : theme.textPrimary}
                  >
                    {lang.name}
                  </ThemedText>
                  {sourceLanguage === lang.code && (
                    <FontAwesome6 name="check" size={18} color={theme.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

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
              <ThemedText variant="h5" color={theme.textPrimary}>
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
