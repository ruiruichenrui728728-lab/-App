/**
 * 番茄钟结束后的 AI 学习记录弹窗
 * - 用户自由输入知识点
 * - 开头提示用户可发送"总结为复习计划"快速结束对话
 * - AI 辅助聊天总结知识点
 * - 支持分开导入 / 合并导入两种方式
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { ReviewReminderStorage } from '@/utils/reviewReminderStorage';

// ==================== 类型 ====================

interface ChatMessage {
  id: string;
  role: 'ai' | 'user';
  content: string;
}

interface AIReviewSummary {
  title: string;
  subject: string;
  keyPoints: string[];
  reviewPriority: 'high' | 'medium' | 'low';
  estimatedReviewMinutes: number;
}

/** 导入方式 */
type ImportMode = 'separate' | 'merged';

interface Props {
  visible: boolean;
  sessionMinutes: number;
  onClose: () => void;
  onImported?: () => void;
}

// ==================== AI 引导消息 ====================

const AI_GUIDE_MESSAGES: Record<string, string> = {
  greeting: `👋 恭喜完成一个番茄钟！让我帮你把这段时间的学习记录下来吧～

💡 **小提示**：你可以自由输入任何你想记录的知识点。如果不需要和AI继续对话，随时发送「总结为复习计划」，我会立刻为你生成复习计划。`,
  askContent: '请描述一下刚才你具体学了什么？（比如：复习了高数第三章的导数部分、背了50个英语单词、做了线性代数习题等）',
  askDeep: '学得怎么样？有没有遇到什么难点或者特别有收获的地方？（可选，直接发送"总结为复习计划"跳过）',
  askKeyPoints: '能不能再具体说说，你认为最重要的几个知识点是什么？用逗号或换行分隔～（可选，发送"总结为复习计划"即可结束对话）',
  summarizing: '好的，我正在帮你总结知识点，稍等片刻...',
};

// ==================== 本地 AI 分析函数 ====================

