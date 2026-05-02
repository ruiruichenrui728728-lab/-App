import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import {
  StudyTask,
  Subject,
  DEFAULT_SUBJECTS,
  ReviewMode,
  PlanPeriod,
  PLAN_PERIOD_CONFIG,
  PLAN_PERIOD_ORDER,
  getPeriodTitle,
  isTaskInPeriod,
} from '@/types/studyTask';
import { TaskStorage } from '@/utils/taskStorage';
import { CheckInStorage } from '@/utils/checkInStorage';
import { LearningApi } from '@/utils/learningApi';
import { TaskCard } from './TaskCard';
import { TaskForm } from './TaskForm';
import { AIAgent } from './AIAgent';
import dayjs from 'dayjs';
import { Ionicons } from '@expo/vector-icons';

interface TaskItem {
  title: string;
  subject: string;
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;
  isDaily: boolean;
}

// 学习流统计数据
interface LearningStats {
  cardsToReview: number;
  questionsToReview: number;
  streakDays: number;
  totalCards: number;
  masteryRate: number;
  isCheckedIn: boolean;
  todayProgress: number;
  motivationalMessage: string;
  motivationalEmoji: string;
}

export const StudyTasksScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterSubject, setFilterSubject] = useState<string>(''); // 空字符串代表全部
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showAIAgent, setShowAIAgent] = useState(false);
  const [filterPeriod, setFilterPeriod] = useState<PlanPeriod | ''>(''); // 空字符串代表全部周期
  const [showPeriodModal, setShowPeriodModal] = useState(false);

  // 学习流数据
  const [learningStats, setLearningStats] = useState<LearningStats>({
    cardsToReview: 0,
    questionsToReview: 0,
    streakDays: 0,
    totalCards: 0,
    masteryRate: 0,
    isCheckedIn: false,
    todayProgress: 0,
    motivationalMessage: '坚持学习，成就更好的自己！',
    motivationalEmoji: '📚',
  });
  const [learningStatsLoading, setLearningStatsLoading] = useState(true);

  // 加载任务和科目
  const loadTasks = async () => {
    const loadedTasks = await TaskStorage.getTasks();
    setTasks(loadedTasks);
  };

  const loadSubjects = async () => {
    const loadedSubjects = await TaskStorage.getSubjects();
    setSubjects(loadedSubjects);
  };

  // 加载学习流数据
  const loadLearningStats = async () => {
    try {
      const overview = await LearningApi.getOverview();
      if (overview) {
        const totalToday = overview.cards_to_review_today + overview.questions_to_review_today;
        const completedToday = overview.today_check_in
          ? overview.today_check_in.cards_reviewed + overview.today_check_in.questions_solved
          : 0;
        const progress = totalToday > 0
          ? Math.round((completedToday / totalToday) * 100)
          : (overview.today_check_in ? 100 : 0);

        // 解析激励语
        let emoji = '📚';
        let message = overview.motivational_message || '坚持学习，成就更好的自己！';
        if (overview.motivational_message) {
          const parts = overview.motivational_message.split(' ');
          if (parts.length >= 2) {
            emoji = parts[0];
            message = parts.slice(1).join(' ');
          }
        }

        setLearningStats({
          cardsToReview: overview.cards_to_review_today,
          questionsToReview: overview.questions_to_review_today,
          streakDays: overview.streak_days,
          totalCards: overview.total_cards,
          masteryRate: overview.mastery_rate,
          isCheckedIn: !!overview.today_check_in,
          todayProgress: progress,
          motivationalMessage: message,
          motivationalEmoji: emoji,
        });
      }
    } catch (error) {
      console.error('获取学习数据失败:', error);
    } finally {
      setLearningStatsLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    loadSubjects();
    loadLearningStats();
  }, []);

  // 按周期分组任务
  const periodTasks = useMemo(() => {
    // 初始化每个周期的数据
    const result: Record<PlanPeriod, { pending: StudyTask[]; completed: StudyTask[] }> = {
      daily: { pending: [], completed: [] },
      weekly: { pending: [], completed: [] },
      monthly: { pending: [], completed: [] },
      yearly: { pending: [], completed: [] },
    };

    tasks.forEach((task) => {
      // 根据学科筛选
      if (filterSubject && task.subject !== filterSubject) {
        return;
      }

      const period = task.planPeriod || 'daily';
      
      // 根据周期筛选
      if (filterPeriod && period !== filterPeriod) {
        return;
      }
      
      if (task.status === 'completed') {
        // 已完成任务
        if (isTaskInPeriod(task, period, new Date())) {
          result[period].completed.push(task);
        }
      } else {
        // 未完成任务（检查是否在当前周期内）
        if (isTaskInPeriod(task, period, new Date())) {
          result[period].pending.push(task);
        }
      }
    });

    // 对每个周期的任务进行排序
    Object.keys(result).forEach((period) => {
      const p = period as PlanPeriod;
      result[p].pending.sort((a, b) => {
        if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
        if (b.status === 'in_progress' && a.status !== 'in_progress') return 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      result[p].completed.sort((a, b) => {
        return new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime();
      });
    });

    return result;
  }, [tasks, filterSubject, filterPeriod]);

  // 处理任务状态变更
  const handleStatusChange = async (
    taskId: string,
    status: StudyTask['status'],
    studyContent?: string
  ) => {
    await TaskStorage.updateTaskStatus(taskId, status, studyContent);
    
    // 如果任务完成，自动同步打卡记录
    if (status === 'completed') {
      const { isFirstCheckIn, consecutiveDays } = await CheckInStorage.syncCheckInWithTasks([taskId]);
      
      // 显示连续打卡鼓励
      if (consecutiveDays > 0) {
        let message = '';
        if (consecutiveDays === 1) {
          message = '太棒了！坚持就是胜利，明天继续加油！';
        } else if (consecutiveDays < 7) {
          message = `已经连续 ${consecutiveDays} 天打卡！继续保持！`;
        } else if (consecutiveDays < 30) {
          message = `太厉害了！连续 ${consecutiveDays} 天学习达人！`;
        } else {
          message = `难以置信！连续 ${consecutiveDays} 天！你是真正的学霸！`;
        }
        Alert.alert(
          consecutiveDays > 1 ? '🎉 连续打卡成功！' : '✅ 打卡成功！',
          message
        );
      }
    }
    
    loadTasks();
  };

  // 处理直接删除
  const handleDirectDelete = async (taskId: string) => {
    await TaskStorage.deleteTask(taskId);
    loadTasks();
  };

  // 处理添加任务
  const handleAddTask = async (taskData: {
    title: string;
    subject: string;
    difficulty: StudyTask['difficulty'];
    estimatedTime: number;
    isDaily: boolean;
    studyContent?: string;
    reviewMode: ReviewMode;
    customReviewCycles?: number[];
    planPeriod: PlanPeriod;
    dueDate?: Date;
  }) => {
    await TaskStorage.addTask(taskData);
    loadTasks();
  };

  // 处理 AI 生成的任务
  const handleAIGeneratedTasks = async (generatedTasks: TaskItem[]) => {
    try {
      let addedCount = 0;
      
      for (const task of generatedTasks) {
        await TaskStorage.addTask({
          title: task.title,
          subject: task.subject,
          difficulty: task.difficulty,
          estimatedTime: task.estimatedTime,
          isDaily: task.isDaily,
          reviewMode: 'ebbinghaus',
          planPeriod: 'daily',
        });
        addedCount++;
      }
      
      Alert.alert(
        '✨ 添加成功！',
        `已添加 ${addedCount} 个待办事项到清单中`,
        [{ text: '好的', onPress: () => loadTasks() }]
      );
    } catch (error) {
      console.error('Failed to add AI tasks:', error);
      Alert.alert('添加失败', '添加任务时出现错误，请重试');
    }
  };

  // 科目选项（从动态加载的科目列表获取）
  const subjectOptions = [
    { label: '全部学科', value: '' },
    ...subjects.map((s) => ({ label: s.name, value: s.name })),
  ];

  // 周期选项
  const periodOptions = [
    { label: '全部计划', value: '' },
    { label: '日计划', value: 'daily' },
    { label: '周计划', value: 'weekly' },
    { label: '月计划', value: 'monthly' },
    { label: '年计划', value: 'yearly' },
  ];

  // 获取当前选中的学科名称
  const selectedSubjectName = subjectOptions.find((s) => s.value === filterSubject)?.label || '全部学科';
  
  // 获取当前选中的周期名称
  const selectedPeriodName = periodOptions.find((p) => p.value === filterPeriod)?.label || '全部计划';

  // 渲染空状态
  const renderEmptyState = (message: string) => (
    <View style={styles.emptyState}>
      <ThemedText style={styles.emptyIcon}>📋</ThemedText>
      <ThemedText style={styles.emptyTitle}>{message}</ThemedText>
    </View>
  );

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.titleBar}>
        <ThemedText style={styles.title}>{t('study.title')}</ThemedText>
        <View style={styles.filterRow}>
          {/* 周期筛选按钮 */}
          <TouchableOpacity
            style={[styles.filterButton, { backgroundColor: theme.cardBackground }]}
            onPress={() => setShowPeriodModal(true)}
          >
            <ThemedText style={styles.filterButtonText}>{selectedPeriodName}</ThemedText>
            <ThemedText style={styles.filterIcon}>▼</ThemedText>
          </TouchableOpacity>
          {/* 学科筛选按钮 */}
          <TouchableOpacity
            style={[styles.filterButton, { backgroundColor: theme.cardBackground }]}
            onPress={() => setShowFilterModal(true)}
          >
            <ThemedText style={styles.filterButtonText}>{selectedSubjectName}</ThemedText>
            <ThemedText style={styles.filterIcon}>▼</ThemedText>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={loadLearningStats} />
        }
      >
        {/* 学习流数据区域 */}
        {!learningStatsLoading && (
          <View style={styles.learningFlowSection}>
            {/* 激励语 */}
            <View style={[styles.motivationCard, { backgroundColor: theme.primary + '15' }]}>
              <ThemedText style={styles.motivationEmoji}>{learningStats.motivationalEmoji}</ThemedText>
              <ThemedText style={styles.motivationText}>{learningStats.motivationalMessage}</ThemedText>
            </View>

            {/* 今日任务数据 */}
            <View style={styles.learningStatsRow}>
              <TouchableOpacity
                style={[styles.learningStatCard, { backgroundColor: theme.cardBackground }]}
                onPress={() => router.push('/learning-flow/cards/review')}
              >
                <View style={[styles.statIcon, { backgroundColor: '#FF6B6B20' }]}>
                  <Ionicons name="document-text" size={20} color="#FF6B6B" />
                </View>
                <ThemedText style={styles.statNumber}>{learningStats.cardsToReview}</ThemedText>
                <ThemedText style={styles.statLabel}>待复习卡片</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.learningStatCard, { backgroundColor: theme.cardBackground }]}
                onPress={() => router.push('/learning-flow/wrong-questions')}
              >
                <View style={[styles.statIcon, { backgroundColor: '#4ECDC420' }]}>
                  <Ionicons name="close-circle" size={20} color="#4ECDC4" />
                </View>
                <ThemedText style={styles.statNumber}>{learningStats.questionsToReview}</ThemedText>
                <ThemedText style={styles.statLabel}>待复习错题</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.learningStatCard, { backgroundColor: theme.cardBackground }]}
                onPress={() => router.push('/learning-flow/check-in')}
              >
                <View style={[styles.statIcon, { backgroundColor: '#FFE66D20' }]}>
                  <Ionicons name="flame" size={20} color="#FFE66D" />
                </View>
                <ThemedText style={styles.statNumber}>{learningStats.streakDays}</ThemedText>
                <ThemedText style={styles.statLabel}>连续天数</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.learningStatCard, { backgroundColor: theme.cardBackground }]}
                onPress={() => router.push('/learning-flow/cards')}
              >
                <View style={[styles.statIcon, { backgroundColor: '#6BCB7720' }]}>
                  <Ionicons name="trophy" size={20} color="#6BCB77" />
                </View>
                <ThemedText style={styles.statNumber}>{learningStats.masteryRate}%</ThemedText>
                <ThemedText style={styles.statLabel}>掌握率</ThemedText>
              </TouchableOpacity>
            </View>

            {/* 今日进度条 */}
            <View style={[styles.progressCard, { backgroundColor: theme.cardBackground }]}>
              <View style={styles.progressHeader}>
                <ThemedText style={styles.progressTitle}>今日进度</ThemedText>
                <ThemedText style={[styles.progressPercent, { color: theme.primary }]}>
                  {learningStats.todayProgress}%
                </ThemedText>
              </View>
              <View style={[styles.progressBar, { backgroundColor: theme.border }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${learningStats.todayProgress}%`,
                      backgroundColor: theme.primary
                    }
                  ]}
                />
              </View>
            </View>

            {/* 快速入口按钮 */}
            <View style={styles.quickActionsRow}>
              <TouchableOpacity
                style={[styles.quickAction, { backgroundColor: '#9B59B620' }]}
                onPress={() => router.push('/learning-flow/notes')}
              >
                <Ionicons name="pencil" size={22} color="#9B59B6" />
                <ThemedText style={styles.quickActionText}>记笔记</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickAction, { backgroundColor: '#3498DB20' }]}
                onPress={() => router.push('/learning-flow/cards')}
              >
                <Ionicons name="albums" size={22} color="#3498DB" />
                <ThemedText style={styles.quickActionText}>知识卡片</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickAction, { backgroundColor: '#E74C3C20' }]}
                onPress={() => router.push('/learning-flow/wrong-questions')}
              >
                <Ionicons name="alert-circle" size={22} color="#E74C3C" />
                <ThemedText style={styles.quickActionText}>错题本</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickAction, { backgroundColor: '#2ECC7120' }]}
                onPress={() => router.push('/learning-flow/check-in')}
              >
                <Ionicons name="calendar" size={22} color="#2ECC71" />
                <ThemedText style={styles.quickActionText}>打卡记录</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 加载状态 */}
        {learningStatsLoading && (
          <View style={styles.learningStatsLoading}>
            <ActivityIndicator size="small" color={theme.primary} />
            <ThemedText style={styles.loadingText}>加载学习数据...</ThemedText>
          </View>
        )}

        {/* 分隔线 */}
        {!learningStatsLoading && (
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
        )}

        {/* 按周期分组显示任务 */}
        {PLAN_PERIOD_ORDER.map((period) => {
          const config = PLAN_PERIOD_CONFIG[period];
          const periodData = periodTasks[period];
          const totalPending = periodData.pending.length;
          const totalCompleted = periodData.completed.length;
          
          // 如果当前周期没有任何任务，跳过显示
          if (totalPending === 0 && totalCompleted === 0) {
            return null;
          }
          
          return (
            <View key={period} style={styles.periodSection}>
              {/* 周期标题 */}
              <View style={styles.periodHeader}>
                <View style={[styles.periodBadge, { backgroundColor: config.color + '20' }]}>
                  <ThemedText style={[styles.periodIcon, { color: config.color }]}>
                    {config.icon}
                  </ThemedText>
                </View>
                <ThemedText style={[styles.periodTitle, { color: config.color }]}>
                  {getPeriodTitle(period)}
                </ThemedText>
              </View>

              {/* TO DO 和 DONE 并排显示 */}
              <View style={styles.taskColumnsContainer}>
                {/* TO DO 列 */}
                <View style={[styles.taskColumn, { backgroundColor: config.color + '08' }]}>
                  <View style={[styles.columnHeader, { backgroundColor: config.color + '20' }]}>
                    <ThemedText style={[styles.columnTitle, { color: config.color }]}>
                      TO DO {totalPending > 0 && `(${totalPending})`}
                    </ThemedText>
                  </View>
                  <View style={styles.columnContent}>
                    {totalPending > 0 ? (
                      periodData.pending.map((item) => (
                        <TaskCard
                          key={item.id}
                          task={item}
                          onStatusChange={(status) => handleStatusChange(item.id, status)}
                        />
                      ))
                    ) : (
                      <View style={styles.columnEmpty}>
                        <ThemedText style={[styles.columnEmptyText, { color: config.color }]}>
                          ✓ 全部完成
                        </ThemedText>
                      </View>
                    )}
                  </View>
                </View>

                {/* DONE 列 */}
                <View style={[styles.taskColumn, { backgroundColor: '#00b89408' }]}>
                  <View style={[styles.columnHeader, { backgroundColor: '#00b89420' }]}>
                    <ThemedText style={[styles.columnTitle, { color: '#00b894' }]}>
                      DONE {totalCompleted > 0 && `(${totalCompleted})`}
                    </ThemedText>
                  </View>
                  <View style={styles.columnContent}>
                    {totalCompleted > 0 ? (
                      periodData.completed.map((item) => (
                        <TaskCard
                          key={item.id}
                          task={item}
                          onStatusChange={(status) => handleStatusChange(item.id, status)}
                        />
                      ))
                    ) : (
                      <View style={styles.columnEmpty}>
                        <ThemedText style={[styles.columnEmptyText, { color: '#00b894' }]}>
                          暂无完成
                        </ThemedText>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>
          );
        })}

        {/* 全局空状态 */}
        {PLAN_PERIOD_ORDER.every((p) => periodTasks[p].pending.length === 0 && periodTasks[p].completed.length === 0) && (
          <View style={styles.globalEmptyState}>
            <ThemedText style={styles.globalEmptyIcon}>📝</ThemedText>
            <ThemedText style={styles.globalEmptyTitle}>还没有学习计划</ThemedText>
            <ThemedText style={styles.globalEmptySubtitle}>
              点击下方 + 按钮添加任务，或使用 AI 助手生成计划
            </ThemedText>
          </View>
        )}
      </ScrollView>

      {/* 底部操作按钮组 */}
      <View style={[styles.bottomActions, { paddingBottom: insets.bottom > 0 ? 0 : 20 }]}>
        {/* 左侧 AI 按钮组 */}
        <View style={styles.aiButtonsGroup}>
          {/* AI 自建构学习助手按钮 */}
          <TouchableOpacity
            style={[styles.aiBuilderButton, { backgroundColor: '#6c5ce7' }]}
            onPress={() => router.push('/ai-builder')}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.aiBuilderButtonText}>🧠 AI 建构</ThemedText>
          </TouchableOpacity>

          {/* AI 问答助手按钮 - 轮廓样式区分 */}
          <TouchableOpacity
            style={[styles.aiHelperButton, { borderColor: '#6c5ce7', borderWidth: 2 }]}
            onPress={() => setShowAIAgent(true)}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.aiHelperButtonText}>🤖 AI 问答</ThemedText>
          </TouchableOpacity>
        </View>

        {/* 右侧添加按钮 */}
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.primary }]}
          onPress={() => setShowAddModal(true)}
          activeOpacity={0.8}
        >
          <ThemedText style={styles.fabText}>+</ThemedText>
        </TouchableOpacity>
      </View>

      {/* 添加任务弹窗 */}
      <TaskForm
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddTask}
        onSubjectsChange={loadSubjects}
      />

      {/* AI 助手弹窗 */}
      <AIAgent
        visible={showAIAgent}
        onClose={() => setShowAIAgent(false)}
        onTasksGenerated={handleAIGeneratedTasks}
      />

      {/* 学科筛选弹窗 */}
      <Modal
        visible={showFilterModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowFilterModal(false)}
        >
          <View style={[styles.pickerModal, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.pickerTitle}>选择学科</ThemedText>
            <FlatList
              data={subjectOptions}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.pickerItem,
                    filterSubject === item.value && { backgroundColor: theme.primary + '20' },
                  ]}
                  onPress={() => {
                    setFilterSubject(item.value);
                    setShowFilterModal(false);
                  }}
                >
                  <ThemedText
                    style={[
                      styles.pickerItemText,
                      filterSubject === item.value && { color: theme.primary },
                    ]}
                  >
                    {item.label}
                  </ThemedText>
                  {filterSubject === item.value && (
                    <ThemedText style={[styles.checkMark, { color: theme.primary }]}>✓</ThemedText>
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 周期筛选弹窗 */}
      <Modal
        visible={showPeriodModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPeriodModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPeriodModal(false)}
        >
          <View style={[styles.pickerModal, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.pickerTitle}>选择计划周期</ThemedText>
            <FlatList
              data={periodOptions}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.pickerItem,
                    filterPeriod === item.value && { backgroundColor: theme.primary + '20' },
                  ]}
                  onPress={() => {
                    setFilterPeriod(item.value as PlanPeriod | '');
                    setShowPeriodModal(false);
                  }}
                >
                  <ThemedText
                    style={[
                      styles.pickerItemText,
                      filterPeriod === item.value && { color: theme.primary },
                    ]}
                  >
                    {item.label}
                  </ThemedText>
                  {filterPeriod === item.value && (
                    <ThemedText style={[styles.checkMark, { color: theme.primary }]}>✓</ThemedText>
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  titleBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  filterButtonText: {
    fontSize: 14,
  },
  filterIcon: {
    fontSize: 10,
    opacity: 0.6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 140, // 增加底部间距，确保不会被底部按钮覆盖
  },
  section: {
    marginBottom: 24,
  },
  // 学习流样式
  learningFlowSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  motivationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  motivationEmoji: {
    fontSize: 32,
    marginRight: 12,
  },
  motivationText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
  },
  learningStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  learningStatCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 11,
    opacity: 0.6,
    marginTop: 2,
    textAlign: 'center',
  },
  progressCard: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  progressPercent: {
    fontSize: 14,
    fontWeight: '700',
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 6,
  },
  quickActionText: {
    fontSize: 13,
    fontWeight: '500',
  },
  learningStatsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    opacity: 0.6,
  },
  divider: {
    height: 1,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  // 周期分组样式
  periodSection: {
    marginBottom: 24,
  },
  periodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  periodBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodIcon: {
    fontSize: 18,
  },
  periodTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  periodCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 'auto',
  },
  periodCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  // 双栏布局样式
  taskColumnsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    gap: 12,
  },
  taskColumn: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    minHeight: 150,
  },
  columnHeader: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  columnTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  columnContent: {
    padding: 8,
  },
  columnEmpty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  columnEmptyText: {
    fontSize: 13,
    opacity: 0.7,
  },
  completedSection: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  completedLabel: {
    fontSize: 13,
    fontWeight: '500',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  // 全局空状态
  globalEmptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  globalEmptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  globalEmptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  globalEmptySubtitle: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  sectionBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionBadgeText: {
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  sectionCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sectionCount: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptySection: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptySectionText: {
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    opacity: 0.7,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    marginLeft: 12,
  },
  fabText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: '300',
  },
  bottomActions: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiButtonsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiBuilderButton: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 28,
    shadowColor: '#6c5ce7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  aiBuilderButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  aiHelperButton: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 28,
    backgroundColor: 'transparent',
  },
  aiHelperButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6c5ce7',
  },
  aiButton: {
    display: 'none', // 隐藏旧按钮
  },
  aiButtonText: {
    display: 'none',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerModal: {
    width: '80%',
    maxHeight: '60%',
    borderRadius: 16,
    padding: 20,
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  pickerItemText: {
    fontSize: 16,
  },
  checkMark: {
    fontSize: 16,
    fontWeight: '600',
  },
});
