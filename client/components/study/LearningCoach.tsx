/**
 * 全链路AI教练组件
 * 贯穿学习全流程：制定计划 → 监督学习 → 复盘建议
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Text,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import {
  DailyLearningStatus,
  LearningPhase,
  PersonalizedPlan,
  ReflectionReport,
  SmartReminder,
  LearningInsight,
  generatePersonalizedPlan,
  generateReflectionReport,
  generateSmartReminder,
  generateLearningInsights,
  assessLearningHealth,
  suggestNextAction,
} from '@/utils/aiAgent';
import { LearningApi, CheckInApi } from '@/utils/learningApi';
import { useGuestMode } from '@/contexts/GuestModeContext';

interface LearningCoachProps {
  visible: boolean;
  onClose: () => void;
}

// AI教练状态
type CoachView = 'overview' | 'plan' | 'reflection' | 'insights';

export const LearningCoach: React.FC<LearningCoachProps> = ({
  visible,
  onClose,
}) => {
  const router = useRouter();
  const { theme } = useTheme();
  const { isLoggedIn } = useGuestMode();
  const [currentView, setCurrentView] = useState<CoachView>('overview');
  const [loading, setLoading] = useState(true);

  // 学习数据
  const [todayStatus, setTodayStatus] = useState<DailyLearningStatus>({
    date: new Date().toISOString().split('T')[0],
    notesCreated: 0,
    cardsReviewed: 0,
    cardsMastered: 0,
    timeSpent: 0,
    streakDays: 0,
    tasksCompleted: 0,
    tasksTotal: 0,
  });
  const [dueCardsCount, setDueCardsCount] = useState(0);
  const [recentNotesCount, setRecentNotesCount] = useState(0);
  const [recentStatuses, setRecentStatuses] = useState<DailyLearningStatus[]>([]);

  // AI生成的内容
  const [personalizedPlan, setPersonalizedPlan] = useState<PersonalizedPlan | null>(null);
  const [reflectionReport, setReflectionReport] = useState<ReflectionReport | null>(null);
  const [smartReminder, setSmartReminder] = useState<SmartReminder | null>(null);
  const [learningInsights, setLearningInsights] = useState<LearningInsight[]>([]);
  const [healthStatus, setHealthStatus] = useState<ReturnType<typeof assessLearningHealth>>({
    score: 70,
    status: 'good',
    message: '学习状态良好',
  });

  // 当前学习阶段
  const [currentPhase, setCurrentPhase] = useState<LearningPhase>('studying');

  // 获取学习数据
  const fetchLearningData = useCallback(async () => {
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);

      // 获取今日打卡状态
      const todayCheckIn = await CheckInApi.getTodayStatus().catch(() => null);

      // 获取学习概览
      const overview = await LearningApi.getOverview().catch(() => null);

      // 获取本周统计
      const weeklyStats = await LearningApi.getWeeklyStats().catch(() => null);

      // 计算今日状态
      const today = new Date().toISOString().split('T')[0];
      const dailyData = weeklyStats?.daily_data || [];
      const todayData = dailyData.find((d) => d.date === today);

      const status: DailyLearningStatus = {
        date: today,
        notesCreated: todayData?.notes_created || todayCheckIn?.notes_count || 0,
        cardsReviewed: todayData?.cards_reviewed || todayCheckIn?.cards_reviewed || 0,
        cardsMastered: todayData?.new_cards || todayCheckIn?.new_cards_added || 0,
        timeSpent: todayData?.time_spent || todayCheckIn?.time_spent || 0,
        streakDays: todayData?.streak_days || overview?.streak_days || 0,
        tasksCompleted: todayData
          ? Math.round((todayData.cards_reviewed + todayData.questions_solved) / 5)
          : 0,
        tasksTotal: overview?.cards_to_review_today
          ? Math.ceil(overview.cards_to_review_today / 5) + 2
          : 5,
      };

      setTodayStatus(status);
      setDueCardsCount(overview?.cards_to_review_today || 0);
      setRecentNotesCount(overview?.total_cards || 0);

      // 构建最近状态历史
      const statuses: DailyLearningStatus[] = dailyData
        .slice(-7)
        .map((d) => ({
          date: d.date,
          notesCreated: d.notes_created,
          cardsReviewed: d.cards_reviewed,
          cardsMastered: d.new_cards,
          timeSpent: d.time_spent,
          streakDays: d.streak_days,
          tasksCompleted: Math.round((d.cards_reviewed + d.questions_solved) / 5),
          tasksTotal: 5,
        }));
      setRecentStatuses(statuses.length > 0 ? statuses : [status]);

      // 生成AI内容
      const plan = generatePersonalizedPlan(status, overview?.total_cards || 0, overview?.cards_to_review_today || 0, status.streakDays);
      setPersonalizedPlan(plan);

      const insights = generateLearningInsights(statuses, status.streakDays);
      setLearningInsights(insights);

      const health = assessLearningHealth(
        overview?.total_cards || 0,
        overview?.total_cards || 0,
        overview?.cards_to_review_today || 0,
        status.streakDays,
        status.cardsReviewed
      );
      setHealthStatus(health);

      const reminder = generateSmartReminder('studying', status, (overview?.cards_to_review_today || 0) > 0);
      setSmartReminder(reminder);

    } catch (error) {
      console.error('获取学习数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      fetchLearningData();
    }
  }, [visible, fetchLearningData]);

  // 生成复盘报告
  const generateReflection = useCallback(() => {
    const report = generateReflectionReport(todayStatus);
    setReflectionReport(report);
    setCurrentView('reflection');
  }, [todayStatus]);

  // 获取健康度颜色
  const getHealthColor = (status: string) => {
    switch (status) {
      case 'excellent':
        return '#00b894';
      case 'good':
        return '#4ECDC4';
      case 'warning':
        return '#fdcb6e';
      case 'danger':
        return '#e74c3c';
      default:
        return theme.primary;
    }
  };

  // 获取阶段图标
  const getPhaseIcon = (phase: LearningPhase) => {
    switch (phase) {
      case 'planning':
        return '📋';
      case 'studying':
        return '📚';
      case 'reviewing':
        return '🔄';
      case 'reflecting':
        return '🤔';
    }
  };

  // 渲染概览视图
  const renderOverview = () => (
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* 健康度卡片 */}
      <View style={[styles.healthCard, { backgroundColor: getHealthColor(healthStatus.status) + '15' }]}>
        <View style={styles.healthHeader}>
          <Text style={styles.healthIcon}>🏥</Text>
          <ThemedText style={styles.healthTitle}>学习健康度</ThemedText>
        </View>
        <View style={styles.healthScore}>
          <Text style={[styles.healthScoreText, { color: getHealthColor(healthStatus.status) }]}>
            {healthStatus.score}
          </Text>
          <Text style={styles.healthMax}>/100</Text>
        </View>
        <ThemedText style={[styles.healthMessage, { color: getHealthColor(healthStatus.status) }]}>
          {healthStatus.message}
        </ThemedText>
      </View>

      {/* 今日进度 */}
      <View style={[styles.progressCard, { backgroundColor: theme.cardBackground }]}>
        <ThemedText style={styles.sectionTitle}>📊 今日进度</ThemedText>
        <View style={styles.progressStats}>
          <View style={styles.progressStat}>
            <Text style={styles.progressNumber}>{todayStatus.cardsReviewed}</Text>
            <Text style={styles.progressLabel}>复习卡片</Text>
          </View>
          <View style={styles.progressStat}>
            <Text style={styles.progressNumber}>{todayStatus.notesCreated}</Text>
            <Text style={styles.progressLabel}>新笔记</Text>
          </View>
          <View style={styles.progressStat}>
            <Text style={styles.progressNumber}>{todayStatus.streakDays}</Text>
            <Text style={styles.progressLabel}>连续天数</Text>
          </View>
          <View style={styles.progressStat}>
            <Text style={styles.progressNumber}>{dueCardsCount}</Text>
            <Text style={styles.progressLabel}>待复习</Text>
          </View>
        </View>
      </View>

      {/* 智能提醒 */}
      {smartReminder && (
        <TouchableOpacity
          style={[styles.reminderCard, { backgroundColor: theme.cardBackground }]}
          onPress={() => {
            if (smartReminder.actionRoute) {
              router.push(smartReminder.actionRoute);
              onClose();
            }
          }}
        >
          <View style={styles.reminderHeader}>
            <Text style={styles.reminderIcon}>
              {smartReminder.type === 'study' ? '📝' : smartReminder.type === 'review' ? '⏰' : smartReminder.type === 'motivation' ? '💪' : '🌙'}
            </Text>
            <ThemedText style={styles.reminderTitle}>{smartReminder.title}</ThemedText>
          </View>
          <ThemedText style={styles.reminderMessage}>{smartReminder.message}</ThemedText>
          {smartReminder.actionRoute && (
            <View style={styles.reminderAction}>
              <ThemedText style={[styles.reminderActionText, { color: theme.primary }]}>
                {smartReminder.actionLabel} →
              </ThemedText>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* 快速操作 */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
          onPress={() => setCurrentView('plan')}
        >
          <Text style={styles.quickActionIcon}>📋</Text>
          <ThemedText style={styles.quickActionText}>今日计划</ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
          onPress={generateReflection}
        >
          <Text style={styles.quickActionIcon}>🤔</Text>
          <ThemedText style={styles.quickActionText}>生成复盘</ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
          onPress={() => setCurrentView('insights')}
        >
          <Text style={styles.quickActionIcon}>💡</Text>
          <ThemedText style={styles.quickActionText}>学习洞察</ThemedText>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  // 渲染计划视图
  const renderPlan = () => (
    <ScrollView showsVerticalScrollIndicator={false}>
      {personalizedPlan && (
        <>
          {/* 今日重点 */}
          <View style={[styles.planHeader, { backgroundColor: theme.primary + '15' }]}>
            <Text style={styles.planDate}>{personalizedPlan.date}</Text>
            <ThemedText style={styles.planFocus}>今日重点：{personalizedPlan.focus}</ThemedText>
            <ThemedText style={styles.planMotivational}>{personalizedPlan.motivationalMessage}</ThemedText>
          </View>

          {/* 任务列表 */}
          <View style={styles.tasksSection}>
            <ThemedText style={styles.sectionTitle}>📋 推荐任务</ThemedText>
            {personalizedPlan.tasks.map((task, index) => (
              <View
                key={task.id}
                style={[styles.taskCard, { backgroundColor: theme.cardBackground }]}
              >
                <View style={styles.taskHeader}>
                  <View style={[
                    styles.taskPriority,
                    {
                      backgroundColor:
                        task.priority === 'high'
                          ? '#e74c3c20'
                          : task.priority === 'medium'
                          ? '#fdcb6e20'
                          : '#4ECDC420',
                    },
                  ]}>
                    <Text style={styles.taskPriorityText}>
                      {task.priority === 'high' ? '🔴 高' : task.priority === 'medium' ? '🟡 中' : '🟢 低'}
                    </Text>
                  </View>
                  <Text style={styles.taskTypeIcon}>
                    {task.type === 'review' ? '🔄' : task.type === 'learn' ? '📚' : task.type === 'practice' ? '✍️' : '🤔'}
                  </Text>
                </View>
                <ThemedText style={styles.taskTitle}>{task.title}</ThemedText>
                <ThemedText style={styles.taskReason}>{task.reason}</ThemedText>
                <View style={styles.taskMeta}>
                  <Text style={styles.taskTime}>⏱ {task.estimatedMinutes}分钟</Text>
                </View>
              </View>
            ))}
          </View>

          {/* 学习小贴士 */}
          <View style={styles.tipsSection}>
            <ThemedText style={styles.sectionTitle}>💡 学习小贴士</ThemedText>
            {personalizedPlan.tips.map((tip, index) => (
              <View key={index} style={[styles.tipCard, { backgroundColor: theme.cardBackground }]}>
                <Text style={styles.tipNumber}>{index + 1}</Text>
                <ThemedText style={styles.tipText}>{tip}</ThemedText>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );

  // 渲染复盘视图
  const renderReflection = () => (
    <ScrollView showsVerticalScrollIndicator={false}>
      {reflectionReport && (
        <>
          {/* 复盘头部 */}
          <View style={[styles.reflectionHeader, { backgroundColor: theme.primary + '15' }]}>
            <Text style={styles.reflectionDate}>{reflectionReport.date}</Text>
            <ThemedText style={styles.reflectionTitle}>📝 今日复盘</ThemedText>
          </View>

          {/* 总结 */}
          <View style={[styles.summaryCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.summaryText}>{reflectionReport.summary}</ThemedText>
          </View>

          {/* 成就 */}
          <View style={styles.achievementsSection}>
            <ThemedText style={styles.sectionTitle}>🎉 今日成就</ThemedText>
            {reflectionReport.achievements.map((achievement, index) => (
              <View key={index} style={[styles.achievementCard, { backgroundColor: '#00b89415' }]}>
                <Text style={styles.achievementIcon}>✨</Text>
                <ThemedText style={styles.achievementText}>{achievement}</ThemedText>
              </View>
            ))}
          </View>

          {/* 改进点 */}
          <View style={styles.improvementsSection}>
            <ThemedText style={styles.sectionTitle}>📈 改进建议</ThemedText>
            {reflectionReport.improvements.map((improvement, index) => (
              <View key={index} style={[styles.improvementCard, { backgroundColor: '#fdcb6e15' }]}>
                <Text style={styles.improvementIcon}>💪</Text>
                <ThemedText style={styles.improvementText}>{improvement}</ThemedText>
              </View>
            ))}
          </View>

          {/* 明日重点 */}
          <View style={[styles.tomorrowCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.tomorrowLabel}>🎯 明日重点</ThemedText>
            <ThemedText style={styles.tomorrowText}>{reflectionReport.tomorrowFocus}</ThemedText>
          </View>

          {/* 鼓励消息 */}
          <View style={[styles.encourageCard, { backgroundColor: theme.primary + '15' }]}>
            <ThemedText style={styles.encourageText}>{reflectionReport.encouragingMessage}</ThemedText>
          </View>
        </>
      )}
    </ScrollView>
  );

  // 渲染洞察视图
  const renderInsights = () => (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.insightsSection}>
        <ThemedText style={styles.sectionTitle}>💡 学习洞察</ThemedText>
        {learningInsights.map((insight, index) => (
          <View
            key={index}
            style={[
              styles.insightCard,
              {
                backgroundColor: theme.cardBackground,
                borderLeftColor:
                  insight.type === 'strength'
                    ? '#00b894'
                    : insight.type === 'weakness'
                    ? '#e74c3c'
                    : insight.type === 'pattern'
                    ? '#6c5ce7'
                    : theme.primary,
              },
            ]}
          >
            <View style={styles.insightHeader}>
              <Text style={styles.insightIcon}>
                {insight.type === 'strength'
                  ? '💪'
                  : insight.type === 'weakness'
                  ? '📉'
                  : insight.type === 'pattern'
                  ? '📊'
                  : '💡'}
              </Text>
              <ThemedText style={styles.insightTitle}>{insight.title}</ThemedText>
            </View>
            <ThemedText style={styles.insightDescription}>{insight.description}</ThemedText>
            <ThemedText style={styles.insightEvidence}>证据：{insight.evidence}</ThemedText>
            <View style={styles.insightSteps}>
              <ThemedText style={styles.insightStepsLabel}>可执行步骤：</ThemedText>
              {insight.actionableSteps.map((step, stepIndex) => (
                <View key={stepIndex} style={styles.insightStep}>
                  <Text style={styles.insightStepNumber}>{stepIndex + 1}.</Text>
                  <ThemedText style={styles.insightStepText}>{step}</ThemedText>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  if (loading) {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <ActivityIndicator size="large" color={theme.primary} />
            <ThemedText style={styles.loadingText}>AI 教练正在分析你的学习数据...</ThemedText>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <Text style={styles.coachIcon}>🤖</Text>
              <ThemedText style={styles.title}>AI 学习教练</ThemedText>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <FontAwesome6 name="xmark" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* 导航标签 */}
          <View style={styles.tabs}>
            {[
              { key: 'overview', label: '概览', icon: '📊' },
              { key: 'plan', label: '计划', icon: '📋' },
              { key: 'reflection', label: '复盘', icon: '🤔' },
              { key: 'insights', label: '洞察', icon: '💡' },
            ].map((tab) => (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.tab,
                  currentView === tab.key && { backgroundColor: theme.primary + '20' },
                ]}
                onPress={() => setCurrentView(tab.key as CoachView)}
              >
                <Text style={styles.tabIcon}>{tab.icon}</Text>
                <ThemedText
                  style={[
                    styles.tabLabel,
                    currentView === tab.key && { color: theme.primary },
                  ]}
                >
                  {tab.label}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>

          {/* 内容区域 */}
          <View style={styles.content}>
            {currentView === 'overview' && renderOverview()}
            {currentView === 'plan' && renderPlan()}
            {currentView === 'reflection' && renderReflection()}
            {currentView === 'insights' && renderInsights()}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    opacity: 0.7,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  coachIcon: {
    fontSize: 28,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeButton: {
    padding: 8,
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 4,
  },
  tabIcon: {
    fontSize: 16,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  content: {
    maxHeight: 500,
  },
  // 概览视图样式
  healthCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  healthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  healthIcon: {
    fontSize: 24,
  },
  healthTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  healthScore: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  healthScoreText: {
    fontSize: 48,
    fontWeight: '700',
  },
  healthMax: {
    fontSize: 18,
    opacity: 0.5,
  },
  healthMessage: {
    fontSize: 14,
    fontWeight: '500',
  },
  progressCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  progressStat: {
    alignItems: 'center',
  },
  progressNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  progressLabel: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 4,
  },
  reminderCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  reminderIcon: {
    fontSize: 20,
  },
  reminderTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  reminderMessage: {
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 20,
  },
  reminderAction: {
    marginTop: 12,
  },
  reminderActionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
  },
  quickAction: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
  },
  quickActionIcon: {
    fontSize: 24,
  },
  quickActionText: {
    fontSize: 13,
    fontWeight: '500',
  },
  // 计划视图样式
  planHeader: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  planDate: {
    fontSize: 14,
    opacity: 0.6,
    marginBottom: 8,
  },
  planFocus: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  planMotivational: {
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 20,
  },
  tasksSection: {
    marginBottom: 16,
  },
  taskCard: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskPriority: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  taskPriorityText: {
    fontSize: 12,
    fontWeight: '500',
  },
  taskTypeIcon: {
    fontSize: 18,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
  },
  taskReason: {
    fontSize: 13,
    opacity: 0.7,
    lineHeight: 18,
    marginBottom: 8,
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taskTime: {
    fontSize: 12,
    opacity: 0.5,
  },
  tipsSection: {
    marginBottom: 16,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  tipNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#D4A574',
  },
  tipText: {
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  // 复盘视图样式
  reflectionHeader: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  reflectionDate: {
    fontSize: 14,
    opacity: 0.6,
    marginBottom: 8,
  },
  reflectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  summaryCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  summaryText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  achievementsSection: {
    marginBottom: 16,
  },
  achievementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    gap: 10,
  },
  achievementIcon: {
    fontSize: 18,
  },
  achievementText: {
    fontSize: 14,
    flex: 1,
  },
  improvementsSection: {
    marginBottom: 16,
  },
  improvementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    gap: 10,
  },
  improvementIcon: {
    fontSize: 18,
  },
  improvementText: {
    fontSize: 14,
    flex: 1,
  },
  tomorrowCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  tomorrowLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#D4A574',
  },
  tomorrowText: {
    fontSize: 15,
    lineHeight: 22,
  },
  encourageCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    alignItems: 'center',
  },
  encourageText: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  // 洞察视图样式
  insightsSection: {
    marginBottom: 16,
  },
  insightCard: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderLeftWidth: 4,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  insightIcon: {
    fontSize: 20,
  },
  insightTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  insightDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  insightEvidence: {
    fontSize: 12,
    opacity: 0.6,
    marginBottom: 10,
    fontStyle: 'italic',
  },
  insightSteps: {
    backgroundColor: 'rgba(0,0,0,0.03)',
    padding: 10,
    borderRadius: 8,
  },
  insightStepsLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  insightStep: {
    flexDirection: 'row',
    marginBottom: 4,
    gap: 6,
  },
  insightStepNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D4A574',
  },
  insightStepText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
});

export default LearningCoach;