function localAnalyze(userContent: string): AIReviewSummary {
  // 提取学科
  const subjects: Record<string, string[]> = {
    '数学': ['数学', '高数', '微积分', '线性代数', '概率论', '导数', '积分', '极限', '函数', '矩阵', '向量'],
    '英语': ['英语', '单词', '语法', '阅读', '听力', '写作', '翻译', '口语', '雅思', '托福', '四级', '六级'],
    '编程': ['编程', '代码', 'Python', 'Java', 'C++', 'JS', '前端', '后端', '算法', '数据结构', 'React', 'Vue', 'Node'],
    '物理': ['物理', '力学', '电磁', '光学', '热学', '量子'],
    '化学': ['化学', '有机', '无机', '反应', '分子'],
    '政治': ['政治', '马原', '毛概', '思修', '史纲'],
    '专业课': ['专业', '复习', '考试', '考研', '期末', 'CPA', '审计'],
  };

  let subject = '综合';
  for (const [subj, keywords] of Object.entries(subjects)) {
    if (keywords.some((kw) => userContent.includes(kw))) {
      subject = subj;
      break;
    }
  }

  // 提取关键知识点
  const lines = userContent
    .split(/[，,。\n、；;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2 && s.length < 50);

  // 去除通用词
  const stopWords = ['的', '了', '我', '你', '是', '在', '和', '有', '一个', '刚才', '然后', '之后', '还有', '以及', '比如', '大概'];
  const keyPoints = lines
    .filter((s) => !stopWords.some((w) => s === w))
    .slice(0, 6)
    .map((s) => s.replace(/^[•·\-—\s]+/, '').trim())
    .filter(Boolean);

  if (keyPoints.length === 0) {
    keyPoints.push(userContent.slice(0, 30) + (userContent.length > 30 ? '...' : ''));
  }

  // 判断优先级
  const highPriorityWords = ['难点', '不懂', '不会', '重要', '重点', '核心', '必考', '常考', '薄弱', '困难', '复杂'];
  const isHighPriority = highPriorityWords.some((w) => userContent.includes(w));

  // 估算复习时长
  const estimatedMinutes = Math.max(5, Math.min(30, Math.round(keyPoints.length * 3)));

  return {
    title: subject === '综合' ? userContent.slice(0, 20) : `[${subject}] ${keyPoints[0] || '学习记录'}`,
    subject,
    keyPoints: keyPoints.length > 0 ? keyPoints : [userContent.slice(0, 20)],
    reviewPriority: isHighPriority ? 'high' : 'medium',
    estimatedReviewMinutes: estimatedMinutes,
  };
}

// ==================== 组件 ====================

export function SessionReviewModal({ visible, sessionMinutes, onClose, onImported }: Props) {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const scrollRef = useRef<ScrollView>(null);

  // 对话阶段
  const [stage, setStage] = useState<'greeting' | 'askContent' | 'askDeep' | 'askKeyPoints' | 'summarizing' | 'summary' | 'importChoose'>('greeting');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<AIReviewSummary | null>(null);
  const [collectedAnswers, setCollectedAnswers] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);

  // 导入方式
  const [importMode, setImportMode] = useState<ImportMode>('separate');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  // 重置
  const reset = () => {
    setStage('greeting');
    setMessages([]);
    setUserInput('');
    setLoading(false);
    setSummary(null);
    setCollectedAnswers([]);
    setImporting(false);
    setImported(false);
    setImportMode('separate');
  };

  useEffect(() => {
    if (visible) {
      reset();
      // 延迟开始对话
      setTimeout(() => {
        const greetingMsg: ChatMessage = {
          id: 'ai_0',
          role: 'ai',
          content: AI_GUIDE_MESSAGES.greeting,
        };
        setMessages([greetingMsg]);
        setStage('askContent');
      }, 500);
    }
  }, [visible]);

  useEffect(() => {
    // 滚动到底部
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 200);
  }, [messages, loading, stage]);

  // AI 发送消息
  const sendAIMessage = (content: string, nextStage?: typeof stage, delay: number = 600) => {
    setLoading(true);
    setTimeout(() => {
      const msg: ChatMessage = {
        id: 'ai_' + Date.now(),
        role: 'ai',
        content,
      };
      setMessages((prev) => [...prev, msg]);
      setLoading(false);
      if (nextStage) setStage(nextStage);
    }, delay);
  };

  // 检测用户是否发送了"总结为复习计划"
  const isSummaryCommand = (text: string): boolean => {
    const normalized = text.trim();
    return (
      normalized === '总结为复习计划' ||
      normalized === '总结复习计划' ||
      normalized === '总结' ||
      normalized === '生成复习计划' ||
      normalized === '结束对话' ||
      normalized === '直接总结'
    );
  };

  // 直接跳转到总结
  const jumpToSummary = (userText: string) => {
    // 添加用户消息
    const userMsg: ChatMessage = {
      id: 'user_' + Date.now(),
      role: 'user',
      content: userText,
    };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setUserInput('');

    // 收集回答（如果有输入的知识点内容）
    const newAnswers = [...collectedAnswers, userText];
    setCollectedAnswers(newAnswers);

    // 发送总结中消息
    sendAIMessage(AI_GUIDE_MESSAGES.summarizing, 'summarizing', 500);

    // 收集所有回答进行 AI 分析
    setTimeout(() => {
      const allContent = newAnswers.join(' ');
      const result = localAnalyze(allContent);
      setSummary(result);

      // 发送总结消息
      const summaryMsg: ChatMessage = {
        id: 'ai_' + Date.now(),
        role: 'ai',
        content: generateSummaryText(result),
      };
      setMessages((prev) => [...prev, summaryMsg]);
      setLoading(false);
      setStage('importChoose');
    }, 1500);
  };

  // 用户发送消息
  const handleSend = () => {
    if (!userInput.trim()) return;

    // 检测是否为"总结为复习计划"指令
    if (isSummaryCommand(userInput.trim())) {
      jumpToSummary(userInput.trim());
      return;
    }

    const userMsg: ChatMessage = {
      id: 'user_' + Date.now(),
      role: 'user',
      content: userInput.trim(),
    };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setUserInput('');

    // 收集用户回答
    const newAnswers = [...collectedAnswers, userInput.trim()];
    setCollectedAnswers(newAnswers);

    // 根据阶段推进对话
    if (stage === 'askContent') {
      sendAIMessage(AI_GUIDE_MESSAGES.askDeep, 'askDeep', 800);
    } else if (stage === 'askDeep') {
      sendAIMessage(AI_GUIDE_MESSAGES.askKeyPoints, 'askKeyPoints', 800);
    } else if (stage === 'askKeyPoints') {
      // 开始总结
      sendAIMessage(AI_GUIDE_MESSAGES.summarizing, 'summarizing', 500);

      // 收集所有回答进行 AI 分析
      setTimeout(() => {
        const allContent = newAnswers.join(' ');
        const result = localAnalyze(allContent);
        setSummary(result);

        // 发送总结消息
        const summaryMsg: ChatMessage = {
          id: 'ai_' + Date.now(),
          role: 'ai',
          content: generateSummaryText(result),
        };
        setMessages((prev) => [...prev, summaryMsg]);
        setLoading(false);
        setStage('importChoose');
      }, 1500);
    }
  };

  // 生成总结文本
  const generateSummaryText = (s: AIReviewSummary): string => {
    const priorityLabel = s.reviewPriority === 'high' ? '🔴 高优先级' : s.reviewPriority === 'medium' ? '🟡 中等优先级' : '🟢 低优先级';
    const priorityEmoji = s.reviewPriority === 'high' ? '🔥' : '📖';

    return [
      `📋 **学习总结**`,
      ``,
      `📚 **学科**：${s.subject}`,
      `🎯 **标题**：${s.title}`,
      `⏱ **建议复习时长**：约 ${s.estimatedReviewMinutes} 分钟`,
      `🏷 **优先级**：${priorityLabel}`,
      ``,
      `📌 **关键知识点**：`,
      ...s.keyPoints.map((p, i) => `   ${i + 1}. ${p}`),
      ``,
      `请选择下方导入方式，将这些知识点加入复习系统：`,
    ].join('\n');
  };

  // 导入复习系统 - 分开导入
  const handleImportSeparate = async () => {
    if (!summary) return;
    setImporting(true);

    try {
      // 为每个知识点创建独立的复习提醒
      for (const point of summary.keyPoints) {
        await ReviewReminderStorage.createReminder(
          `pomo_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          `${summary.subject} - ${point}`,
          summary.subject,
          new Date(),
          'ebbinghaus',
        );
      }

      setImported(true);
      onImported?.();

      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (e) {
      console.error('导入复习失败:', e);
      setImporting(false);
    }
  };

  // 导入复习系统 - 合并导入
  const handleImportMerged = async () => {
    if (!summary) return;
    setImporting(true);

    try {
      // 将所有知识点合并为一个复习提醒
      const mergedTitle = `${summary.subject} - ${summary.title}\n` +
        summary.keyPoints.map((p, i) => `  ${i + 1}. ${p}`).join('\n');

      await ReviewReminderStorage.createReminder(
        `pomo_merged_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        mergedTitle,
        summary.subject,
        new Date(),
        'ebbinghaus',
      );

      setImported(true);
      onImported?.();

      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (e) {
      console.error('合并导入复习失败:', e);
      setImporting(false);
    }
  };

  // 跳过
  const handleSkip = () => {
    onClose();
  };

  // 重试
  const handleRetry = () => {
    setStage('askContent');
    setSummary(null);
    setCollectedAnswers([]);
    setImported(false);
    setImportMode('separate');
    const retryMsg: ChatMessage = {
      id: 'ai_retry',
      role: 'ai',
      content: '好的，让我们重新来过！' + AI_GUIDE_MESSAGES.askContent,
    };
    setMessages((prev) => [...prev, retryMsg]);
  };

  const canSend = userInput.trim().length > 0 && !loading && stage !== 'summarizing' && stage !== 'summary' && stage !== 'importChoose';
  const isChatStage = stage === 'askContent' || stage === 'askDeep' || stage === 'askKeyPoints';

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={[styles.container, { backgroundColor: palette.background }]}>
          {/* 顶部栏 */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={handleSkip} style={styles.headerBtn}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              🍅 学习记录
            </Text>
            <Text style={[styles.headerDuration, { color: palette.primary }]}>
              {sessionMinutes} 分钟
            </Text>
          </View>

          {/* 聊天区 */}
          <ScrollView
            ref={scrollRef}
            style={styles.chatArea}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.bubbleRow,
                  msg.role === 'user' ? styles.bubbleRowUser : styles.bubbleRowAI,
                ]}
              >
                {msg.role === 'ai' && (
                  <View style={[styles.avatarAI, { backgroundColor: palette.primary + '20' }]}>
                    <Ionicons name="bulb" size={16} color={palette.primary} />
                  </View>
                )}
                <View
                  style={[
                    styles.bubble,
                    msg.role === 'user'
                      ? [styles.bubbleUser, { backgroundColor: palette.primary }]
                      : [styles.bubbleAI, { backgroundColor: palette.backgroundLight }],
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      { color: msg.role === 'user' ? '#FFFFFF' : theme.text },
                    ]}
                  >
                    {msg.content}
                  </Text>
                </View>
                {msg.role === 'user' && (
                  <View style={[styles.avatarUser, { backgroundColor: palette.primary + '30' }]}>
                    <Ionicons name="person" size={14} color={palette.primary} />
                  </View>
                )}
              </View>
            ))}

            {/* 加载指示器 */}
            {loading && (
              <View style={styles.loadingRow}>
                <View style={[styles.avatarAI, { backgroundColor: palette.primary + '20' }]}>
                  <Ionicons name="bulb" size={16} color={palette.primary} />
                </View>
                <View style={[styles.loadingBubble, { backgroundColor: palette.backgroundLight }]}>
                  <ActivityIndicator size="small" color={palette.primary} />
                  <Text style={[styles.loadingText, { color: theme.textMuted }]}>AI 思考中...</Text>
                </View>
              </View>
            )}

            {/* 导入成功提示 */}
            {imported && (
              <View style={[styles.successBanner, { backgroundColor: '#27AE60' + '15' }]}>
                <Ionicons name="checkmark-circle" size={20} color="#27AE60" />
                <Text style={{ color: '#27AE60', fontWeight: '600', marginLeft: 8 }}>
                  ✅ 已导入复习系统！系统将按遗忘曲线提醒你复习
                </Text>
              </View>
            )}
          </ScrollView>

          {/* 底部操作区 */}
          {isChatStage && (
            <View style={[styles.inputBar, { borderTopColor: theme.border }]}>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.cardBackground,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                placeholder={
                  stage === 'askContent'
                    ? '描述你刚才学了什么...'
                    : stage === 'askDeep'
                    ? '说说难点和收获...'
                    : '列出关键知识点...'
                }
                placeholderTextColor={theme.textMuted}
                value={userInput}
                onChangeText={setUserInput}
                multiline
                maxLength={500}
                onSubmitEditing={handleSend}
                returnKeyType="send"
              />
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: canSend ? palette.primary : theme.border,
                  },
                ]}
                onPress={handleSend}
                disabled={!canSend}
              >
                <Ionicons name="send" size={18} color={canSend ? '#FFF' : theme.textMuted} />
              </TouchableOpacity>
            </View>
          )}

          {/* 导入方式选择阶段 */}
          {stage === 'importChoose' && summary && (
            <View style={[styles.importActions, { borderTopColor: theme.border }]}>
              <View style={styles.summaryTagRow}>
                <View style={[styles.summaryTag, { backgroundColor: palette.primary + '15' }]}>
                  <Text style={[styles.summaryTagText, { color: palette.primary }]}>
                    📚 {summary.subject}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryTag,
                    {
                      backgroundColor:
                        summary.reviewPriority === 'high'
                          ? '#E74C3C15'
                          : summary.reviewPriority === 'medium'
                          ? '#F39C1215'
                          : '#27AE6015',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.summaryTagText,
                      {
                        color:
                          summary.reviewPriority === 'high'
                            ? '#E74C3C'
                            : summary.reviewPriority === 'medium'
                            ? '#F39C12'
                            : '#27AE60',
                      },
                    ]}
                  >
                    {summary.reviewPriority === 'high' ? '🔴 重点' : summary.reviewPriority === 'medium' ? '🟡 一般' : '🟢 已掌握'}
                  </Text>
                </View>
                <View style={[styles.summaryTag, { backgroundColor: '#3498DB15' }]}>
                  <Text style={[styles.summaryTagText, { color: '#3498DB' }]}>
                    ⏱ {summary.estimatedReviewMinutes}min
                  </Text>
                </View>
              </View>

              {/* 导入方式说明 */}
              <Text style={[styles.importTitle, { color: theme.text }]}>
                📥 选择导入方式
              </Text>

              {/* 分开导入选项 */}
              <TouchableOpacity
                style={[
                  styles.importOption,
                  {
                    backgroundColor: palette.backgroundDefault || '#FFF',
                    borderColor: importMode === 'separate' ? palette.primary : theme.border,
                  },
                ]}
                onPress={() => setImportMode('separate')}
                activeOpacity={0.7}
              >
                <View style={styles.importOptionLeft}>
                  <View style={[styles.importRadio, {
                    borderColor: importMode === 'separate' ? palette.primary : theme.border,
                  }]}>
                    {importMode === 'separate' && (
                      <View style={[styles.importRadioFill, { backgroundColor: palette.primary }]} />
                    )}
                  </View>
                  <View style={styles.importOptionContent}>
                    <Text style={[styles.importOptionTitle, { color: theme.text }]}>
                      📋 分开导入
                    </Text>
                    <Text style={[styles.importOptionDesc, { color: theme.textMuted }]}>
                      每个知识点单独作为一个复习提醒，系统为每个知识点独立安排遗忘曲线复习时间
                    </Text>
                    <View style={styles.importOptionPreview}>
                      {summary.keyPoints.map((point, i) => (
                        <View key={i} style={[styles.previewTag, { backgroundColor: palette.primary + '15' }]}>
                          <Text style={[styles.previewTagText, { color: palette.primary }]}>
                            {i + 1}. {point.length > 15 ? point.slice(0, 15) + '...' : point}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              </TouchableOpacity>

              {/* 合并导入选项 */}
              <TouchableOpacity
                style={[
                  styles.importOption,
                  {
                    backgroundColor: palette.backgroundDefault || '#FFF',
                    borderColor: importMode === 'merged' ? palette.primary : theme.border,
                  },
                ]}
                onPress={() => setImportMode('merged')}
                activeOpacity={0.7}
              >
                <View style={styles.importOptionLeft}>
                  <View style={[styles.importRadio, {
                    borderColor: importMode === 'merged' ? palette.primary : theme.border,
                  }]}>
                    {importMode === 'merged' && (
                      <View style={[styles.importRadioFill, { backgroundColor: palette.primary }]} />
                    )}
                  </View>
                  <View style={styles.importOptionContent}>
                    <Text style={[styles.importOptionTitle, { color: theme.text }]}>
                      📦 合并导入
                    </Text>
                    <Text style={[styles.importOptionDesc, { color: theme.textMuted }]}>
                      将所有知识点合并为一个复习提醒，复习时统一回顾，适合关联性强的知识点
                    </Text>
                    <View style={[styles.previewMergedTag, { backgroundColor: '#F39C12' + '15' }]}>
                      <Text style={[styles.previewMergedText, { color: '#F39C12' }]}>
                        📦 {summary.subject} · {summary.keyPoints.length} 个知识点合并
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>

              {/* 操作按钮 */}
              <View style={styles.importBtnRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.secondaryBtn, { borderColor: theme.border }]}
                  onPress={handleRetry}
                >
                  <Ionicons name="refresh" size={16} color={theme.textMuted} />
                  <Text style={[styles.actionBtnText, { color: theme.textMuted }]}>重新描述</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.skipBtn, { borderColor: theme.border }]}
                  onPress={handleSkip}
                >
                  <Text style={[styles.actionBtnText, { color: theme.textMuted }]}>跳过</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    styles.primaryBtn,
                    { backgroundColor: palette.primary },
                    importing && { opacity: 0.6 },
                  ]}
                  onPress={importMode === 'separate' ? handleImportSeparate : handleImportMerged}
                  disabled={importing}
                >
                  {importing ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="download" size={16} color="#FFF" />
                      <Text style={[styles.actionBtnText, { color: '#FFF' }]}>
                        {importMode === 'separate' ? '分开导入' : '合并导入'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* 总结阶段的操作按钮（兼容旧版 - 当 stage 为 summary 时直接导入） */}
          {stage === 'summary' && summary && (
            <View style={[styles.summaryActions, { borderTopColor: theme.border }]}>
              <View style={styles.summaryTagRow}>
                <View style={[styles.summaryTag, { backgroundColor: palette.primary + '15' }]}>
                  <Text style={[styles.summaryTagText, { color: palette.primary }]}>
                    📚 {summary.subject}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryTag,
                    {
                      backgroundColor:
                        summary.reviewPriority === 'high'
                          ? '#E74C3C15'
                          : summary.reviewPriority === 'medium'
                          ? '#F39C1215'
                          : '#27AE6015',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.summaryTagText,
                      {
                        color:
                          summary.reviewPriority === 'high'
                            ? '#E74C3C'
                            : summary.reviewPriority === 'medium'
                            ? '#F39C12'
                            : '#27AE60',
                      },
                    ]}
                  >
                    {summary.reviewPriority === 'high' ? '🔴 重点' : summary.reviewPriority === 'medium' ? '🟡 一般' : '🟢 已掌握'}
                  </Text>
                </View>
                <View style={[styles.summaryTag, { backgroundColor: '#3498DB15' }]}>
                  <Text style={[styles.summaryTagText, { color: '#3498DB' }]}>
                    ⏱ {summary.estimatedReviewMinutes}min
                  </Text>
                </View>
              </View>

              <View style={styles.summaryBtnRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.secondaryBtn, { borderColor: theme.border }]}
                  onPress={handleRetry}
                >
                  <Ionicons name="refresh" size={16} color={theme.textMuted} />
                  <Text style={[styles.actionBtnText, { color: theme.textMuted }]}>重新描述</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.skipBtn, { borderColor: theme.border }]}
                  onPress={handleSkip}
                >
                  <Text style={[styles.actionBtnText, { color: theme.textMuted }]}>跳过</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    styles.primaryBtn,
                    { backgroundColor: palette.primary },
                    importing && { opacity: 0.6 },
                  ]}
                  onPress={handleImportSeparate}
                  disabled={importing}
                >
                  {importing ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="download" size={16} color="#FFF" />
                      <Text style={[styles.actionBtnText, { color: '#FFF' }]}>导入复习</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    height: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerDuration: {
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.8,
  },
  chatArea: {
    flex: 1,
  },
  chatContent: {
    padding: 16,
    paddingBottom: 20,
  },
  bubbleRow: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  bubbleRowUser: {
    justifyContent: 'flex-end',
  },
  bubbleRowAI: {
    justifyContent: 'flex-start',
  },
  avatarAI: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  avatarUser: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  bubble: {
    maxWidth: '75%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleAI: {
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    borderBottomRightRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 100,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryActions: {
    padding: 16,
    borderTopWidth: 1,
  },
  summaryTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  summaryTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  summaryTagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
  },
  skipBtn: {
    borderWidth: 1,
    paddingHorizontal: 20,
  },
  primaryBtn: {
    flex: 2,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginTop: 8,
  },

  // 导入方式选择
  importActions: {
    padding: 16,
    borderTopWidth: 1,
  },
  importTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    marginTop: 4,
  },
  importOption: {
    borderRadius: 14,
    borderWidth: 2,
    padding: 14,
    marginBottom: 10,
  },
  importOptionLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  importRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  importRadioFill: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  importOptionContent: {
    flex: 1,
  },
  importOptionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  importOptionDesc: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  importOptionPreview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  previewTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  previewTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  previewMergedTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  previewMergedText: {
    fontSize: 12,
    fontWeight: '600',
  },
  importBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
