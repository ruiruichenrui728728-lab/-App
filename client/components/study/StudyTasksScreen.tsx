import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { StudyTask, DEFAULT_SUBJECTS, ReviewMode } from '@/types/studyTask';
import { TaskStorage } from '@/utils/taskStorage';
import { CheckInStorage } from '@/utils/checkInStorage';
import { TaskCard } from './TaskCard';
import { TaskForm } from './TaskForm';
import { AIAgent } from './AIAgent';
import dayjs from 'dayjs';

interface TaskItem {
  title: string;
  subject: string;
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;
  isDaily: boolean;
}

export const StudyTasksScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterSubject, setFilterSubject] = useState<string>(''); // 空字符串代表全部
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showAIAgent, setShowAIAgent] = useState(false);

  // 加载任务
  const loadTasks = async () => {
    const loadedTasks = await TaskStorage.getTasks();
    setTasks(loadedTasks);
  };

  useEffect(() => {
    loadTasks();
  }, []);

  // 获取今天的日期字符串
  const today = dayjs().format('YYYY-MM-DD');

  // 按状态分组任务
  const { planTasks, todayCompletedTasks } = useMemo(() => {
    const plan: StudyTask[] = [];
    const completed: StudyTask[] = [];

    tasks.forEach((task) => {
      // 根据学科筛选
      if (filterSubject && task.subject !== filterSubject) {
        return;
      }

      // 判断是否是今天完成的任务
      if (task.status === 'completed' && task.completedAt) {
        const completedDate = dayjs(task.completedAt).format('YYYY-MM-DD');
        if (completedDate === today) {
          completed.push(task);
        }
      } else if (task.status !== 'completed') {
        // 计划要做的事：未完成的任务
        plan.push(task);
      }
    });

    // 计划任务按优先级排序：进行中 > 待开始 > 已完成
    const sortedPlan = plan.sort((a, b) => {
      if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
      if (b.status === 'in_progress' && a.status !== 'in_progress') return 1;
      if (a.status === 'pending' && b.status === 'completed') return -1;
      if (b.status === 'pending' && a.status === 'completed') return 1;
      return 0;
    });

    return {
      planTasks: sortedPlan,
      todayCompletedTasks: completed,
    };
  }, [tasks, filterSubject, today]);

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

  // 科目选项
  const subjectOptions = [
    { label: '全部学科', value: '' },
    ...DEFAULT_SUBJECTS.map((s) => ({ label: s.name, value: s.name })),
  ];

  // 获取当前选中的学科名称
  const selectedSubjectName = subjectOptions.find((s) => s.value === filterSubject)?.label || '全部学科';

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
        {/* 学科筛选按钮 */}
        <TouchableOpacity
          style={[styles.filterButton, { backgroundColor: theme.cardBackground }]}
          onPress={() => setShowFilterModal(true)}
        >
          <ThemedText style={styles.filterButtonText}>{selectedSubjectName}</ThemedText>
          <ThemedText style={styles.filterIcon}>▼</ThemedText>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 今日已完成部分 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionBadge, { backgroundColor: '#00b89420' }]}>
              <ThemedText style={[styles.sectionBadgeText, { color: '#00b894' }]}>
                ✓
              </ThemedText>
            </View>
            <ThemedText style={styles.sectionTitle}>今天已完成</ThemedText>
            <View style={[styles.sectionCountBadge, { backgroundColor: '#00b89415' }]}>
              <ThemedText style={[styles.sectionCount, { color: '#00b894' }]}>
                {todayCompletedTasks.length}
              </ThemedText>
            </View>
          </View>

          {todayCompletedTasks.length > 0 ? (
            todayCompletedTasks.map((item) => (
              <TaskCard
                key={item.id}
                task={item}
                onStatusChange={(status) => handleStatusChange(item.id, status)}
                onDelete={() => handleDirectDelete(item.id)}
              />
            ))
          ) : (
            <View style={[styles.emptySection, { backgroundColor: theme.cardBackground }]}>
              <ThemedText style={styles.emptySectionText}>
                今天还没有完成任务，加油！
              </ThemedText>
            </View>
          )}
        </View>

        {/* 计划要做的事部分 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionBadge, { backgroundColor: theme.primary + '20' }]}>
              <ThemedText style={[styles.sectionBadgeText, { color: theme.primary }]}>
                📋
              </ThemedText>
            </View>
            <ThemedText style={styles.sectionTitle}>计划要做的事</ThemedText>
            <View style={[styles.sectionCountBadge, { backgroundColor: theme.primary + '15' }]}>
              <ThemedText style={[styles.sectionCount, { color: theme.primary }]}>
                {planTasks.length}
              </ThemedText>
            </View>
          </View>

          {planTasks.length > 0 ? (
            planTasks.map((item) => (
              <TaskCard
                key={item.id}
                task={item}
                onStatusChange={(status) => handleStatusChange(item.id, status)}
                onDelete={() => handleDirectDelete(item.id)}
              />
            ))
          ) : (
            <View style={[styles.emptySection, { backgroundColor: theme.cardBackground }]}>
              <ThemedText style={styles.emptySectionText}>
                太棒了！计划已全部完成！
              </ThemedText>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 底部操作按钮组 */}
      <View style={styles.bottomActions}>
        {/* AI 助手按钮 */}
        <TouchableOpacity
          style={[styles.aiButton, { backgroundColor: '#6c5ce720' }]}
          onPress={() => setShowAIAgent(true)}
          activeOpacity={0.8}
        >
          <ThemedText style={styles.aiButtonText}>🤖 AI</ThemedText>
        </TouchableOpacity>

        {/* 添加按钮 */}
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
    paddingBottom: 100,
  },
  section: {
    marginBottom: 24,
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
    position: 'absolute',
    right: 20,
    bottom: 30,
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
  },
  fabText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: '300',
  },
  bottomActions: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    flexDirection: 'row',
    gap: 12,
  },
  aiButton: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  aiButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6c5ce7',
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
