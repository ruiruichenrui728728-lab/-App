/**
 * 陪伴式任务进度跟进
 * 展示所有进行中任务 + AI 陪伴式鼓励 + 进度追踪
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { DailyPlanStorage } from '@/utils/dailyPlanStorage';
import { CheckInStorage } from '@/utils/checkInStorage';
import dayjs from 'dayjs';

const SCREEN_WIDTH = Dimensions.get('window').width;

/** 任务状态 */
interface TaskProgress {
  id: string;
  title: string;
  subject: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  estimatedMinutes: number;
  timeSlot?: string;
  progress: number; // 0-100
}

/** AI 鼓励消息 */
interface CompanionMessage {
  id: string;
  type: 'encourage' | 'remind' | 'celebrate' | 'tip';
  message: string;
  icon: string;
  color: string;
}

const COMPANION_MESSAGES: CompanionMessage[] = [
  {
    id: '1',
    type: 'encourage',
    message: '你今天已经有不错的开始了！保持这个节奏，每完成一个小目标就离大目标更近一步 🌟',
    icon: 'face-smile',
    color: '#F5A623',
  },
  {
    id: '2',
    type: 'remind',
    message: '别忘了先做最重要的任务哦，高优先级的事情完成后再放松会更踏实 💪',
    icon: 'bell',
    color: '#E74C3C',
  },
  {
    id: '3',
    type: 'tip',
    message: '番茄工作法：专注25分钟 + 休息5分钟，试试看效率会不会更高？🍅',
    icon: 'lightbulb',
    color: '#F5A623',
  },
];

