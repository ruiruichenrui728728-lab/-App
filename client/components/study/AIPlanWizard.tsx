/**
 * AIPlanWizard - AI 学习计划向导
 * 
 * 流程：
 * 1. 用户输入目标（如"下周一前完成高数复习"）
 * 2. AI 提问引导（了解学习效率）
 * 3. 生成每日计划预览
 * 4. 用户编辑调整
 * 5. 导入今日计划
 */
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Animated,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons, FontAwesome6 } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import {
  DailyPlanStorage,
  AIGuideQuestion,
  AIGeneratedPlan,
  DailyPlan,
  PlanItem,
  UserLearningProfile,
  AIConversationTurn,
  DEFAULT_GUIDE_QUESTIONS,
} from '@/utils/dailyPlanStorage';

// ==================== 向导步骤 ====================
type WizardStep = 'goal' | 'questions' | 'generating' | 'preview' | 'editing';

interface AIPlanWizardProps {
  visible: boolean;
  onClose: () => void;
  onPlanImported: (plan: DailyPlan) => void;
}

export const AIPlanWizard: React.FC<AIPlanWizardProps> = ({
  visible,
  onClose,
  onPlanImported,
}) => {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const scrollRef = useRef<ScrollView>(null);

  // 向导状态
  const [step, setStep] = useState<WizardStep>('goal');
  const [userGoal, setUserGoal] = useState('');
  const [deadline, setDeadline] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');

  // 引导问题
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [profile, setProfile] = useState<UserLearningProfile>({});
  const [conversation, setConversation] = useState<AIConversationTurn[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [allQuestions] = useState<AIGuideQuestion[]>(DEFAULT_GUIDE_QUESTIONS);

  // 生成结果
  const [generatedPlan, setGeneratedPlan] = useState<AIGeneratedPlan | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // 编辑状态
  const [editingItem, setEditingItem] = useState<PlanItem | null>(null);
  const [editingItemIndex, setEditingItemIndex] = useState(-1);
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemSubject, setNewItemSubject] = useState('');
  const [newItemMinutes, setNewItemMinutes] = useState('30');

  // 动画
  const fadeAnim = useRef(new Animated.Value(1)).current;

  // 重置状态
  const reset = () => {
    setStep('goal');
    setUserGoal('');
    setDeadline('');
    setDeadlineDate('');
    setCurrentQuestionIdx(0);
    setProfile({});
    setConversation([]);
    setCurrentAnswer('');
    setGeneratedPlan(null);
    setIsGenerating(false);
    setEditingItem(null);
    setEditingItemIndex(-1);
    setShowAddItem(false);
    setNewItemTitle('');
    setNewItemSubject('');
    setNewItemMinutes('30');
  };

  useEffect(() => {
    if (visible) reset();
  }, [visible]);

  // 动画过渡
  const animateTransition = (callback: () => void) => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
    setTimeout(callback, 100);
  };

  // ==================== 步骤1: 输入目标 ====================
  const handleGoalSubmit = () => {
    if (!userGoal.trim()) return;

    const aiMsg: AIConversationTurn = {
      role: 'ai',
      content: `好的，我理解了你的目标：「${userGoal.trim()}」${deadlineDate ? `，截止日期 ${deadlineDate}` : ''}。在制定计划前，我想了解几个问题，帮你制定更精准的学习计划。`,
    };

    setConversation([aiMsg]);
    animateTransition(() => setStep('questions'));
  };

  // ==================== 步骤2: 回答问题 ====================
  const handleAnswerSubmit = () => {
    const question = allQuestions[currentQuestionIdx];
    if (question.required && !currentAnswer.trim()) return;

    // 保存答案
    const userMsg: AIConversationTurn = {
      role: 'user',
      content: currentAnswer,
      questionId: question.id,
    };

    let updatedProfile = { ...profile };

    // 解析答案
    switch (question.key) {
      case 'avgMathProblemMinutes':
        if (currentAnswer.includes('5分钟以内')) updatedProfile.avgMathProblemMinutes = 3;
        else if (currentAnswer.includes('5-15')) updatedProfile.avgMathProblemMinutes = 10;
        else if (currentAnswer.includes('15-30')) updatedProfile.avgMathProblemMinutes = 22;
        else updatedProfile.avgMathProblemMinutes = 35;
        break;
      case 'maxDailyStudyMinutes':
        if (currentAnswer.includes('1-2')) updatedProfile.maxDailyStudyMinutes = 90;
        else if (currentAnswer.includes('2-4')) updatedProfile.maxDailyStudyMinutes = 180;
        else if (currentAnswer.includes('4-6')) updatedProfile.maxDailyStudyMinutes = 300;
        else updatedProfile.maxDailyStudyMinutes = 420;
        break;
      case 'bestStudyTime':
        updatedProfile.bestStudyTime = currentAnswer;
        break;
      case 'preferredSessionMinutes':
        if (currentAnswer.includes('25')) updatedProfile.preferredSessionMinutes = 25;
        else if (currentAnswer.includes('45')) updatedProfile.preferredSessionMinutes = 45;
        else if (currentAnswer.includes('60')) updatedProfile.preferredSessionMinutes = 60;
        else updatedProfile.preferredSessionMinutes = 90;
        break;
      case 'weakAreas':
        updatedProfile.weakAreas = currentAnswer.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
        break;
    }

    setProfile(updatedProfile);
    setConversation((prev) => [...prev, userMsg]);

    const nextIdx = currentQuestionIdx + 1;

    if (nextIdx < allQuestions.length) {
      // 还有下一个问题
      const nextQuestion = allQuestions[nextIdx];
      const aiMsg: AIConversationTurn = {
        role: 'ai',
        content: nextQuestion.question,
        questionId: nextQuestion.id,
      };
      setConversation((prev) => [...prev, aiMsg]);
      setCurrentQuestionIdx(nextIdx);
      setCurrentAnswer('');
    } else {
      // 所有问题问完了，开始生成
      const finishMsg: AIConversationTurn = {
        role: 'ai',
        content: '感谢你的回答！我已经了解了你的学习习惯。现在正在为你生成个性化的每日学习计划...',
      };
      setConversation((prev) => [...prev, finishMsg]);
      animateTransition(() => setStep('generating'));
    }

    // 滚动到底部
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const handleSkipQuestion = () => {
    const question = allQuestions[currentQuestionIdx];
    if (question.required) return; // 必答题不能跳过

    const nextIdx = currentQuestionIdx + 1;
    if (nextIdx < allQuestions.length) {
      const nextQuestion = allQuestions[nextIdx];
      const aiMsg: AIConversationTurn = {
        role: 'ai',
        content: `好的，没关系。${nextQuestion.question}`,
        questionId: nextQuestion.id,
      };
      setConversation((prev) => [...prev, aiMsg]);
      setCurrentQuestionIdx(nextIdx);
    } else {
      const finishMsg: AIConversationTurn = {
        role: 'ai',
        content: '好的，我已收集到足够的信息。正在为你生成个性化的每日学习计划...',
      };
      setConversation((prev) => [...prev, finishMsg]);
      animateTransition(() => setStep('generating'));
    }
  };

  // ==================== 步骤3: 生成计划 ====================
  useEffect(() => {
    if (step !== 'generating') return;

    const generate = async () => {
      setIsGenerating(true);
      try {
        const result = await DailyPlanStorage.generateAIPlan(
          userGoal.trim(),
          deadlineDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          profile,
        );
        setGeneratedPlan(result);
        animateTransition(() => setStep('preview'));
      } catch {
        // 生成失败回退
        const result = await DailyPlanStorage._generateLocalPlan(
          userGoal.trim(),
          deadlineDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          profile,
        );
        setGeneratedPlan(result);
        animateTransition(() => setStep('preview'));
      } finally {
        setIsGenerating(false);
      }
    };

    generate();
  }, [step]);

  // ==================== 编辑计划项 ====================
  const handleEditItem = (item: PlanItem, index: number) => {
    setEditingItem({ ...item });
    setEditingItemIndex(index);
  };

  const handleSaveEdit = () => {
    if (!editingItem || !generatedPlan) return;
    const newItems = [...generatedPlan.plan.items];
    newItems[editingItemIndex] = editingItem;
    setGeneratedPlan({
      ...generatedPlan,
      plan: {
        ...generatedPlan.plan,
        items: newItems,
        totalEstimatedMinutes: newItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
      },
    });
    setEditingItem(null);
    setEditingItemIndex(-1);
  };

  const handleDeleteItem = (index: number) => {
    if (!generatedPlan) return;
    const newItems = generatedPlan.plan.items.filter((_, i) => i !== index);
    setGeneratedPlan({
      ...generatedPlan,
      plan: {
        ...generatedPlan.plan,
        items: newItems,
        totalEstimatedMinutes: newItems.reduce((sum, i) => sum + i.estimatedMinutes, 0),
      },
    });
  };

  const handleAddItem = () => {
    if (!generatedPlan || !newItemTitle.trim()) return;
    const newItem: PlanItem = {
      id: 'custom_' + Date.now(),
      title: newItemTitle.trim(),
      subject: newItemSubject.trim() || '自定义',
      estimatedMinutes: parseInt(newItemMinutes) || 30,
      completed: false,
      priority: 'medium' as const,
      order: generatedPlan.plan.items.length,
    };
    setGeneratedPlan({
      ...generatedPlan,
      plan: {
        ...generatedPlan.plan,
        items: [...generatedPlan.plan.items, newItem],
        totalEstimatedMinutes:
          generatedPlan.plan.totalEstimatedMinutes + newItem.estimatedMinutes,
      },
    });
    setNewItemTitle('');
    setNewItemSubject('');
    setNewItemMinutes('30');
    setShowAddItem(false);
  };

  // ==================== 导入今日计划 ====================
  const handleImport = async () => {
    if (!generatedPlan) return;
    const plan = await DailyPlanStorage.importToToday(generatedPlan.plan);
    onPlanImported(plan);
    onClose();
  };

  // ==================== 渲染：输入目标 ====================
  const renderGoalStep = () => (
    <Animated.View style={[styles.stepContainer, { opacity: fadeAnim }]}>
      <View style={styles.aiHeader}>
        <Text style={styles.aiAvatar}>🤖</Text>
        <View style={styles.aiHeaderText}>
          <Text style={[styles.aiTitle, { color: theme.text }]}>AI 学习计划助手</Text>
          <Text style={[styles.aiSubtitle, { color: theme.textMuted }]}>
            告诉我你的学习目标，我会帮你制定每日计划
          </Text>
        </View>
      </View>

      <View style={[styles.inputCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
          📝 你的学习目标
        </Text>
        <TextInput
          style={[styles.goalInput, {
            backgroundColor: theme.background,
            color: theme.text,
            borderColor: theme.border,
          }]}
          placeholder="例如：我想在下周一之前完成高等数学的复习"
          placeholderTextColor={theme.textMuted}
          value={userGoal}
          onChangeText={setUserGoal}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />

        <Text style={[styles.inputLabel, { color: theme.textSecondary, marginTop: 16 }]}>
          📅 截止日期（可选）
        </Text>
        <View style={styles.deadlineRow}>
          <TextInput
            style={[styles.deadlineInput, {
              backgroundColor: theme.background,
              color: theme.text,
              borderColor: theme.border,
            }]}
            placeholder="如：2025-06-30"
            placeholderTextColor={theme.textMuted}
            value={deadline}
            onChangeText={(t) => {
              setDeadline(t);
              // 尝试解析自然语言日期
              parseDeadline(t, setDeadlineDate);
            }}
          />
          {deadlineDate ? (
            <Text style={[styles.deadlineParsed, { color: palette.primary }]}>
              → {deadlineDate}
            </Text>
          ) : null}
        </View>

        {/* 快捷选项 */}
        <View style={styles.quickDates}>
          {[
            { label: '明天', value: getDateStr(1) },
            { label: '本周日', value: getNextSunday() },
            { label: '下周一', value: getNextMonday() },
            { label: '两周后', value: getDateStr(14) },
          ].map((opt) => (
            <TouchableOpacity
              key={opt.label}
              style={[styles.quickDateBtn, {
                backgroundColor: deadlineDate === opt.value ? palette.primary : palette.primary + '15',
              }]}
              onPress={() => {
                setDeadline(opt.label);
                setDeadlineDate(opt.value);
              }}
            >
              <Text style={[styles.quickDateText, {
                color: deadlineDate === opt.value ? '#FFF' : palette.primary,
              }]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, {
          backgroundColor: userGoal.trim() ? palette.primary : theme.border,
        }]}
        onPress={handleGoalSubmit}
        disabled={!userGoal.trim()}
      >
        <FontAwesome6 name="wand-magic-sparkles" size={18} color="#FFF" />
        <Text style={styles.primaryBtnText}>开始制定计划</Text>
      </TouchableOpacity>
    </Animated.View>
  );

  // ==================== 渲染：问答环节 ====================
  const renderQuestionsStep = () => {
    const currentQ = allQuestions[currentQuestionIdx];
    const isLast = currentQuestionIdx === allQuestions.length - 1;

    return (
      <Animated.View style={[styles.stepContainer, { opacity: fadeAnim }]}>
        {/* 对话记录 */}
        <ScrollView
          ref={scrollRef}
          style={styles.conversationScroll}
          showsVerticalScrollIndicator={false}
        >
          {conversation.map((turn, i) => (
            <View
              key={i}
              style={[
                styles.chatBubble,
                turn.role === 'ai'
                  ? [styles.aiBubble, { backgroundColor: palette.primary + '12' }]
                  : [styles.userBubble, { backgroundColor: palette.primary + '30' }],
              ]}
            >
              <Text style={[styles.bubbleRole, { color: palette.primary }]}>
                {turn.role === 'ai' ? '🤖 AI' : '👤 你'}
              </Text>
              <Text style={[styles.bubbleText, { color: theme.text }]}>
                {turn.content}
              </Text>
            </View>
          ))}

          {/* 当前问题输入区 */}
          {currentQ && (
            <View style={[styles.currentQuestion, { borderColor: palette.primary + '40' }]}>
              <Text style={[styles.questionLabel, { color: palette.primary }]}>
                {currentQ.required ? '🔴 必答' : '🟢 选答'}
              </Text>

              {currentQ.type === 'choice' && currentQ.options ? (
                <View style={styles.optionsGrid}>
                  {currentQ.options.map((opt) => (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.optionBtn, {
                        backgroundColor: currentAnswer === opt ? palette.primary : theme.background,
                        borderColor: currentAnswer === opt ? palette.primary : theme.border,
                      }]}
                      onPress={() => setCurrentAnswer(opt)}
                    >
                      <Text style={[styles.optionText, {
                        color: currentAnswer === opt ? '#FFF' : theme.text,
                      }]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <TextInput
                  style={[styles.textAnswerInput, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  placeholder="输入你的回答..."
                  placeholderTextColor={theme.textMuted}
                  value={currentAnswer}
                  onChangeText={setCurrentAnswer}
                  multiline
                />
              )}

              <View style={styles.answerActions}>
                {!currentQ.required && (
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { borderColor: theme.border }]}
                    onPress={handleSkipQuestion}
                  >
                    <Text style={[styles.secondaryBtnText, { color: theme.textMuted }]}>
                      跳过 →
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.primaryBtnSmall, {
                    backgroundColor: (currentAnswer.trim() || !currentQ.required)
                      ? palette.primary
                      : theme.border,
                    flex: 1,
                  }]}
                  onPress={handleAnswerSubmit}
                  disabled={currentQ.required && !currentAnswer.trim()}
                >
                  <Text style={styles.primaryBtnSmallText}>
                    {isLast ? '✅ 完成' : '确认 →'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </Animated.View>
    );
  };

  // ==================== 渲染：生成中 ====================
  const renderGenerating = () => (
    <Animated.View style={[styles.stepContainer, styles.centerContent, { opacity: fadeAnim }]}>
      <Text style={styles.generatingEmoji}>🤖</Text>
      <ActivityIndicator size="large" color={palette.primary} style={{ marginVertical: 20 }} />
      <Text style={[styles.generatingTitle, { color: theme.text }]}>AI 正在为你制定计划...</Text>
      <Text style={[styles.generatingSub, { color: theme.textMuted }]}>
        根据你的学习习惯和目标，生成个性化学习计划
      </Text>
      {/* 模拟思考过程 */}
      <View style={[styles.thinkingBox, { backgroundColor: palette.primary + '08' }]}>
        <Text style={[styles.thinkingText, { color: theme.textSecondary }]}>
          📊 分析学习画像...
        </Text>
        <Text style={[styles.thinkingText, { color: theme.textSecondary }]}>
          🎯 拆解学习目标...
        </Text>
        <Text style={[styles.thinkingText, { color: theme.textSecondary }]}>
          ⏱ 计算时间分配...
        </Text>
      </View>
    </Animated.View>
  );

  // ==================== 渲染：计划预览 ====================
  const renderPreview = () => {
    if (!generatedPlan) return null;

    return (
      <Animated.View style={[styles.stepContainer, { opacity: fadeAnim }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* AI 规划理由 */}
          <View style={[styles.reasoningCard, { backgroundColor: palette.primary + '10' }]}>
            <View style={styles.reasoningHeader}>
              <Text style={styles.reasoningIcon}>💡</Text>
              <Text style={[styles.reasoningTitle, { color: palette.primary }]}>
                AI 规划分析
              </Text>
            </View>
            <Text style={[styles.reasoningText, { color: theme.textSecondary }]}>
              {generatedPlan.reasoning}
            </Text>
          </View>

          {/* 计划概览 */}
          <View style={[styles.planOverview, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
            <View style={styles.overviewRow}>
              <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>任务数</Text>
              <Text style={[styles.overviewValue, { color: theme.text }]}>
                {generatedPlan.plan.items.length} 项
              </Text>
            </View>
            <View style={styles.overviewRow}>
              <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>预计总时长</Text>
              <Text style={[styles.overviewValue, { color: '#E74C3C' }]}>
                {generatedPlan.plan.totalEstimatedMinutes} 分钟
              </Text>
            </View>
            <View style={styles.overviewRow}>
              <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>计划日期</Text>
              <Text style={[styles.overviewValue, { color: palette.primary }]}>
                {generatedPlan.plan.date}
              </Text>
            </View>
          </View>

          {/* 计划列表 */}
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            📋 今日学习计划
          </Text>

          {generatedPlan.plan.items.map((item, index) => (
            <View
              key={item.id}
              style={[styles.planItem, { backgroundColor: palette.backgroundDefault || '#FFF' }]}
            >
              <View style={styles.planItemLeft}>
                <View style={[styles.priorityDot, {
                  backgroundColor: item.priority === 'high' ? '#E74C3C' :
                    item.priority === 'medium' ? '#F39C12' : '#27AE60',
                }]} />
                <View style={styles.planItemContent}>
                  <Text style={[styles.planItemTitle, { color: theme.text }]}>
                    {item.title}
                  </Text>
                  <View style={styles.planItemMeta}>
                    <View style={[styles.subjectTag, { backgroundColor: palette.primary + '20' }]}>
                      <Text style={[styles.subjectTagText, { color: palette.primary }]}>
                        {item.subject}
                      </Text>
                    </View>
                    <Text style={[styles.timeTag, { color: theme.textMuted }]}>
                      ⏱ {item.estimatedMinutes}分钟
                    </Text>
                    {item.timeSlot ? (
                      <Text style={[styles.timeTag, { color: theme.textMuted }]}>
                        🕐 {item.timeSlot}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
              <View style={styles.planItemActions}>
                <TouchableOpacity
                  style={styles.itemActionBtn}
                  onPress={() => handleEditItem(item, index)}
                >
                  <FontAwesome6 name="pen" size={14} color={palette.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.itemActionBtn}
                  onPress={() => handleDeleteItem(index)}
                >
                  <FontAwesome6 name="trash-can" size={14} color="#E74C3C" />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* 添加自定义任务 */}
          {showAddItem ? (
            <View style={[styles.addItemForm, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
              <TextInput
                style={[styles.addItemInput, {
                  backgroundColor: theme.background,
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                placeholder="任务名称"
                placeholderTextColor={theme.textMuted}
                value={newItemTitle}
                onChangeText={setNewItemTitle}
              />
              <View style={styles.addItemRow}>
                <TextInput
                  style={[styles.addItemSmall, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  placeholder="学科"
                  placeholderTextColor={theme.textMuted}
                  value={newItemSubject}
                  onChangeText={setNewItemSubject}
                />
                <TextInput
                  style={[styles.addItemSmall, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  placeholder="分钟"
                  placeholderTextColor={theme.textMuted}
                  value={newItemMinutes}
                  onChangeText={setNewItemMinutes}
                  keyboardType="number-pad"
                />
                <TouchableOpacity
                  style={[styles.addItemConfirm, { backgroundColor: palette.primary }]}
                  onPress={handleAddItem}
                >
                  <Text style={styles.addItemConfirmText}>添加</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.addMoreBtn, { borderColor: palette.primary + '50' }]}
              onPress={() => setShowAddItem(true)}
            >
              <FontAwesome6 name="plus" size={14} color={palette.primary} />
              <Text style={[styles.addMoreText, { color: palette.primary }]}>添加自定义任务</Text>
            </TouchableOpacity>
          )}

          {/* 学习建议 */}
          <View style={[styles.tipsCard, { backgroundColor: '#27AE60' + '10' }]}>
            <Text style={styles.tipsIcon}>📌</Text>
            <Text style={[styles.tipsTitle, { color: '#27AE60' }]}>学习建议</Text>
            {generatedPlan.tips.map((tip, i) => (
              <Text key={i} style={[styles.tipItem, { color: theme.textSecondary }]}>
                {tip}
              </Text>
            ))}
          </View>

          {/* 编辑单个任务弹窗 */}
          {editingItem && (
            <View style={[styles.editModal, { backgroundColor: palette.background }]}>
              <Text style={[styles.editModalTitle, { color: theme.text }]}>编辑任务</Text>
              <TextInput
                style={[styles.editInput, {
                  backgroundColor: theme.background,
                  color: theme.text,
                  borderColor: theme.border,
                }]}
                value={editingItem.title}
                onChangeText={(t) => setEditingItem({ ...editingItem, title: t })}
              />
              <View style={styles.editRow}>
                <TextInput
                  style={[styles.editSmall, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  value={editingItem.subject}
                  onChangeText={(t) => setEditingItem({ ...editingItem, subject: t })}
                  placeholder="学科"
                  placeholderTextColor={theme.textMuted}
                />
                <TextInput
                  style={[styles.editSmall, {
                    backgroundColor: theme.background,
                    color: theme.text,
                    borderColor: theme.border,
                  }]}
                  value={String(editingItem.estimatedMinutes)}
                  onChangeText={(t) =>
                    setEditingItem({ ...editingItem, estimatedMinutes: parseInt(t) || 0 })
                  }
                  placeholder="分钟"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                />
              </View>
              {/* 优先级选择 */}
              <View style={styles.priorityRow}>
                {(['high', 'medium', 'low'] as const).map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.priorityBtn, {
                      backgroundColor: editingItem.priority === p
                        ? (p === 'high' ? '#E74C3C' : p === 'medium' ? '#F39C12' : '#27AE60')
                        : theme.background,
                    }]}
                    onPress={() => setEditingItem({ ...editingItem, priority: p })}
                  >
                    <Text style={[styles.priorityBtnText, {
                      color: editingItem.priority === p ? '#FFF' : theme.textMuted,
                    }]}>
                      {p === 'high' ? '🔴 高' : p === 'medium' ? '🟡 中' : '🟢 低'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.editActions}>
                <TouchableOpacity
                  style={[styles.editCancelBtn, { borderColor: theme.border }]}
                  onPress={() => setEditingItem(null)}
                >
                  <Text style={[styles.editCancelText, { color: theme.textMuted }]}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.editSaveBtn, { backgroundColor: palette.primary }]}
                  onPress={handleSaveEdit}
                >
                  <Text style={styles.editSaveText}>保存</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* 底部导入按钮 */}
        <View style={[styles.bottomBar, {
          backgroundColor: palette.background,
          borderTopColor: theme.border,
        }]}>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={handleImport}
          >
            <FontAwesome6 name="calendar-check" size={18} color="#FFF" />
            <Text style={styles.primaryBtnText}>导入今日计划</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    );
  };

  // ==================== 主渲染 ====================
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalContent, { backgroundColor: palette.background }]}>
          {/* 顶部导航 */}
          <View style={[styles.navBar, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose} style={styles.navBtn}>
              <Ionicons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
            <View style={styles.navSteps}>
              {(['goal', 'questions', 'generating', 'preview'] as WizardStep[]).map((s, i) => (
                <React.Fragment key={s}>
                  <View style={[styles.stepDot, {
                    backgroundColor: step === s ? palette.primary
                      : step === 'preview' && i <= 3 ? palette.primary
                      : theme.border,
                    width: step === s ? 10 : 8,
                    height: step === s ? 10 : 8,
                  }]} />
                  {i < 3 && (
                    <View style={[styles.stepLine, {
                      backgroundColor: (step === 'preview' || (i === 0 && step === 'questions') || (i === 1 && step === 'generating'))
                        ? palette.primary
                        : theme.border,
                    }]} />
                  )}
                </React.Fragment>
              ))}
            </View>
            <View style={{ width: 40 }} />
          </View>

          {/* 内容区 */}
          {step === 'goal' && renderGoalStep()}
          {step === 'questions' && renderQuestionsStep()}
          {step === 'generating' && renderGenerating()}
          {step === 'preview' && renderPreview()}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ==================== 工具函数 ====================

function getDateStr(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split('T')[0];
}

function getNextMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().split('T')[0];
}

function getNextSunday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? 0 : 7 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().split('T')[0];
}

function parseDeadline(input: string, setDate: (d: string) => void) {
  // 简单解析常见格式
  const dateMatch = input.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (dateMatch) {
    const [_, y, m, d] = dateMatch;
    setDate(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
    return;
  }

  const now = new Date();
  if (input.includes('明天')) setDate(getDateStr(1));
  else if (input.includes('后天')) setDate(getDateStr(2));
  else if (input.includes('下周一')) setDate(getNextMonday());
  else if (input.includes('周日') || input.includes('星期天')) setDate(getNextSunday());
  else if (input.includes('一周后') || input.includes('7天')) setDate(getDateStr(7));
  else if (input.includes('两周') || input.includes('14天')) setDate(getDateStr(14));
  else if (input.includes('一个月') || input.includes('30天')) setDate(getDateStr(30));
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    minHeight: '70%',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  navBtn: { padding: 8 },
  navSteps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepDot: {
    borderRadius: 50,
  },
  stepLine: {
    width: 20,
    height: 2,
    borderRadius: 1,
  },
  stepContainer: {
    flex: 1,
    padding: 20,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  // AI 头部
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  aiAvatar: { fontSize: 40 },
  aiHeaderText: { flex: 1 },
  aiTitle: { fontSize: 20, fontWeight: '700' },
  aiSubtitle: { fontSize: 13, marginTop: 2 },

  // 输入卡片
  inputCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  goalInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    minHeight: 90,
    lineHeight: 22,
  },
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deadlineInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  deadlineParsed: {
    fontSize: 13,
    fontWeight: '600',
  },
  quickDates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  quickDateBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  quickDateText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // 按钮
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 10,
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700',
  },
  primaryBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnSmallText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },

  // 对话
  conversationScroll: {
    flex: 1,
  },
  chatBubble: {
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
    maxWidth: '90%',
  },
  aiBubble: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  userBubble: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  bubbleRole: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },

  // 当前问题
  currentQuestion: {
    borderWidth: 2,
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
  },
  questionLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 12,
  },
  optionsGrid: {
    gap: 8,
  },
  optionBtn: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 4,
  },
  optionText: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  textAnswerInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  answerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },

  // 生成中
  generatingEmoji: { fontSize: 60 },
  generatingTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  generatingSub: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  thinkingBox: {
    padding: 16,
    borderRadius: 12,
    gap: 8,
    width: '100%',
  },
  thinkingText: {
    fontSize: 14,
  },

  // 计划预览
  reasoningCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  reasoningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  reasoningIcon: { fontSize: 20 },
  reasoningTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  reasoningText: {
    fontSize: 14,
    lineHeight: 22,
  },
  planOverview: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  overviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  overviewLabel: { fontSize: 14 },
  overviewValue: { fontSize: 15, fontWeight: '700' },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  planItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  planItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  planItemContent: { flex: 1 },
  planItemTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
  },
  planItemMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  subjectTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  subjectTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  timeTag: {
    fontSize: 12,
  },
  planItemActions: {
    flexDirection: 'column',
    gap: 12,
    marginLeft: 8,
  },
  itemActionBtn: {
    padding: 6,
  },

  // 添加任务
  addItemForm: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  addItemInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  addItemRow: {
    flexDirection: 'row',
    gap: 8,
  },
  addItemSmall: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addItemConfirm: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addItemConfirmText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    gap: 8,
    marginBottom: 16,
  },
  addMoreText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // 学习建议
  tipsCard: {
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
  },
  tipsIcon: { fontSize: 20, marginBottom: 6 },
  tipsTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  tipItem: {
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 3,
    paddingLeft: 4,
  },

  // 编辑弹窗
  editModal: {
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F39C12',
  },
  editModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  editInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  editRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  editSmall: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  priorityBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  priorityBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  editActions: {
    flexDirection: 'row',
    gap: 10,
  },
  editCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  editCancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  editSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  editSaveText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // 底部栏
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
