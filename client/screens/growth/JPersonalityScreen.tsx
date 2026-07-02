/**
 * J 人格专属页面 — 精确时间轴 · 高效打卡模式
 *
 * 核心规则：
 * - 精确具体时间段划分
 * - 强时间节点、规整时序排布
 * - 标准任务清单 + 打卡勾选
 * - 无情绪激励板块（仅标准清单）
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';
import {
  PersonalityStorage,
  JPersonalityPlan,
  JTimeSlot,
  JTask,
  J_PERSONALITY_SYSTEM_PROMPT,
} from '@/utils/personalityStorage';

// ==================== 本地 AI 生成 J 人计划 ====================

async function generateLocalJPlan(userInput: string): Promise<{
  timeSlots: JTimeSlot[];
  reasoning: string;
}> {
  const input = userInput.toLowerCase();
  const timeSlots: JTimeSlot[] = [];

  // 根据用户输入生成精确时间段
  if (input.includes('学习') || input.includes('复习') || input.includes('考试')) {
    timeSlots.push({
      id: 'jslot_1',
      time: '08:00-09:30',
      tasks: [
        { id: `jt_${Date.now()}_1_0`, title: '复习昨日重点内容', completed: false, subject: '综合', priority: 'high', order: 0 },
        { id: `jt_${Date.now()}_1_1`, title: '预习今日新内容', completed: false, subject: '综合', priority: 'high', order: 1 },
      ],
    });
  }

  if (input.includes('练习') || input.includes('做题') || input.includes('刷题')) {
    timeSlots.push({
      id: 'jslot_2',
      time: '09:45-11:30',
      tasks: [
        { id: `jt_${Date.now()}_2_0`, title: '完成专项练习题', completed: false, subject: '练习', priority: 'high', order: 0 },
        { id: `jt_${Date.now()}_2_1`, title: '整理错题本', completed: false, subject: '练习', priority: 'medium', order: 1 },
      ],
    });
  }

  if (input.includes('阅读') || input.includes('背') || input.includes('记忆')) {
    timeSlots.push({
      id: 'jslot_3',
      time: '14:00-15:30',
      tasks: [
        { id: `jt_${Date.now()}_3_0`, title: '阅读/背诵重点内容', completed: false, subject: '记忆', priority: 'high', order: 0 },
        { id: `jt_${Date.now()}_3_1`, title: '做笔记整理', completed: false, subject: '记忆', priority: 'medium', order: 1 },
      ],
    });
  }

  if (input.includes('运动') || input.includes('锻炼')) {
    timeSlots.push({
      id: 'jslot_4',
      time: '17:00-18:00',
      tasks: [
        { id: `jt_${Date.now()}_4_0`, title: '完成今日运动计划', completed: false, subject: '运动', priority: 'medium', order: 0 },
      ],
    });
  }

  // 如果没有匹配，给默认计划
  if (timeSlots.length === 0) {
    timeSlots.push(
      {
        id: 'jslot_1',
        time: '09:00-10:30',
        tasks: [
          { id: `jt_${Date.now()}_1_0`, title: '复习核心知识点', completed: false, subject: '学习', priority: 'high', order: 0 },
          { id: `jt_${Date.now()}_1_1`, title: '完成配套练习', completed: false, subject: '学习', priority: 'high', order: 1 },
        ],
      },
      {
        id: 'jslot_2',
        time: '10:45-12:00',
        tasks: [
          { id: `jt_${Date.now()}_2_0`, title: '整理学习笔记', completed: false, subject: '学习', priority: 'medium', order: 0 },
        ],
      },
      {
        id: 'jslot_3',
        time: '14:00-15:30',
        tasks: [
          { id: `jt_${Date.now()}_3_0`, title: '预习明日内容', completed: false, subject: '学习', priority: 'medium', order: 0 },
          { id: `jt_${Date.now()}_3_1`, title: '总结今日收获', completed: false, subject: '学习', priority: 'low', order: 1 },
        ],
      },
    );
  }

  // 始终加晚间回顾
  timeSlots.push({
    id: 'jslot_final',
    time: '21:00-21:30',
    tasks: [
      { id: `jt_${Date.now()}_final_0`, title: '回顾今日完成情况', completed: false, subject: '总结', priority: 'low', order: 0 },
      { id: `jt_${Date.now()}_final_1`, title: '规划明日任务', completed: false, subject: '总结', priority: 'low', order: 1 },
    ],
  });

  const totalTasks = timeSlots.reduce((s, slot) => s + slot.tasks.length, 0);
  const reasoning = `📋 根据你的目标「${userInput}」，制定了精确时间段计划：共 ${timeSlots.length} 个时间段、${totalTasks} 项任务。严格按照时间节点执行，每完成一项即可打卡标记。`;

  return { timeSlots, reasoning };
}

// ==================== 组件 ====================

export default function JPersonalityScreen() {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const { scale } = useFontSize();
  const s = useMemo(() => makeStyles(scale), [scale]);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [plan, setPlan] = useState<JPersonalityPlan | null>(null);
  const [progress, setProgress] = useState({ total: 0, completed: 0, percentage: 0 });
  const [loading, setLoading] = useState(true);

  // AI 生成弹窗
  const [showAIWizard, setShowAIWizard] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<'input' | 'generating' | 'done'>('input');

  const loadPlan = useCallback(async () => {
    setLoading(true);
    const todayPlan = await PersonalityStorage.getJTodayPlan();
    setPlan(todayPlan);
    if (todayPlan) {
      setProgress(PersonalityStorage.getJPlanProgress(todayPlan));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  // 勾选任务
  const handleToggleTask = async (slotId: string, taskId: string) => {
    if (!plan) return;
    await PersonalityStorage.toggleJTask(plan.id, slotId, taskId);
    const updatedPlan = await PersonalityStorage.getJTodayPlan();
    setPlan(updatedPlan);
    if (updatedPlan) {
      setProgress(PersonalityStorage.getJPlanProgress(updatedPlan));
    }
  };

  // AI 生成
  const handleAIGenerate = async () => {
    if (!userInput.trim()) return;
    setIsGenerating(true);
    setGenerationStep('generating');

    try {
      // 尝试后端
      const API_BASE_URL = (process.env as any).EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
      let aiResult = null;
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/ai/generate-tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userInput: userInput.trim(),
            type: 'j_personality_plan',
            systemPrompt: J_PERSONALITY_SYSTEM_PROMPT,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data?.success && data?.plan) aiResult = data.plan;
        }
      } catch {}

      const localResult = aiResult || await generateLocalJPlan(userInput.trim());
      const today = new Date().toISOString().split('T')[0];

      const newPlan: JPersonalityPlan = {
        id: 'jplan_' + Date.now(),
        date: today,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        timeSlots: localResult.timeSlots,
        userInput: userInput.trim(),
        isAiGenerated: true,
      };

      await PersonalityStorage.saveJPlan(newPlan);
      setPlan(newPlan);
      setProgress(PersonalityStorage.getJPlanProgress(newPlan));
      setGenerationStep('done');
      setTimeout(() => {
        setShowAIWizard(false);
        setGenerationStep('input');
        setUserInput('');
      }, 1200);
    } catch {
      Alert.alert('生成失败', '请稍后再试');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = () => {
    setShowAIWizard(true);
    setGenerationStep('input');
    setUserInput(plan?.userInput || '');
  };

  // 日期
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  const getPriorityStyle = (p: string) => {
    switch (p) {
      case 'high': return { bg: '#FFEBEE', color: '#E53935', label: '高优先' };
      case 'medium': return { bg: '#FFF8E1', color: '#F9A825', label: '中优先' };
      default: return { bg: '#E8F5E9', color: '#43A047', label: '低优先' };
    }
  };

  if (loading) {
    return (
      <View style={[s.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#5B8DEF" />
      </View>
    );
  }

  return (
    <View style={[s.container, { backgroundColor: '#F8FAFF', paddingTop: insets.top }]}>
      {/* ===== 顶部导航 ===== */}
      <View style={s.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={s.navBtn}>
          <Ionicons name="arrow-back" size={24} color="#5B8DEF" />
        </TouchableOpacity>
        <View style={s.navCenter}>
          <Text style={s.navTitle}>📋 J人时间计划</Text>
          <Text style={s.navSubtitle}>精确高效 · 按序打卡</Text>
        </View>
        <TouchableOpacity onPress={handleRegenerate} style={s.navBtn}>
          <FontAwesome6 name="wand-magic-sparkles" size={20} color="#5B8DEF" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
        {!plan ? (
          // ===== 空状态 =====
          <View style={s.emptyState}>
            <Text style={s.emptyEmoji}>📋</Text>
            <Text style={[s.emptyTitle, { color: theme.text }]}>还没有今日计划</Text>
            <Text style={[s.emptyDesc, { color: theme.textMuted }]}>
              让 AI 根据你的目标，制定一份精确到时间段的高效计划{'\n'}
              严格按时间节点执行，每完成一项立即打卡 ✅
            </Text>
            <TouchableOpacity
              style={s.generateBtn}
              onPress={() => { setShowAIWizard(true); setGenerationStep('input'); }}
            >
              <FontAwesome6 name="wand-magic-sparkles" size={20} color="#FFF" />
              <Text style={s.generateBtnText}>AI 生成今日计划</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* ===== 日期 + 进度 ===== */}
            <View style={s.dateCard}>
              <View>
                <Text style={s.dateText}>{dateStr}</Text>
                <Text style={s.dateWeek}>星期{weekDays[today.getDay()]} · J人高效模式</Text>
              </View>
              <View style={s.progressContainer}>
                <View style={s.progressCircle}>
                  <Text style={s.progressPercent}>{progress.percentage}%</Text>
                </View>
                <Text style={s.progressLabel}>{progress.completed}/{progress.total} 已打卡</Text>
              </View>
            </View>

            {/* ===== 总进度条 ===== */}
            <View style={s.totalProgressBar}>
              <View style={[s.totalProgressFill, { width: `${progress.percentage}%` }]} />
            </View>

            {/* ===== 时间段列表 ===== */}
            {plan.timeSlots.map((slot, slotIdx) => {
              const slotCompleted = slot.tasks.filter(t => t.completed).length;
              const slotTotal = slot.tasks.length;
              const slotDone = slotCompleted === slotTotal;

              return (
                <View key={slot.id} style={s.timeSlotCard}>
                  {/* 时间轴线 */}
                  <View style={s.timelineContainer}>
                    <View style={s.timelineDotOuter}>
                      <View style={[s.timelineDot, {
                        backgroundColor: slotDone ? '#4CAF50' : '#5B8DEF',
                      }]} />
                    </View>
                    {slotIdx < plan.timeSlots.length - 1 && (
                      <View style={[s.timelineLine, {
                        backgroundColor: slotDone ? '#C8E6C9' : '#D0D8F0',
                      }]} />
                    )}
                  </View>

                  {/* 时间标签 */}
                  <View style={s.timeSlotContent}>
                    <View style={s.timeSlotHeader}>
                      <View style={s.timeBadge}>
                        <FontAwesome6 name="clock" size={12} color="#5B8DEF" />
                        <Text style={s.timeBadgeText}>{slot.time}</Text>
                      </View>
                      <View style={[s.slotStatusBadge, {
                        backgroundColor: slotDone ? '#E8F5E9' : '#F5F7FF',
                      }]}>
                        <Text style={[s.slotStatusText, {
                          color: slotDone ? '#4CAF50' : '#5B8DEF',
                        }]}>
                          {slotDone ? '✓ 已完成' : `${slotCompleted}/${slotTotal}`}
                        </Text>
                      </View>
                    </View>

                    {/* 任务列表 */}
                    {slot.tasks.map((task) => {
                      const ps = getPriorityStyle(task.priority);
                      return (
                        <TouchableOpacity
                          key={task.id}
                          style={[s.jTaskItem, task.completed && s.jTaskItemDone]}
                          onPress={() => handleToggleTask(slot.id, task.id)}
                          activeOpacity={0.6}
                        >
                          <View style={[s.jCheckbox, {
                            backgroundColor: task.completed ? '#5B8DEF' : '#FFF',
                            borderColor: task.completed ? '#5B8DEF' : '#D0D8F0',
                          }]}>
                            {task.completed && (
                              <FontAwesome6 name="check" size={11} color="#FFF" />
                            )}
                          </View>
                          <View style={s.jTaskContent}>
                            <Text style={[s.jTaskTitle, {
                              textDecorationLine: task.completed ? 'line-through' : 'none',
                              color: task.completed ? '#A0B0C0' : '#2A3540',
                            }]}>
                              {task.title}
                            </Text>
                            {task.subject && (
                              <Text style={s.jTaskSubject}>{task.subject}</Text>
                            )}
                          </View>
                          <View style={[s.jPriorityBadge, { backgroundColor: ps.bg }]}>
                            <Text style={[s.jPriorityText, { color: ps.color }]}>
                              {ps.label}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            {/* ===== 重新生成 ===== */}
            <TouchableOpacity
              style={s.regenBtn}
              onPress={handleRegenerate}
            >
              <FontAwesome6 name="rotate" size={14} color="#5B8DEF" />
              <Text style={s.regenBtnText}>AI 重新规划</Text>
            </TouchableOpacity>

            <View style={{ height: 100 }} />
          </>
        )}
      </ScrollView>

      {/* ===== AI 生成弹窗 ===== */}
      <Modal visible={showAIWizard} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.modalContent}>
            <View style={s.modalHandle} />

            {generationStep === 'input' && (
              <>
                <View style={s.wizardHeader}>
                  <Text style={s.wizardEmoji}>🕐</Text>
                  <Text style={s.wizardTitle}>AI 生成 J 人精准计划</Text>
                  <Text style={s.wizardSubtitle}>
                    输入今日目标，生成精确到时间段的执行计划
                  </Text>
                </View>

                <TextInput
                  style={s.wizardInput}
                  placeholder="例如：今天要复习高数第三章、完成英语阅读、运动1小时"
                  placeholderTextColor="#A0B0C0"
                  value={userInput}
                  onChangeText={setUserInput}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />

                <TouchableOpacity
                  style={[s.wizardGenerateBtn, {
                    opacity: userInput.trim() ? 1 : 0.5,
                  }]}
                  onPress={handleAIGenerate}
                  disabled={!userInput.trim() || isGenerating}
                >
                  <FontAwesome6 name="wand-magic-sparkles" size={18} color="#FFF" />
                  <Text style={s.wizardGenerateBtnText}>生成精准计划</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={s.wizardCloseBtn}
                  onPress={() => setShowAIWizard(false)}
                >
                  <Text style={s.wizardCloseText}>取消</Text>
                </TouchableOpacity>
              </>
            )}

            {generationStep === 'generating' && (
              <View style={s.generatingContainer}>
                <Text style={s.generatingEmoji}>⚙️</Text>
                <ActivityIndicator size="large" color="#5B8DEF" style={{ marginVertical: 24 }} />
                <Text style={s.generatingTitle}>正在制定精确时间计划...</Text>
              </View>
            )}

            {generationStep === 'done' && (
              <View style={s.generatingContainer}>
                <Text style={s.doneEmoji}>✅</Text>
                <Text style={s.doneTitle}>计划生成完毕！</Text>
                <Text style={s.doneSubtitle}>精确时间计划已就位</Text>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// ==================== 样式 ====================

const makeStyles = (scale: number) => StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  // 导航
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E8ECF5',
  },
  navBtn: { padding: 8 },
  navCenter: { alignItems: 'center' },
  navTitle: { fontSize: Math.round(18 * scale), fontWeight: '800', color: '#4A6DB5' },
  navSubtitle: { fontSize: Math.round(11 * scale), color: '#5B8DEF', marginTop: 1 },

  // 空状态
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingTop: 80,
  },
  emptyEmoji: { fontSize: Math.round(64 * scale), marginBottom: 20 },
  emptyTitle: { fontSize: Math.round(22 * scale), fontWeight: '800', marginBottom: 10 },
  emptyDesc: { fontSize: Math.round(14 * scale), textAlign: 'center', lineHeight: 22, marginBottom: 30 },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#5B8DEF',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 20,
    shadowColor: '#5B8DEF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  generateBtnText: { color: '#FFF', fontSize: Math.round(17 * scale), fontWeight: '700' },

  // 日期
  dateCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    backgroundColor: '#F0F5FF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D8E4F8',
  },
  dateText: { fontSize: Math.round(20 * scale), fontWeight: '700', color: '#4A6DB5' },
  dateWeek: { fontSize: Math.round(12 * scale), color: '#5B8DEF', marginTop: 3 },
  progressContainer: { alignItems: 'center', gap: 4 },
  progressCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 4,
    borderColor: '#5B8DEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressPercent: { fontSize: Math.round(14 * scale), fontWeight: '800', color: '#5B8DEF' },
  progressLabel: { fontSize: Math.round(11 * scale), color: '#5B8DEF' },

  // 总进度条
  totalProgressBar: {
    height: 3,
    backgroundColor: '#E8ECF5',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 2,
    overflow: 'hidden',
  },
  totalProgressFill: {
    height: 3,
    backgroundColor: '#5B8DEF',
    borderRadius: 2,
  },

  // 时间段
  timeSlotCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 4,
  },
  timelineContainer: {
    width: 32,
    alignItems: 'center',
    paddingTop: 22,
  },
  timelineDotOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F0F5FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E0E8F8',
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    minHeight: 20,
    marginTop: 4,
  },
  timeSlotContent: {
    flex: 1,
    marginLeft: 8,
    marginBottom: 6,
  },
  timeSlotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingTop: 4,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0F5FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D8E4F8',
  },
  timeBadgeText: { fontSize: Math.round(13 * scale), fontWeight: '700', color: '#4A6DB5' },
  slotStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  slotStatusText: { fontSize: Math.round(11 * scale), fontWeight: '600' },

  // J 人任务
  jTaskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#F0F3FA',
    gap: 12,
  },
  jTaskItemDone: { opacity: 0.5, backgroundColor: '#FAFBFC' },
  jCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jTaskContent: { flex: 1 },
  jTaskTitle: { fontSize: Math.round(14 * scale), fontWeight: '600' },
  jTaskSubject: { fontSize: Math.round(11 * scale), color: '#A0B0C0', marginTop: 2 },
  jPriorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  jPriorityText: { fontSize: Math.round(10 * scale), fontWeight: '700' },

  // 重新生成
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#F0F5FF',
    gap: 8,
  },
  regenBtnText: { fontSize: Math.round(15 * scale), fontWeight: '600', color: '#5B8DEF' },

  // AI弹窗
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 40,
    minHeight: '45%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#D0D8E8',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  wizardHeader: { alignItems: 'center', paddingHorizontal: 30, marginBottom: 20 },
  wizardEmoji: { fontSize: Math.round(48 * scale), marginBottom: 12 },
  wizardTitle: { fontSize: Math.round(20 * scale), fontWeight: '800', color: '#4A6DB5', marginBottom: 6 },
  wizardSubtitle: { fontSize: Math.round(14 * scale), color: '#A0B0C0', textAlign: 'center' },
  wizardInput: {
    marginHorizontal: 20,
    backgroundColor: '#F5F8FF',
    borderRadius: 16,
    padding: 16,
    fontSize: Math.round(15 * scale),
    color: '#2A3540',
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#D8E4F8',
    lineHeight: 22,
  },
  wizardGenerateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 16,
    borderRadius: 18,
    backgroundColor: '#5B8DEF',
    gap: 10,
    shadowColor: '#5B8DEF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  wizardGenerateBtnText: { color: '#FFF', fontSize: Math.round(17 * scale), fontWeight: '700' },
  wizardCloseBtn: { alignItems: 'center', marginTop: 16, paddingVertical: 12 },
  wizardCloseText: { fontSize: Math.round(15 * scale), color: '#A0B0C0', fontWeight: '600' },

  // 生成中
  generatingContainer: { alignItems: 'center', paddingHorizontal: 30, paddingTop: 40 },
  generatingEmoji: { fontSize: Math.round(56 * scale) },
  generatingTitle: { fontSize: Math.round(18 * scale), fontWeight: '700', color: '#4A6DB5' },
  doneEmoji: { fontSize: Math.round(56 * scale) },
  doneTitle: { fontSize: Math.round(22 * scale), fontWeight: '800', color: '#4A6DB5', marginTop: 16 },
  doneSubtitle: { fontSize: Math.round(14 * scale), color: '#A0B0C0', marginTop: 6 },
});