export default function CompanionProgressScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [tasks, setTasks] = useState<TaskProgress[]>([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [completedTasks, setCompletedTasks] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [companionMsg, setCompanionMsg] = useState<CompanionMessage>(COMPANION_MESSAGES[0]);
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // 加载今日计划
      const today = dayjs().format('YYYY-MM-DD');
      const plan = await DailyPlanStorage.getPlan(today);

      if (plan && plan.items.length > 0) {
        const taskList: TaskProgress[] = plan.items.map((item) => ({
          id: item.id,
          title: item.title,
          subject: item.subject || '',
          completed: item.completed,
          priority: item.priority,
          estimatedMinutes: item.estimatedMinutes,
          timeSlot: item.timeSlot,
          progress: item.completed ? 100 : 0,
        }));
        setTasks(taskList);
        setTotalTasks(taskList.length);
        setCompletedTasks(taskList.filter((t) => t.completed).length);
      } else {
        // 无计划时模拟一些示例任务
        const demoTasks: TaskProgress[] = [
          {
            id: 'demo-1',
            title: '完成数学第三章习题',
            subject: '数学',
            completed: true,
            priority: 'high',
            estimatedMinutes: 45,
            timeSlot: '09:00-09:45',
            progress: 100,
          },
          {
            id: 'demo-2',
            title: '背诵英语单词 Unit 5',
            subject: '英语',
            completed: false,
            priority: 'high',
            estimatedMinutes: 30,
            timeSlot: '10:00-10:30',
            progress: 60,
          },
          {
            id: 'demo-3',
            title: '阅读《思考，快与慢》第2章',
            subject: '阅读',
            completed: false,
            priority: 'medium',
            estimatedMinutes: 25,
            timeSlot: '14:00-14:25',
            progress: 0,
          },
          {
            id: 'demo-4',
            title: '复习物理力学公式',
            subject: '物理',
            completed: false,
            priority: 'medium',
            estimatedMinutes: 20,
            progress: 0,
          },
        ];
        setTasks(demoTasks);
        setTotalTasks(demoTasks.length);
        setCompletedTasks(demoTasks.filter((t) => t.completed).length);
      }

      // 加载连续打卡
      const days = await CheckInStorage.getConsecutiveDays();
      setStreakDays(days);
    } catch (error) {
      console.error('加载任务进度失败:', error);
    }
  };

  const handleToggleTask = useCallback(async (taskId: string) => {
    const updated = tasks.map((t) =>
      t.id === taskId
        ? { ...t, completed: !t.completed, progress: t.completed ? 0 : 100 }
        : t
    );
    setTasks(updated);
    setCompletedTasks(updated.filter((t) => t.completed).length);

    // 同步到存储
    try {
      const today = dayjs().format('YYYY-MM-DD');
      const plan = await DailyPlanStorage.getPlan(today);
      if (plan) {
        const updatedItems = plan.items.map((item) =>
          item.id === taskId ? { ...item, completed: !item.completed } : item
        );
        await DailyPlanStorage.savePlan({
          ...plan,
          items: updatedItems,
          completedMinutes: updatedItems
            .filter((i) => i.completed)
            .reduce((sum, i) => sum + i.estimatedMinutes, 0),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error('保存任务状态失败:', error);
    }
  }, [tasks]);

  const handleChangeMessage = () => {
    const next = (msgIndex + 1) % COMPANION_MESSAGES.length;
    setMsgIndex(next);
    setCompanionMsg(COMPANION_MESSAGES[next]);
  };

  const overallProgress =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const priorityColor = (p: string) => {
    switch (p) {
      case 'high':
        return '#E74C3C';
      case 'medium':
        return '#F5A623';
      case 'low':
        return '#27AE60';
      default:
        return '#999';
    }
  };

  const priorityLabel = (p: string) => {
    switch (p) {
      case 'high':
        return '高优先';
      case 'medium':
        return '中优先';
      case 'low':
        return '低优先';
      default:
        return '';
    }
  };

  const todayStr = dayjs().format('YYYY年MM月DD日');
  const weekdayStr = dayjs().format('dddd');

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ===== 头部日期 ===== */}
        <View style={styles.header}>
          <ThemedText style={styles.headerTitle}>{todayStr}</ThemedText>
          <ThemedText style={styles.headerSubtitle}>{weekdayStr} · 加油！</ThemedText>
        </View>

        {/* ===== AI 陪伴消息卡片 ===== */}
        <TouchableOpacity
          style={[styles.companionCard, { backgroundColor: companionMsg.color + '12' }]}
          onPress={handleChangeMessage}
          activeOpacity={0.8}
        >
          <View style={styles.companionTop}>
            <View style={[styles.companionIconWrap, { backgroundColor: companionMsg.color + '30' }]}>
              <FontAwesome6 name={companionMsg.icon as any} size={20} color={companionMsg.color} solid />
            </View>
            <View style={styles.companionTitleArea}>
              <ThemedText style={[styles.companionTitle, { color: companionMsg.color }]}>
                {companionMsg.type === 'encourage'
                  ? '陪伴鼓励'
                  : companionMsg.type === 'remind'
                  ? '温馨提醒'
                  : companionMsg.type === 'celebrate'
                  ? '🎉 太棒了！'
                  : '学习小贴士'}
              </ThemedText>
              <ThemedText style={styles.companionHint}>点击切换消息</ThemedText>
            </View>
            <FontAwesome6 name="shuffle" size={14} color={companionMsg.color + '88'} />
          </View>
          <ThemedText style={[styles.companionMessage, { color: companionMsg.color + 'DD' }]}>
            {companionMsg.message}
          </ThemedText>
        </TouchableOpacity>

        {/* ===== 总进度概览 ===== */}
        <View style={[styles.overviewCard, { backgroundColor: theme.cardBackground }]}>
          {/* 进度环 */}
          <View style={styles.overviewTop}>
            <View style={styles.progressRingOuter}>
              <View style={styles.progressRing}>
                <ThemedText style={styles.progressPercent}>{overallProgress}%</ThemedText>
                <ThemedText style={styles.progressLabel}>完成率</ThemedText>
              </View>
            </View>
            <View style={styles.overviewStats}>
              <View style={styles.statItem}>
                <ThemedText style={styles.statNum}>{totalTasks}</ThemedText>
                <ThemedText style={styles.statLabel}>总任务</ThemedText>
              </View>
              <View style={styles.statItem}>
                <ThemedText style={[styles.statNum, { color: '#27AE60' }]}>{completedTasks}</ThemedText>
                <ThemedText style={styles.statLabel}>已完成</ThemedText>
              </View>
              <View style={styles.statItem}>
                <ThemedText style={[styles.statNum, { color: '#F5A623' }]}>{streakDays}</ThemedText>
                <ThemedText style={styles.statLabel}>连续天数</ThemedText>
              </View>
            </View>
          </View>

          {/* 进度条 */}
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${overallProgress}%`,
                  backgroundColor:
                    overallProgress >= 80
                      ? '#27AE60'
                      : overallProgress >= 50
                      ? '#F5A623'
                      : '#E74C3C',
                },
              ]}
            />
          </View>
        </View>

        {/* ===== 任务列表标题 ===== */}
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>📋 今日任务进度</ThemedText>
          <ThemedText style={styles.sectionCount}>
            {completedTasks}/{totalTasks} 项完成
          </ThemedText>
        </View>

        {/* ===== 任务列表 ===== */}
        {tasks.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.cardBackground }]}>
            <FontAwesome6 name="clipboard-list" size={36} color="#ccc" />
            <ThemedText style={styles.emptyText}>今日暂无任务</ThemedText>
            <ThemedText style={styles.emptyHint}>
              去「计划导入」创建今日学习计划吧
            </ThemedText>
            <TouchableOpacity
              style={[styles.goPlanBtn, { backgroundColor: theme.primary }]}
              onPress={() => router.push('/growth/plan-import')}
              activeOpacity={0.8}
            >
              <ThemedText style={styles.goPlanBtnText}>去创建计划</ThemedText>
            </TouchableOpacity>
          </View>
        ) : (
          tasks.map((task, index) => (
            <TouchableOpacity
              key={task.id}
              style={[
                styles.taskCard,
                { backgroundColor: theme.cardBackground },
                task.completed && styles.taskCardCompleted,
              ]}
              onPress={() => handleToggleTask(task.id)}
              activeOpacity={0.7}
            >
              {/* 任务序号 + 完成勾选 */}
              <View style={styles.taskLeft}>
                <View
                  style={[
                    styles.taskCheck,
                    {
                      borderColor: task.completed ? '#27AE60' : '#ddd',
                      backgroundColor: task.completed ? '#27AE60' : 'transparent',
                    },
                  ]}
                >
                  {task.completed && (
                    <FontAwesome6 name="check" size={12} color="#fff" solid />
                  )}
                </View>
                <View style={[styles.taskLine, index < tasks.length - 1 && styles.taskLineVisible]} />
              </View>

              {/* 任务内容 */}
              <View style={styles.taskContent}>
                <View style={styles.taskTopRow}>
                  <ThemedText
                    style={[
                      styles.taskTitle,
                      task.completed && styles.taskTitleDone,
                    ]}
                    numberOfLines={1}
                  >
                    {task.title}
                  </ThemedText>
                  <View
                    style={[
                      styles.priorityTag,
                      { backgroundColor: priorityColor(task.priority) + '18' },
                    ]}
                  >
                    <ThemedText
                      style={[styles.priorityText, { color: priorityColor(task.priority) }]}
                    >
                      {priorityLabel(task.priority)}
                    </ThemedText>
                  </View>
                </View>

                <View style={styles.taskMeta}>
                  {task.subject ? (
                    <View style={styles.taskMetaItem}>
                      <FontAwesome6 name="book" size={10} color="#999" />
                      <ThemedText style={styles.taskMetaText}>{task.subject}</ThemedText>
                    </View>
                  ) : null}
                  {task.timeSlot ? (
                    <View style={styles.taskMetaItem}>
                      <FontAwesome6 name="clock" size={10} color="#999" />
                      <ThemedText style={styles.taskMetaText}>{task.timeSlot}</ThemedText>
                    </View>
                  ) : null}
                  <View style={styles.taskMetaItem}>
                    <FontAwesome6 name="hourglass-half" size={10} color="#999" />
                    <ThemedText style={styles.taskMetaText}>
                      {task.estimatedMinutes}分钟
                    </ThemedText>
                  </View>
                </View>

                {/* 子进度条 */}
                <View style={styles.taskProgressBg}>
                  <View
                    style={[
                      styles.taskProgressFill,
                      {
                        width: `${task.progress}%`,
                        backgroundColor: task.completed ? '#27AE60' : priorityColor(task.priority),
                      },
                    ]}
                  />
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}

        {/* ===== 底部操作 ===== */}
        {tasks.length > 0 && (
          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: theme.primary + '14' }]}
              onPress={() => router.push('/growth/review-plan')}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="brain" size={16} color={theme.primary} />
              <ThemedText style={[styles.actionBtnText, { color: theme.primary }]}>
                去复习
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#F5A62314' }]}
              onPress={() => {
                if (overallProgress === 100) {
                  Alert.alert('🎉 太厉害了！', '今日任务全部完成！记得给自己一个小奖励~');
                } else if (overallProgress >= 50) {
                  Alert.alert('💪 继续加油！', '你已经完成了一半以上，再加把劲！');
                } else {
                  Alert.alert('🌱 慢慢来', '每一个开始都是进步，从高优先级任务入手吧！');
                }
              }}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="comment-dots" size={16} color="#F5A623" />
              <ThemedText style={[styles.actionBtnText, { color: '#F5A623' }]}>
                求鼓励
              </ThemedText>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  // ===== 头部 =====
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  headerTitle: { fontSize: 24, fontWeight: '800' },
  headerSubtitle: { fontSize: 14, opacity: 0.5, marginTop: 2 },

  // ===== AI 陪伴消息卡片 =====
  companionCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 20,
    marginBottom: 14,
  },
  companionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  companionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  companionTitleArea: { flex: 1 },
  companionTitle: { fontSize: 15, fontWeight: '700' },
  companionHint: { fontSize: 11, opacity: 0.4, marginTop: 1 },
  companionMessage: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
  },

  // ===== 总进度概览 =====
  overviewCard: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  overviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginBottom: 16,
  },
  progressRingOuter: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 6,
    borderColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressRing: { alignItems: 'center' },
  progressPercent: { fontSize: 24, fontWeight: '800', color: '#27AE60' },
  progressLabel: { fontSize: 11, opacity: 0.5, marginTop: 2 },
  overviewStats: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: { alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, opacity: 0.5, marginTop: 4 },

  // 总进度条
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 8,
    borderRadius: 4,
  },

  // ===== 任务列表标题 =====
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  sectionCount: { fontSize: 13, opacity: 0.5 },

  // ===== 空状态 =====
  emptyCard: {
    marginHorizontal: 16,
    padding: 32,
    borderRadius: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontSize: 16, fontWeight: '600', opacity: 0.4, marginTop: 8 },
  emptyHint: { fontSize: 13, opacity: 0.35 },
  goPlanBtn: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  goPlanBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  // ===== 任务卡片 =====
  taskCard: {
    marginHorizontal: 16,
    marginBottom: 2,
    paddingVertical: 14,
    paddingRight: 16,
    borderRadius: 16,
    flexDirection: 'row',
  },
  taskCardCompleted: {
    opacity: 0.7,
  },

  // 左侧时间轴
  taskLeft: {
    width: 40,
    alignItems: 'center',
    paddingTop: 2,
  },
  taskCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  taskLine: {
    flex: 1,
    width: 2,
  },
  taskLineVisible: {
    backgroundColor: '#E8E8E8',
  },

  // 任务内容
  taskContent: { flex: 1 },
  taskTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  taskTitle: { fontSize: 15, fontWeight: '600', flex: 1, marginRight: 8 },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    opacity: 0.4,
  },
  priorityTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  priorityText: { fontSize: 10, fontWeight: '700' },

  taskMeta: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  taskMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  taskMetaText: { fontSize: 11, opacity: 0.45 },

  taskProgressBg: {
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  taskProgressFill: {
    height: 4,
    borderRadius: 2,
  },

  // ===== 底部操作 =====
  bottomActions: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 20,
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
  },
  actionBtnText: { fontSize: 15, fontWeight: '700' },
});
