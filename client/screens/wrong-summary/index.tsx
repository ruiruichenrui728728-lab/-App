import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useSkin } from '@/contexts/SkinContext';
import { WrongBookStorage } from '@/utils/wrongBookStorage';

// ==================== 类型 ====================

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  data?: AISummaryData | null;
}

interface AISummaryData {
  subject: string;
  knowledgePoints: string[];
  commonMistakes: string[];
  suggestions: string;
  parsedQuestions: ParsedQuestion[];
}

interface ParsedQuestion {
  question: string;
  myAnswer: string;
  correctAnswer: string;
}

// ==================== 模拟 AI 分析 ====================

function analyzeQuestions(input: string): AISummaryData {
  // 解析题目
  const blocks = input.split(/---+/).filter(b => b.trim());
  const parsedQuestions: ParsedQuestion[] = [];
  const allText = input.toLowerCase();

  blocks.forEach(block => {
    const lines = block.trim().split('\n').filter(l => l.trim());
    let question = '';
    let myAnswer = '';
    let correctAnswer = '';

    lines.forEach(line => {
      const trimmed = line.trim();
      if (trimmed.startsWith('题目：') || trimmed.startsWith('题目:')) {
        question = trimmed.replace(/^题目[：:]\s*/, '');
      } else if (trimmed.startsWith('我的答案：') || trimmed.startsWith('我的答案:')) {
        myAnswer = trimmed.replace(/^我的答案[：:]\s*/, '');
      } else if (trimmed.startsWith('正确答案：') || trimmed.startsWith('正确答案:')) {
        correctAnswer = trimmed.replace(/^正确答案[：:]\s*/, '');
      } else if (!question && !trimmed.startsWith('正确') && !trimmed.startsWith('我的')) {
        question = trimmed;
      }
    });

    if (question) {
      parsedQuestions.push({ question, myAnswer, correctAnswer });
    }
  });

  // 推断学科
  let subject = '其他';
  const subjectKeywords: Record<string, string[]> = {
    '数学': ['函数', '方程', '几何', '概率', '导数', '积分', '数列', '三角', '向量', '矩阵', '不等式', 'log', 'sin', 'cos', 'tan', 'π'],
    '英语': ['english', 'grammar', 'vocabulary', 'tense', 'passage', 'reading', 'translation', 'the', 'is', 'are', 'was', 'were', 'have', 'has', '从句', '时态', '单词', '阅读'],
    '物理': ['力', '速度', '加速度', '电场', '磁场', '电路', '牛顿', '能量', '动量', '电阻', '电压', '电流', '光学', '热力学', '波长'],
    '化学': ['反应', '元素', '化学式', 'mol', '氧化', '还原', '酸碱', 'ph', '沉淀', '溶液', '电解', '有机', '无机', '催化剂'],
    '编程': ['function', 'class', 'array', 'string', 'loop', '递归', '算法', '数据结构', 'python', 'javascript', 'java', 'c++', '代码'],
    '语文': ['古诗', '文言文', '阅读理解', '作文', '修辞', '作者', '主旨', '意境', '描写', '论证'],
    '历史': ['朝代', '战争', '革命', '条约', '皇帝', '制度', '改革', '古代', '近代', '工业革命'],
  };

  let maxScore = 0;
  for (const [subj, keywords] of Object.entries(subjectKeywords)) {
    let score = 0;
    keywords.forEach(kw => {
      if (allText.includes(kw.toLowerCase())) score++;
    });
    if (score > maxScore) {
      maxScore = score;
      subject = subj;
    }
  }

  // 提取知识点
  const knowledgePoints: string[] = [];
  const kpPatterns: Record<string, string[]> = {
    '数学': ['函数与方程', '几何与图形', '概率统计', '数列与极限', '导数与微积分', '三角函数', '向量与矩阵', '不等式'],
    '英语': ['时态语态', '从句结构', '词汇搭配', '阅读理解', '写作表达', '听力辨音', '语法规则'],
    '物理': ['力学基础', '电磁学', '热学', '光学', '原子物理', '运动学', '能量守恒'],
    '化学': ['化学反应', '物质结构', '有机化学', '电化学', '化学平衡', '氧化还原'],
    '编程': ['基础语法', '数据结构', '算法设计', '面向对象', '函数式编程', '调试技巧'],
    '语文': ['文言文阅读', '现代文阅读', '写作技巧', '诗词鉴赏', '语言运用'],
    '历史': ['中国古代史', '中国近现代史', '世界历史', '历史事件分析', '历史人物'],
  };

  const subjKps = kpPatterns[subject] || ['基础知识', '综合应用'];
  const kpCount = Math.min(subjKps.length, Math.max(2, Math.ceil(parsedQuestions.length / 2)));
  const shuffled = [...subjKps].sort(() => Math.random() - 0.5);
  knowledgePoints.push(...shuffled.slice(0, kpCount));

  // 提取易错点
  const commonMistakes: string[] = [];
  const mistakePatterns = [
    '概念理解混淆',
    '计算粗心大意',
    '公式记忆错误',
    '审题不仔细',
    '步骤遗漏',
    '单位换算错误',
    '逻辑推理偏差',
    '知识点遗忘',
  ];

  const mistakeCount = Math.min(mistakePatterns.length, Math.max(1, Math.ceil(parsedQuestions.length / 3)));
  commonMistakes.push(...mistakePatterns.sort(() => Math.random() - 0.5).slice(0, mistakeCount));

  // 建议
  const suggestionTemplates: Record<string, string> = {
    '数学': '建议每天练习3-5道同类题型，重点关注解题步骤的完整性。对于公式类题目，建议制作公式卡片定期复习。',
    '英语': '建议每天阅读一篇英语短文，积累词汇和句型。对于语法类错误，建议系统梳理相关语法点。',
    '物理': '建议从基础概念入手，理解物理过程而非死记公式。画图辅助理解题目情景会很有帮助。',
    '化学': '建议通过实验思维理解化学反应，制作元素周期表记忆卡。多做方程式配平练习。',
    '编程': '建议多写代码多调试，理解算法原理而非死记代码。从简单问题开始逐步提升难度。',
    '语文': '建议多读多写，积累好词好句。对于阅读理解，注意从文本中找依据。',
    '历史': '建议制作时间轴梳理历史脉络，理解事件之间的因果关系。',
  };

  const suggestions = suggestionTemplates[subject] || '建议定期回顾错题，针对薄弱知识点进行专项练习。每道错题至少复习3遍，直到完全掌握。';

  return {
    subject,
    knowledgePoints,
    commonMistakes,
    suggestions,
    parsedQuestions,
  };
}

