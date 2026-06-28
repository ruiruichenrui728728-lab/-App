import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  Platform,
  Text as RNText,
  Animated,
  Easing,
  TextInput,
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
import { Spacing } from '@/constants/theme';
import { createFormDataFile } from '@/utils';
import RNSSE from 'react-native-sse';
import { useGuestMode } from '@/contexts/GuestModeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';

// Web Speech API 类型声明（仅 Web）
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: (event: any) => void;
  onerror: (event: any) => void;
  onend: (event: any) => void;
}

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

// 音频分段上传间隔（毫秒）- 缩短为 1 秒以提升实时性
const SEGMENT_UPLOAD_INTERVAL = 1000;

// 检测是否为 Web 环境
const isWeb = Platform.OS === 'web';

// 获取浏览器支持的音频格式（ASR 支持的格式）
const getSupportedMimeType = (): string => {
  if (!isWeb) return '';

  const types = [
    'audio/mp4',
    'audio/wav',
    'audio/mpeg',
    'audio/webm;codecs=opus',
    'audio/webm',
  ];

  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      console.log('Supported MIME type:', type);
      return type;
    }
  }

  console.log('No supported MIME type found, using default');
  return '';
};

export default function MeetingRecordingScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  const { recordFeatureUsage } = useGuestMode();
  const { isAuthenticated } = useAuth();

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasPermission, setHasPermission] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingPhase, setProcessingPhase] = useState<string>(''); // 当前处理阶段提示
  const [result, setResult] = useState<RecordingResult | null>(null);

  // 实时识别文本
  const [realTimeSegments, setRealTimeSegments] = useState<RealTimeSegment[]>([]);

  const [targetLanguage, setTargetLanguage] = useState('en-US');
  const [showTargetLangModal, setShowTargetLangModal] = useState(false);
  const [mindmapText, setMindmapText] = useState<string>('');
  const [translationText, setTranslationText] = useState<string>('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [interimText, setInterimText] = useState<string>(''); // Web 实时识别临时结果
  const resultDataRef = useRef<{
    text: string; keywords: string[]; mindmap: string; translation: string;
  }>({ text: '', keywords: [], mindmap: '', translation: '' }); // 保存用数据 ref

  // AI 对话状态
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [activeResultTab, setActiveResultTab] = useState<'transcript' | 'keywords' | 'mindmap' | 'translation' | 'chat'>('transcript');
  const chatScrollRef = useRef<ScrollView>(null);

  // 发送对话
  const handleSendChat = async (text: string) => {
    if (!chatInput.trim() || isChatting || !text) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', content: userMessage }]);

    setIsChatting(true);

    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: text,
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

  // 脉动动画
  const pulseAnimRef = useRef(new Animated.Value(1));

  // 音频录制器（仅在移动端使用，但必须在顶层调用）
  const recorder = useAudioRecorder(
    RecordingPresets.HIGH_QUALITY,
    (status) => {
      // 记录状态变化（可选）
    }
  );

  useEffect(() => {
    if (isRecording) {
      const pulseAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimRef.current, {
            toValue: 1.5,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnimRef.current, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulseAnimation.start();
      return () => pulseAnimation.stop();
    } else {
      pulseAnimRef.current.setValue(1);
    }
  }, [isRecording]);

  // 自动滚动到实时识别文本底部
  useEffect(() => {
    if (realTimeSegments.length > 0 && realtimeScrollViewRef.current) {
      // 使用 setTimeout 确保 DOM 更新完成
      const timer = setTimeout(() => {
        realtimeScrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [realTimeSegments.length]);

  // Web 环境的 MediaRecorder 引用
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const uploadTimerRef = useRef<NodeJS.Timeout | null>(null);
  const uploadSegmentRef = useRef<(fileUri: string) => Promise<void>>(() => Promise.resolve());

  // Web Speech API 识别引用
  const webSpeechRef = useRef<SpeechRecognition | null>(null);
  const isRecordingRef = useRef(false); // 使用 ref 追踪录音状态，避免异步问题
  const webFinalTranscriptRef = useRef(''); // 累积 Web Speech API 最终识别结果

  // 实时识别文本滚动引用
  const realtimeScrollViewRef = useRef<ScrollView>(null);

  // Web 环境支持的音频 MIME 类型
  const supportedMimeTypeRef = useRef<string>(getSupportedMimeType());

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

  // 音频分段上传函数（仅移动端）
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

  // 用 ref 存储最新 uploadSegment，避免计时器 useEffect 的依赖变化导致 setInterval 反复重建
  uploadSegmentRef.current = uploadSegment;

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

  // 计时器 effect — 只依赖 isRecording，避免 uploadSegment 引用变化导致 timer 反复重建
  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isRecording]);

  // 分段上传 effect — 仅移动端，通过 ref 避免依赖变化
  useEffect(() => {
    if (isRecording && !isWeb && recorder?.uri) {
      uploadTimerRef.current = setInterval(() => {
        uploadSegmentRef.current(recorder.uri!);
      }, SEGMENT_UPLOAD_INTERVAL);
    } else {
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
    }
    return () => {
      if (uploadTimerRef.current) {
        clearInterval(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
    };
  }, [isRecording, recorder?.uri]);

  const startRecording = async () => {
    // 检查游客模式 - 如果是第二次使用，需要登录
    const canUse = recordFeatureUsage('recording');
    if (!canUse) {
      return; // 登录提示弹窗会自动显示
    }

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
        // Web 环境：使用 MediaRecorder + Web Speech API
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

        // 使用浏览器支持的音频格式
        const mimeType = supportedMimeTypeRef.current;
        console.log('Using MIME type:', mimeType);

        if (!mimeType) {
          Alert.alert('错误', '您的浏览器不支持音频录制');
          setIsRecording(false);
          return;
        }

        const mediaRecorder = new MediaRecorder(stream, { mimeType });

        audioChunksRef.current = [];

        // 收集音频数据
        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.start();
        mediaRecorderRef.current = mediaRecorder;

        // 启动 Web Speech API 进行实时识别
        const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognitionClass) {
          const recognition = new SpeechRecognitionClass();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'zh-CN'; // 默认中文

          let finalTranscript = '';

          recognition.onresult = (event: any) => {
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
              const transcript = event.results[i][0].transcript;
              if (event.results[i].isFinal) {
                finalTranscript += transcript + ' ';
                webFinalTranscriptRef.current = finalTranscript;
                const newSegment: RealTimeSegment = {
                  id: Date.now().toString(),
                  text: transcript,
                  timestamp: Date.now(),
                };
                setRealTimeSegments((prev) => {
                  const lastSegment = prev[prev.length - 1];
                  if (lastSegment && lastSegment.text === transcript) {
                    return prev;
                  }
                  return [...prev, newSegment];
                });
                // 清除临时文本，因为已经变为正式结果
                setInterimText('');
              } else {
                interimTranscript += transcript;
              }
            }

            // 实时显示临时识别结果
            if (interimTranscript) {
              setInterimText(interimTranscript);
            }
          };

          recognition.onerror = (event: any) => {
            // aborted 错误通常是已有新的识别实例在运行，忽略即可
            if (event.error === 'aborted') {
              console.log('Speech recognition aborted (expected on restart)');
              return;
            }
            // no-speech 表示用户没说话，正常情况
            if (event.error === 'no-speech') {
              console.log('Speech recognition: no speech detected');
              return;
            }
            console.error('Speech recognition error:', event.error);
          };

          recognition.onend = () => {
            // 使用 ref 追踪状态，避免异步问题
            if (isRecordingRef.current) {
              // 延迟重启避免 "aborted" 错误
              setTimeout(() => {
                if (isRecordingRef.current) {
                  try {
                    recognition.start();
                  } catch (e: any) {
                    console.log('Speech recognition restart failed:', e.message);
                  }
                }
              }, 250);
            }
          };

          recognition.start();
          webSpeechRef.current = recognition;
          console.log('Web Speech API started');
        } else {
          console.warn('Web Speech API not supported in this browser');
        }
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
      isRecordingRef.current = true; // 同步更新 ref
      webFinalTranscriptRef.current = ''; // 重置 Web 累积文本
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
        // Web 环境：停止 MediaRecorder 和 Web Speech API
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
          mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        }

        // 停止 Web Speech API
        if (webSpeechRef.current) {
          webSpeechRef.current.stop();
          webSpeechRef.current = null;
        }

        // 等待语音识别完成最后的识别结果 + MediaRecorder 完成停止
        await new Promise<void>(resolve => setTimeout(resolve, 500));

        // 创建音频文件
        if (audioChunksRef.current.length > 0) {
          const mimeType = supportedMimeTypeRef.current || 'audio/webm';
          const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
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
      isRecordingRef.current = false; // 同步更新 ref

      // 处理完整的录音
      if (audioUri) {
        await handleRecordingComplete(audioUri);
      }
    } catch (error) {
      console.error('停止录音失败:', error);
      Alert.alert('错误', '停止录音失败');
      setIsRecording(false);
      isRecordingRef.current = false;
    }
  };

  const handleRecordingComplete = async (audioUri: string) => {
    setIsProcessing(true);
    setResult(null);
    setKeywords([]);
    setMindmapText('');
    setTranslationText('');

    // 等待状态更新完成（确保 realTimeSegments 是最新的）
    await new Promise<void>(resolve => setTimeout(resolve, 100));

    try {
      const formData = new FormData();

      if (isWeb) {
        const response = await fetch(audioUri);
        const blob = await response.blob();
        formData.append('file', blob);
      } else {
        const file = await createFormDataFile(audioUri, `recording_${Date.now()}.m4a`, 'audio/mp4');
        formData.append('file', file as any);
      }

      // 优先使用 realTimeSegments state，如果为空则回退到 Web ref 累积文本
      const segmentsText = realTimeSegments.map(seg => seg.text).join(' ');
      const finalText = segmentsText || webFinalTranscriptRef.current || '';
      if (finalText) {
        formData.append('fullText', finalText);
        console.log('发送 fullText 到后端:', finalText);
      } else {
        console.log('警告: realTimeSegments 为空，fullText 不会被发送');
      }

      formData.append('targetLanguage', targetLanguage);

      const sseUrl = `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/meeting/process`;
      const sse = new RNSSE(sseUrl, {
        method: 'POST',
        body: formData,
      });

      // 保存录音记录（提取为公共函数，[DONE] 和 error 路径都会调用）
      const saveRecord = async (partialData?: { text?: string; keywords?: string[]; mindmap?: string; translation?: string }) => {
        const data = partialData || {
          text: resultDataRef.current.text,
          keywords: resultDataRef.current.keywords,
          mindmap: resultDataRef.current.mindmap,
          translation: resultDataRef.current.translation,
        };
        console.log('[saveRecord] 开始保存，数据:', JSON.stringify({ textLen: (data.text || '').length, keywordsLen: (data.keywords || []).length, mindmapLen: (data.mindmap || '').length }));

        try {
          const token = await AsyncStorage.getItem('auth_token');
          console.log('[saveRecord] token:', token ? '已获取' : '无 token（未登录）');

          // 第一步：上传音频文件
          let audioFileKey = '';
          try {
            const uploadFormData = new FormData();
            if (isWeb) {
              const audioResponse = await fetch(audioUri);
              const audioBlob = await audioResponse.blob();
              const ext = supportedMimeTypeRef.current === 'audio/webm' ? 'webm' : 'm4a';
              uploadFormData.append('file', audioBlob, `recording.${ext}`);
            } else {
              const file = await createFormDataFile(audioUri, `recording_${Date.now()}.m4a`, 'audio/mp4');
              uploadFormData.append('file', file as any);
            }
            const uploadResponse = await fetch(
              `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records/upload-audio`,
              {
                method: 'POST',
                headers: {
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: uploadFormData,
              },
            );
            if (uploadResponse.ok) {
              const uploadResult = await uploadResponse.json();
              audioFileKey = uploadResult.fileKey || '';
              console.log('[saveRecord] 音频上传成功, fileKey:', audioFileKey);
            } else {
              console.log('[saveRecord] 音频上传失败，继续保存记录:', uploadResponse.status);
            }
          } catch (uploadErr) {
            console.error('[saveRecord] 音频上传异常:', uploadErr);
            // 音频上传失败不阻塞记录保存
          }

          // 第二步：保存录音记录
          const response = await fetch(
            `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL}/api/v1/records`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                title: `会议记录 ${new Date().toLocaleString('zh-CN')}`,
                text: data.text || '',
                keywords: data.keywords || [],
                mindmap: data.mindmap || '',
                translation: data.translation || '',
                targetLanguage: targetLanguage,
                duration: recordingTime,
                audioFileKey,
              }),
            },
          );

          console.log('[saveRecord] 响应状态:', response.status);

          if (response.ok) {
            console.log('[saveRecord] 保存成功');
            setRealTimeSegments([]);
            setResult(null);
            setKeywords([]);
            setMindmapText('');
            setTranslationText('');
            resultDataRef.current = { text: '', keywords: [], mindmap: '', translation: '' };
            router.push('/recording-records');
          } else {
            const errorData = await response.json().catch(() => ({}));
            console.log('[saveRecord] 保存失败:', response.status, errorData);
            if (response.status === 401) {
              Alert.alert(
                '未登录',
                '请先登录后再录音，登录后录音记录将自动保存。\n\n请在「我的」页面注册或登录。',
                [
                  { text: '知道了', style: 'cancel' },
                  { text: '去登录', onPress: () => router.push('/profile') },
                ],
              );
            } else {
              Alert.alert('保存失败', errorData?.detail || '请重试');
            }
          }
        } catch (e) {
          console.error('[saveRecord] 网络错误:', e);
          Alert.alert('保存失败', '网络错误，请检查后端服务是否启动');
        }
      };

      // 检查是否有部分数据可保存（用于 error 路径）
      const checkAndSavePartial = () => {
        const hasData =
          (resultDataRef.current.text && resultDataRef.current.text.trim().length > 0) ||
          (resultDataRef.current.keywords && resultDataRef.current.keywords.length > 0) ||
          (resultDataRef.current.mindmap && resultDataRef.current.mindmap.trim().length > 0);
        if (hasData) {
          console.log('[checkAndSavePartial] 有部分数据，尝试保存');
          saveRecord();
        } else {
          console.log('[checkAndSavePartial] 无数据可保存');
        }
      };

      sse.addEventListener('message', (event) => {
        if (event.data === '[DONE]') {
          sse.close();
          setIsProcessing(false);
          setProcessingPhase('');

          saveRecord();
          return;
        }

        try {
          if (!event.data) return;
          const data = JSON.parse(event.data);

          switch (data.type) {
            case 'text':
              setProcessingPhase('正在整理会议纪要...');
              setResult({ text: data.content, keywords: [], mindmap: '', translation: '' });
              resultDataRef.current.text = data.content;
              break;
            case 'keywords':
              setProcessingPhase('正在提取关键词...');
              setKeywords(data.content);
              resultDataRef.current.keywords = data.content;
              setResult(prev => prev ? { ...prev, keywords: data.content } : prev);
              break;
            case 'summary':
              setProcessingPhase('正在生成摘要...');
              setResult(prev => prev ? { ...prev, text: (prev.text || '') + '\n\n【会议摘要】\n' + data.content } : prev);
              resultDataRef.current.text = (resultDataRef.current.text || '') + '\n\n【会议摘要】\n' + data.content;
              break;
            case 'mindmap':
              setProcessingPhase('正在生成思维导图...');
              setMindmapText(prev => prev + data.content);
              resultDataRef.current.mindmap += data.content;
              setResult(prev => prev ? { ...prev, mindmap: (prev.mindmap || '') + data.content } : prev);
              break;
            case 'translation':
              setProcessingPhase('正在翻译...');
              setTranslationText(prev => prev + data.content);
              resultDataRef.current.translation += data.content;
              setResult(prev => prev ? { ...prev, translation: (prev.translation || '') + data.content } : prev);
              break;
            case 'error':
              Alert.alert('错误', data.message);
              break;
          }
        } catch (e) {
          console.error('解析 SSE 数据失败:', e, event.data);
        }
      });

      sse.addEventListener('error', (error: any) => {
        console.error('[SSE] 连接错误:', error);
        sse.close();
        setIsProcessing(false);
        setProcessingPhase('');
        // SSE 出错时也尝试保存已有数据
        checkAndSavePartial();
        Alert.alert('处理失败', '音频处理中断，已有数据已自动保存');
      });
    } catch (error) {
      console.error('[录音] 处理失败:', error);
      setIsProcessing(false);
      setProcessingPhase('');
      // catch 路径也尝试保存
      checkAndSavePartial();
      Alert.alert('处理失败', '音频处理中断，已有数据已自动保存');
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
          <View style={styles.headerContent}>
            <View style={styles.headerLeft}>
              <ThemedText variant="h3" color={theme.textPrimary}>
                会议/课程记录
              </ThemedText>
              <ThemedText variant="caption" color={theme.textSecondary}>
                点击开始录音，保存后可手动转换为文本、关键词和翻译
              </ThemedText>
            </View>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => router.push('/recording-records')}
            >
              <FontAwesome6 name="list-ul" size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>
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

        {/* 实时识别文本 - 录音时显示 */}
        {(isRecording || realTimeSegments.length > 0) && (
          <>
            <ThemedView level="root" style={styles.sectionHeader}>
              <View style={styles.sectionHeaderContent}>
                <ThemedText variant="h4" color={theme.textPrimary}>
                  {isWeb
                    ? (isRecording ? '录音中' : '录音识别')
                    : (isRecording ? '实时转写中' : '实时识别')
                  }
                </ThemedText>
                {isRecording && !isWeb && (
                  <View style={styles.recordingIndicator}>
                    {/* eslint-disable react-hooks/refs */}
                    <Animated.View
                      style={[
                        styles.pulsingDot,
                        {
                          transform: [{ scale: pulseAnimRef.current }],
                          opacity: pulseAnimRef.current.interpolate({
                            inputRange: [1, 1.5],
                            outputRange: [1, 0.5],
                          }),
                        },
                      ]}
                    />
                    {/* eslint-enable react-hooks/refs */}
                  </View>
                )}
              </View>
            </ThemedView>

            <View style={styles.shadowDark}>
              <View style={[styles.shadowLight, styles.realtimeContainer]}>
                {realTimeSegments.length > 0 ? (
                  // 有识别内容 — Web 和移动端统一显示实时转写
                  <ScrollView
                    ref={realtimeScrollViewRef}
                    style={styles.realtimeScroll}
                    contentContainerStyle={styles.realtimeScrollContent}
                  >
                    {isRecording && (
                      <View style={styles.liveIndicator}>
                        <Animated.View
                          style={[
                            {
                              width: 8,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: '#FF4D4F',
                              marginRight: 8,
                            },
                          ]}
                        />
                        <ThemedText variant="caption" color="#FF4D4F">
                          实时转写中
                        </ThemedText>
                      </View>
                    )}
                    {realTimeSegments.map((segment, index) => (
                      <View
                        key={segment.id}
                        style={[
                          styles.segmentItem,
                          index === realTimeSegments.length - 1 && isRecording && styles.segmentItemLatest,
                        ]}
                      >
                        <ThemedText variant="caption" color={theme.textMuted}>
                          {formatTime(Math.floor(segment.timestamp / 1000))}
                        </ThemedText>
                        <ThemedText
                          variant="body"
                          color={theme.textPrimary}
                          style={styles.segmentText}
                        >
                          {segment.text}
                        </ThemedText>
                      </View>
                    ))}
                    {/* 实时 interim 结果 — 秒级更新，无需等待完整句子 */}
                    {interimText ? (
                      <View style={styles.interimItem}>
                        <FontAwesome6 name="bolt" size={12} color={theme.primary} style={{ marginRight: 6 }} />
                        <ThemedText
                          variant="body"
                          color={theme.primary}
                          style={styles.interimText}
                        >
                          {interimText}
                        </ThemedText>
                      </View>
                    ) : null}
                  </ScrollView>
                ) : (
                  // 暂无识别内容 → 或者有 interim 但还没有 final 结果
                  <View style={styles.emptyRealtime}>
                    {interimText ? (
                      <View style={styles.interimItem}>
                        <FontAwesome6 name="bolt" size={14} color={theme.primary} style={{ marginRight: 8 }} />
                        <ThemedText
                          variant="body"
                          color={theme.primary}
                          style={styles.interimText}
                        >
                          {interimText}
                        </ThemedText>
                      </View>
                    ) : (
                      <ThemedText variant="caption" color={theme.textMuted}>
                        {isRecording ? '正在聆听，请开始说话...' : '暂无识别内容'}
                      </ThemedText>
                    )}
                  </View>
                )}
              </View>
            </View>
          </>
        )}

        {/* 处理中的展示 */}
        {isProcessing && (
          <View style={[styles.shadowDark, styles.processingCard]}>
            <View style={styles.shadowLight}>
              <View style={styles.processingContainer}>
                <View style={styles.processingSpinner} />
                <ThemedText variant="h4" color={theme.primary} style={{ marginTop: Spacing.md }}>
                  AI 正在整理会议纪要
                </ThemedText>
                <ThemedText variant="caption" color={theme.textMuted} style={{ marginTop: Spacing.sm }}>
                  {processingPhase || '正在处理录音文件...'}
                </ThemedText>
              </View>
            </View>
          </View>
        )}

        {/* 录音结果展示 — 选项卡式布局 */}
        {result && !isProcessing && (
          <>
            {/* 结果选项卡 */}
            <View style={styles.resultTabs}>
              {[
                { key: 'transcript', icon: 'file-lines', label: '会议纪要' },
                { key: 'keywords', icon: 'tags', label: '关键词' },
                { key: 'mindmap', icon: 'diagram-project', label: '思维导图' },
                { key: 'translation', icon: 'language', label: '翻译' },
                { key: 'chat', icon: 'message', label: 'AI 对话' },
              ].map((tab) => (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.resultTab,
                    activeResultTab === tab.key && styles.resultTabActive,
                  ]}
                  onPress={() => setActiveResultTab(tab.key as typeof activeResultTab)}
                >
                  <FontAwesome6
                    name={tab.icon}
                    size={14}
                    color={activeResultTab === tab.key ? theme.primary : theme.textMuted}
                  />
                  <ThemedText
                    variant="caption"
                    color={activeResultTab === tab.key ? theme.primary : theme.textMuted}
                    style={styles.resultTabLabel}
                  >
                    {tab.label}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>

            {/* 会议纪要 */}
            {activeResultTab === 'transcript' && (
              <View style={styles.shadowDark}>
                <View style={styles.shadowLight}>
                  <ThemedText variant="h4" color={theme.textPrimary} style={styles.resultSectionTitle}>
                    📝 会议转写
                  </ThemedText>
                  <ThemedText variant="body" color={theme.textPrimary} style={styles.resultText}>
                    {result.text}
                  </ThemedText>
                </View>
              </View>
            )}

            {/* 关键词 */}
            {activeResultTab === 'keywords' && (
              <View style={styles.shadowDark}>
                <View style={styles.shadowLight}>
                  <ThemedText variant="h4" color={theme.textPrimary} style={styles.resultSectionTitle}>
                    🔑 关键词
                  </ThemedText>
                  {keywords.length > 0 ? (
                    <View style={styles.keywordsContainer}>
                      {keywords.map((keyword, index) => (
                        <View key={index} style={styles.keywordTag}>
                          <ThemedText variant="small" color={theme.primary}>
                            {keyword}
                          </ThemedText>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <ThemedText variant="caption" color={theme.textMuted}>
                      暂无关键词
                    </ThemedText>
                  )}
                </View>
              </View>
            )}

            {/* 思维导图 */}
            {activeResultTab === 'mindmap' && (
              <View style={styles.shadowDark}>
                <View style={styles.shadowLight}>
                  <ThemedText variant="h4" color={theme.textPrimary} style={styles.resultSectionTitle}>
                    🧠 思维导图
                  </ThemedText>
                  {result.mindmap ? (
                    <ThemedText variant="body" color={theme.textPrimary} style={styles.resultText}>
                      {result.mindmap}
                    </ThemedText>
                  ) : (
                    <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                      <ThemedText variant="caption" color={theme.textMuted}>
                        思维导图生成中...
                      </ThemedText>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* 翻译 */}
            {activeResultTab === 'translation' && (
              <View style={styles.shadowDark}>
                <View style={styles.shadowLight}>
                  <ThemedText variant="h4" color={theme.textPrimary} style={styles.resultSectionTitle}>
                    🌐 翻译结果
                  </ThemedText>
                  {result.translation ? (
                    <ThemedText variant="body" color={theme.textPrimary} style={styles.resultText}>
                      {result.translation}
                    </ThemedText>
                  ) : (
                    <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                      <ThemedText variant="caption" color={theme.textMuted}>
                        翻译生成中...
                      </ThemedText>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* AI 对话 */}
            {activeResultTab === 'chat' && (
              <>
                <View style={styles.shadowDark}>
                  <View style={styles.shadowLight}>
                    <ThemedText variant="h4" color={theme.textPrimary} style={styles.resultSectionTitle}>
                      💬 AI 对话
                    </ThemedText>
                    <ThemedText variant="caption" color={theme.textMuted}>
                      针对录音内容提问，AI 将基于会议内容回答
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.chatContainer}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickQuestions}>
                    {[
                      '这段内容讲了什么？',
                      '有哪些关键点？',
                      '提取待办事项',
                      '总结成一句话',
                    ].map((q, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[styles.quickQuestionChip, { backgroundColor: theme.primary + '20' }]}
                        onPress={() => {
                          setChatInput(q);
                          handleSendChat(result.text);
                        }}
                      >
                        <ThemedText variant="caption" color={theme.primary}>
                          {q}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <ScrollView
                    ref={chatScrollRef}
                    style={styles.chatHistory}
                    onContentSizeChange={() => chatScrollRef.current?.scrollToEnd()}
                  >
                    {chatMessages.length === 0 && (
                      <View style={styles.chatEmpty}>
                        <ThemedText variant="caption" color={theme.textMuted}>
                          针对录音内容提问，或点击上方快捷问题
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
                  <View style={styles.chatInputContainer}>
                    <TextInput
                      style={[styles.chatInput, { backgroundColor: theme.background, color: theme.text }]}
                      value={chatInput}
                      onChangeText={setChatInput}
                      placeholder="输入问题..."
                      placeholderTextColor={theme.textMuted}
                      onSubmitEditing={() => handleSendChat(result.text)}
                      returnKeyType="send"
                      editable={!isChatting}
                    />
                    <TouchableOpacity
                      style={[styles.chatSendButton, { backgroundColor: theme.primary }]}
                      onPress={() => handleSendChat(result.text)}
                      disabled={!chatInput.trim() || isChatting}
                    >
                      <FontAwesome6 name="paper-plane" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            )}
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
