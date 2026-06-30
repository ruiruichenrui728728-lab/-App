/**
 * 费曼学习法页面 - AI 对话模式
 * 用户作为"老师"向 AI 讲解知识点，AI 作为"学生"提问和反馈
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: number;
}

// 模拟 AI 学生回应（实际项目中替换为真实 API 调用）
const simulateAIResponse = async (
  userMessage: string,
  topic: string,
  conversationHistory: Message[]
): Promise<string> => {
  // 模拟延迟
  await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));

  const lowerMsg = userMessage.toLowerCase();
  const msgCount = conversationHistory.filter((m) => m.role === 'user').length;

  // 根据对话轮次和内容给出不同回应
  if (msgCount <= 1) {
    const responses = [
      `老师好！我对"${topic}"还不太理解，您能用更简单的例子再解释一下吗？比如生活中有什么类似的场景？🤔`,
      `听起来很有意思！不过我有个疑问：这个概念的核心原理是什么？能不能用一句话概括？`,
      `嗯嗯，我在认真听！但是"${topic}"和其他知识有什么联系呢？能不能帮我串一下？`,
    ];
    return responses[msgCount % responses.length];
  }

  if (msgCount <= 3) {
    const responses = [
      `哦！我好像有点明白了。那如果遇到一个反例怎么办？比如……能不能验证一下这个理论？`,
      `老师，我想确认一下：是不是可以理解为……（请老师帮我纠正理解偏差）`,
      `这个地方我觉得还有点模糊，能不能再讲一遍？或者换个角度解释？`,
    ];
    return responses[msgCount % responses.length];
  }

  if (lowerMsg.includes('总结') || lowerMsg.includes('概括')) {
    return `好的老师！让我来总结一下您教我的：\n\n关于"${topic}"，核心要点是……\n\n不过我还有个小疑问：在实际应用场景中，这个知识最常用的地方是哪里呢？`;
  }

  if (lowerMsg.includes('例子') || lowerMsg.includes('举例')) {
    return `哇，这个例子很清楚！但是我想问：如果条件变了（比如……），结论还成立吗？能帮我分析一下边界条件吗？`;
  }

  const advancedResponses = [
    `我越来越理解了！不过老师，您能不能出一道题来测试我是否真的掌握了？我想检验一下自己 📝`,
    `谢谢老师！我现在试着用自己的话复述一遍，您听听对不对……（请老师纠正）`,
    `这个知识点我已经理解了 80%！但那个最难的 20% 是……能再深入讲讲吗？`,
    `老师教得真好！我想把这个知识讲给我同学听，您觉得我应该怎么讲才更容易让人懂？`,
  ];
  return advancedResponses[msgCount % advancedResponses.length];
};

export default function FeynmanScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);

  const [topic, setTopic] = useState('');
  const [isSessionStarted, setIsSessionStarted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);

  // 开始费曼教学
  const startSession = () => {
    if (!topic.trim()) {
      Alert.alert('提示', '请先输入你要讲解的知识点');
      return;
    }
    setIsSessionStarted(true);
    const welcomeMsg: Message = {
      id: Date.now().toString(),
      role: 'ai',
      content: `👋 老师你好！我是你的 AI 学生～\n\n今天你要教我的是「**${topic.trim()}**」对吗？\n\n我已经准备好了，请开始你的教学吧！我会认真听讲，有不懂的地方随时提问哦 😊`,
      timestamp: Date.now(),
    };
    setMessages([welcomeMsg]);
  };

  // 发送消息
  const sendMessage = useCallback(async () => {
    const text = inputText.trim();
    if (!text || isThinking) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsThinking(true);

    try {
      const aiResponse = await simulateAIResponse(text, topic, messages);
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: aiResponse,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      const errMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: '抱歉，我好像走神了……老师能再说一遍吗？🙏',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsThinking(false);
    }
  }, [inputText, isThinking, topic, messages]);

  // 自动滚动到底部
  useEffect(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.title}>费曼学习法</ThemedText>
            <ThemedText style={styles.subtitle}>以教代学 · AI 互动对话</ThemedText>
          </View>
          {isSessionStarted && (
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => {
                Alert.alert('重新开始', '确定要开始新的教学吗？', [
                  { text: '取消', style: 'cancel' },
                  {
                    text: '确定',
                    onPress: () => {
                      setIsSessionStarted(false);
                      setTopic('');
                      setMessages([]);
                      setInputText('');
                    },
                  },
                ]);
              }}
            >
              <FontAwesome6 name="arrows-rotate" size={16} color="#4A90D9" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {!isSessionStarted ? (
          /* 开始前：输入知识点 */
          <ScrollView
            contentContainerStyle={styles.setupContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.introCard, { backgroundColor: '#F0F6FF' }]}>
              <View style={styles.introIconWrap}>
                <FontAwesome6 name="chalkboard-user" size={48} color="#4A90D9" solid />
              </View>
              <ThemedText style={[styles.introTitle, { color: '#4A90D9' }]}>
                费曼学习法
              </ThemedText>
              <ThemedText style={[styles.introDesc, { color: '#4A90D9' }]}>
                选一个知识点，扮演"老师"向 AI 学生讲解。{'\n'}
                AI 会像真实学生一样提问、反馈，{'\n'}
                帮你发现自己理解中的盲点。
              </ThemedText>
            </View>

            <View style={styles.tipsCard}>
              <ThemedText style={styles.tipsTitle}>💡 使用技巧</ThemedText>
              <View style={styles.tipItem}>
                <FontAwesome6 name="circle-check" size={14} color="#27AE60" solid />
                <ThemedText style={styles.tipText}>
                  用最简单的话解释，避免专业术语
                </ThemedText>
              </View>
              <View style={styles.tipItem}>
                <FontAwesome6 name="circle-check" size={14} color="#27AE60" solid />
                <ThemedText style={styles.tipText}>
                  多举生活中的例子，帮助 AI 学生理解
                </ThemedText>
              </View>
              <View style={styles.tipItem}>
                <FontAwesome6 name="circle-check" size={14} color="#27AE60" solid />
                <ThemedText style={styles.tipText}>
                  AI 提问时认真回答，这是检验理解的关键
                </ThemedText>
              </View>
            </View>

            <View style={[styles.topicInputCard, { backgroundColor: theme.cardBackground }]}>
              <ThemedText style={styles.topicLabel}>你要讲解的知识点</ThemedText>
              <TextInput
                style={[styles.topicInput, { color: theme.text }]}
                placeholder="例如：牛顿第二定律、光合作用、快速排序..."
                placeholderTextColor={theme.text + '40'}
                value={topic}
                onChangeText={setTopic}
                onSubmitEditing={startSession}
              />
            </View>

            <TouchableOpacity
              style={[styles.startBtn, { backgroundColor: '#4A90D9' }]}
              onPress={startSession}
              activeOpacity={0.85}
            >
              <FontAwesome6 name="play" size={16} color="#fff" solid />
              <ThemedText style={styles.startBtnText}>开始教学</ThemedText>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          /* 对话中 */
          <>
            <ScrollView
              ref={scrollRef}
              style={styles.chatArea}
              contentContainerStyle={styles.chatContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* 知识点标签 */}
              <View style={styles.topicTagWrap}>
                <View style={styles.topicTag}>
                  <FontAwesome6 name="book-open" size={12} color="#4A90D9" solid />
                  <ThemedText style={styles.topicTagText}>教学主题: {topic}</ThemedText>
                </View>
              </View>

              {messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.msgBubbleRow,
                    msg.role === 'user' ? styles.msgRowRight : styles.msgRowLeft,
                  ]}
                >
                  {/* 头像 */}
                  <View
                    style={[
                      styles.msgAvatar,
                      {
                        backgroundColor: msg.role === 'user' ? '#4A90D9' : '#F0F6FF',
                      },
                    ]}
                  >
                    <FontAwesome6
                      name={msg.role === 'user' ? 'user-graduate' : 'user'}
                      size={14}
                      color={msg.role === 'user' ? '#fff' : '#4A90D9'}
                      solid
                    />
                  </View>

                  {/* 气泡 */}
                  <View style={{ maxWidth: '75%' }}>
                    <View
                      style={[
                        styles.msgBubble,
                        {
                          backgroundColor: msg.role === 'user' ? '#4A90D9' : theme.cardBackground,
                          borderBottomLeftRadius: msg.role === 'ai' ? 4 : 18,
                          borderBottomRightRadius: msg.role === 'user' ? 4 : 18,
                        },
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.msgText,
                          { color: msg.role === 'user' ? '#fff' : theme.text },
                        ]}
                      >
                        {msg.content}
                      </ThemedText>
                    </View>
                    <ThemedText
                      style={[
                        styles.msgTime,
                        { textAlign: msg.role === 'user' ? 'right' : 'left' },
                      ]}
                    >
                      {msg.role === 'user' ? '老师 · ' : 'AI学生 · '}
                      {formatTime(msg.timestamp)}
                    </ThemedText>
                  </View>
                </View>
              ))}

              {/* 思考中指示器 */}
              {isThinking && (
                <View style={styles.msgRowLeft}>
                  <View style={[styles.msgAvatar, { backgroundColor: '#F0F6FF' }]}>
                    <FontAwesome6 name="user" size={14} color="#4A90D9" solid />
                  </View>
                  <View style={[styles.thinkingBubble, { backgroundColor: theme.cardBackground }]}>
                    <ActivityIndicator size="small" color="#4A90D9" />
                    <ThemedText style={styles.thinkingText}>AI学生正在思考...</ThemedText>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* 输入栏 */}
            <View style={[styles.inputBar, { backgroundColor: theme.cardBackground }]}>
              <TextInput
                style={[styles.chatInput, { color: theme.text }]}
                placeholder="以老师的身份讲解知识点..."
                placeholderTextColor={theme.text + '40'}
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={500}
                onSubmitEditing={sendMessage}
              />
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  { backgroundColor: inputText.trim() ? '#4A90D9' : '#ccc' },
                ]}
                onPress={sendMessage}
                disabled={!inputText.trim() || isThinking}
              >
                <FontAwesome6
                  name="paper-plane"
                  size={16}
                  color="#fff"
                  solid
                />
              </TouchableOpacity>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 13, opacity: 0.45, marginTop: 2 },
  resetBtn: { padding: 8 },

  // 设置页
  setupContent: { paddingHorizontal: 16, paddingBottom: 40, flexGrow: 1 },
  introCard: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 24,
    marginTop: 8,
    marginBottom: 16,
  },
  introIconWrap: { marginBottom: 12 },
  introTitle: { fontSize: 22, fontWeight: '800', marginBottom: 10 },
  introDesc: { fontSize: 14, lineHeight: 24, textAlign: 'center' },

  tipsCard: {
    padding: 18,
    borderRadius: 16,
    backgroundColor: '#FAFAFA',
    marginBottom: 16,
  },
  tipsTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  tipText: { fontSize: 13, opacity: 0.65, flex: 1, lineHeight: 20 },

  topicInputCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  topicLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  topicInput: {
    fontSize: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.04)',
    minHeight: 50,
  },

  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 18,
  },
  startBtnText: { fontSize: 17, fontWeight: '700', color: '#fff' },

  // 聊天区
  chatArea: { flex: 1 },
  chatContent: { paddingHorizontal: 12, paddingBottom: 16 },
  topicTagWrap: { alignItems: 'center', marginVertical: 10 },
  topicTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F0F6FF',
  },
  topicTagText: { fontSize: 13, fontWeight: '600', color: '#4A90D9' },

  // 消息行
  msgBubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    gap: 8,
  },
  msgRowRight: {
    justifyContent: 'flex-end',
  },
  msgRowLeft: {
    justifyContent: 'flex-start',
  },
  msgAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  msgBubble: {
    padding: 12,
    borderRadius: 18,
  },
  msgText: { fontSize: 15, lineHeight: 22 },
  msgTime: {
    fontSize: 10,
    opacity: 0.35,
    marginTop: 4,
    paddingHorizontal: 4,
  },

  // 思考中
  thinkingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
  },
  thinkingText: { fontSize: 13, opacity: 0.5 },

  // 输入栏
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 10,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  chatInput: {
    flex: 1,
    fontSize: 15,
    padding: 10,
    paddingTop: 10,
    maxHeight: 100,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