// ==================== 组件 ====================

export default function WrongSummaryScreen() {
  const { palette } = useSkin();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [summaryData, setSummaryData] = useState<AISummaryData | null>(null);
  const [importing, setImporting] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed) return;

    const userMsg: AIMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setAnalyzing(true);
    setSummaryData(null);

    // 模拟 AI 分析延迟
    setTimeout(() => {
      const analysis = analyzeQuestions(trimmed);
      setSummaryData(analysis);

      const aiMsg: AIMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        data: analysis,
      };

      setMessages(prev => [...prev, aiMsg]);
      setAnalyzing(false);
    }, 1500);
  }, [input]);

  const handleImport = useCallback(async () => {
    if (!summaryData || summaryData.parsedQuestions.length === 0) {
      Alert.alert('提示', '没有可导入的题目');
      return;
    }

    setImporting(true);
    try {
      const batch = await WrongBookStorage.createBatch(
        `${summaryData.subject}错题 - ${new Date().toLocaleDateString('zh-CN')}`,
        {
          knowledgePoints: summaryData.knowledgePoints,
          commonMistakes: summaryData.commonMistakes,
          subject: summaryData.subject,
          suggestions: summaryData.suggestions,
        },
      );

      const questionsToAdd = summaryData.parsedQuestions.map(q => ({
        question: q.question,
        myAnswer: q.myAnswer,
        correctAnswer: q.correctAnswer,
        subject: summaryData.subject,
        knowledgePoints: summaryData.knowledgePoints,
        mistakeType: summaryData.commonMistakes[0] || '未分类',
        batchId: batch.id,
      }));

      await WrongBookStorage.addQuestions(questionsToAdd);

      Alert.alert('导入成功', `已将 ${questionsToAdd.length} 道错题导入错题本，知识点：${summaryData.knowledgePoints.join('、')}`);
    } catch (error) {
      Alert.alert('导入失败', '请稍后重试');
    } finally {
      setImporting(false);
    }
  }, [summaryData]);

  const renderMessage = (msg: AIMessage, index: number) => {
    if (msg.role === 'user') {
      return (
        <View key={msg.id} style={styles.userBubble}>
          <ThemedText style={styles.userBubbleText}>{msg.content}</ThemedText>
        </View>
      );
    }

    return (
      <View key={msg.id} style={styles.aiContainer}>
        <View style={styles.aiAvatar}>
          <FontAwesome6 name="robot" size={16} color="#fff" />
        </View>
        <View style={[styles.aiBubble, { backgroundColor: palette.surface || '#F8F9FA' }]}>
          {msg.data ? (
            <View style={styles.analysisContent}>
              {/* 学科 */}
              <View style={styles.sectionRow}>
                <FontAwesome6 name="book" size={14} color={palette.primary} />
                <ThemedText style={[styles.sectionLabel, { color: palette.textPrimary }]}>
                  学科：{msg.data.subject}
                </ThemedText>
              </View>

              {/* 知识点 */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionRow}>
                  <FontAwesome6 name="lightbulb" size={14} color="#F39C12" />
                  <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                    知识点梳理
                  </ThemedText>
                </View>
                <View style={styles.tagContainer}>
                  {msg.data.knowledgePoints.map((kp, i) => (
                    <View key={i} style={[styles.tag, { backgroundColor: palette.primary + '20' }]}>
                      <ThemedText style={[styles.tagText, { color: palette.primary }]}>{kp}</ThemedText>
                    </View>
                  ))}
                </View>
              </View>

              {/* 易错点 */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionRow}>
                  <FontAwesome6 name="triangle-exclamation" size={14} color="#E74C3C" />
                  <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                    常见易错点
                  </ThemedText>
                </View>
                <View style={styles.tagContainer}>
                  {msg.data.commonMistakes.map((mistake, i) => (
                    <View key={i} style={[styles.tag, styles.mistakeTag]}>
                      <ThemedText style={styles.mistakeTagText}>{mistake}</ThemedText>
                    </View>
                  ))}
                </View>
              </View>

              {/* 题目分析 */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionRow}>
                  <FontAwesome6 name="list-check" size={14} color="#27AE60" />
                  <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                    题目分析（{msg.data.parsedQuestions.length} 题）
                  </ThemedText>
                </View>
                {msg.data.parsedQuestions.map((q, i) => (
                  <View key={i} style={[styles.questionCard, { backgroundColor: palette.background }]}>
                    <ThemedText style={[styles.questionIndex, { color: palette.primary }]}>#{i + 1}</ThemedText>
                    <ThemedText style={[styles.questionText, { color: palette.textPrimary }]} numberOfLines={3}>
                      {q.question}
                    </ThemedText>
                    {q.myAnswer ? (
                      <View style={styles.answerRow}>
                        <ThemedText style={[styles.answerLabel, { color: '#E74C3C' }]}>你的答案：</ThemedText>
                        <ThemedText style={[styles.answerValue, { color: '#E74C3C' }]}>{q.myAnswer}</ThemedText>
                      </View>
                    ) : null}
                    {q.correctAnswer ? (
                      <View style={styles.answerRow}>
                        <ThemedText style={[styles.answerLabel, { color: '#27AE60' }]}>正确答案：</ThemedText>
                        <ThemedText style={[styles.answerValue, { color: '#27AE60' }]}>{q.correctAnswer}</ThemedText>
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>

              {/* 建议 */}
              <View style={[styles.suggestionBox, { backgroundColor: palette.primary + '10' }]}>
                <View style={styles.sectionRow}>
                  <FontAwesome6 name="comment-dots" size={14} color={palette.primary} />
                  <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                    学习建议
                  </ThemedText>
                </View>
                <ThemedText style={[styles.suggestionText, { color: palette.textSecondary }]}>
                  {msg.data.suggestions}
                </ThemedText>
              </View>

              {/* 导入按钮 */}
              {index === messages.length - 1 && !analyzing && (
                <TouchableOpacity
                  style={[styles.importButton, { backgroundColor: palette.primary }]}
                  onPress={handleImport}
                  disabled={importing}
                >
                  {importing ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <FontAwesome6 name="book-medical" size={16} color="#fff" />
                      <ThemedText style={styles.importButtonText}>一键导入错题本</ThemedText>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={palette.primary} />
              <ThemedText style={[styles.loadingText, { color: palette.textSecondary }]}>
                AI 正在分析中...
              </ThemedText>
            </View>
          )}
        </View>
      </View>
    );
  };

  const placeholder = `请将错题粘贴到这里，每道题包含以下信息：

题目：求函数 f(x)=x²+2x+1 在区间 [-2,2] 上的最大值
我的答案：9
正确答案：1
---
题目：What is the capital of France?
我的答案：London
正确答案：Paris
---
题目：以下哪个是氧化还原反应？
我的答案：A
正确答案：C`;

  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.background }]}>
      {/* 标题栏 */}
      <View style={[styles.header, { backgroundColor: palette.surface || '#fff', borderBottomColor: palette.borderLight }]}>
        <ThemedText style={[styles.headerTitle, { color: palette.textPrimary }]}>错题总结</ThemedText>
        <ThemedText style={[styles.headerSubtitle, { color: palette.textSecondary }]}>
          粘贴错题，AI 帮你分析知识点与易错点
        </ThemedText>
      </View>

      {/* 消息列表 */}
      <ScrollView
        ref={scrollRef}
        style={styles.messageList}
        contentContainerStyle={styles.messageContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyContainer}>
            <FontAwesome6 name="clipboard-question" size={48} color={palette.textSecondary + '40'} />
            <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>
              将错题粘贴到下方输入框，点击发送即可开始分析
            </ThemedText>
            <View style={[styles.exampleBox, { backgroundColor: palette.surface || '#F8F9FA' }]}>
              <ThemedText style={[styles.exampleTitle, { color: palette.textSecondary }]}>输入格式示例：</ThemedText>
              <ThemedText style={[styles.exampleText, { color: palette.textSecondary }]}>
                题目：求二次函数最大值{'\n'}
                我的答案：9{'\n'}
                正确答案：1{'\n'}
                ---{'\n'}
                题目：What is the capital...{'\n'}
                我的答案：London{'\n'}
                正确答案：Paris
              </ThemedText>
            </View>
          </View>
        ) : (
          messages.map((msg, index) => renderMessage(msg, index))
        )}

        {analyzing && messages[messages.length - 1]?.role === 'user' && (
          <View style={styles.aiContainer}>
            <View style={styles.aiAvatar}>
              <FontAwesome6 name="robot" size={16} color="#fff" />
            </View>
            <View style={[styles.aiBubble, { backgroundColor: palette.surface || '#F8F9FA' }]}>
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={palette.primary} />
                <ThemedText style={[styles.loadingText, { color: palette.textSecondary }]}>
                  AI 正在分析中...
                </ThemedText>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* 输入栏 */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.inputBar, { backgroundColor: palette.surface || '#fff', borderTopColor: palette.borderLight }]}>
          <TextInput
            style={[styles.textInput, { backgroundColor: palette.background, color: palette.textPrimary }]}
            placeholder={placeholder}
            placeholderTextColor={palette.textSecondary + '60'}
            multiline
            value={input}
            onChangeText={setInput}
            textAlignVertical="top"
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              { backgroundColor: input.trim() ? palette.primary : palette.textSecondary + '30' },
            ]}
            onPress={handleSend}
            disabled={!input.trim() || analyzing}
          >
            <FontAwesome6 name="paper-plane" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  messageList: {
    flex: 1,
  },
  messageContent: {
    padding: 16,
    gap: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 60,
    gap: 16,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  exampleBox: {
    padding: 16,
    borderRadius: 12,
    width: '100%',
    marginTop: 8,
  },
  exampleTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  exampleText: {
    fontSize: 12,
    lineHeight: 20,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#4A90D9',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderBottomRightRadius: 4,
    maxWidth: '85%',
  },
  userBubbleText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 22,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  aiContainer: {
    flexDirection: 'row',
    gap: 8,
    maxWidth: '90%',
  },
  aiAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4A90D9',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  aiBubble: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderTopLeftRadius: 4,
  },
  analysisContent: {
    gap: 16,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  mistakeTag: {
    backgroundColor: '#E74C3C15',
  },
  mistakeTagText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#E74C3C',
  },
  questionCard: {
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  questionIndex: {
    fontSize: 12,
    fontWeight: '700',
  },
  questionText: {
    fontSize: 13,
    lineHeight: 20,
  },
  answerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  answerLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  answerValue: {
    fontSize: 12,
    flex: 1,
  },
  suggestionBox: {
    padding: 12,
    borderRadius: 10,
    gap: 8,
  },
  suggestionText: {
    fontSize: 13,
    lineHeight: 20,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  loadingText: {
    fontSize: 14,
  },
  importButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  importButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 20,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
