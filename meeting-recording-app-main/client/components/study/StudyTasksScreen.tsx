import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Picker } from '@react-native-picker/picker';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { StudyTask, DEFAULT_SUBJECTS } from '@/types/studyTask';
import { TaskStorage } from '@/utils/taskStorage';
import { TaskCard } from './TaskCard';
import { TaskForm } from './TaskForm';
import { CheckInStorage } from '@/utils/checkInStorage';

type FilterStatus = 'all' | 'pending' | 'in_progress' | 'completed';

// 使用空字符串代表"全部学科"
const ALL_SUBJECTS_MARKER = '';

export const StudyTasksScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterSubject, setFilterSubject] = useState<string>(ALL_SUBJECTS_MARKER);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);

  // 加载任务
  const loadTasks = async () => {
    const loadedTasks = await TaskStorage.getTasks();
    setTasks(loadedTasks);
  };

  useEffect(() => {
    loadTasks();
  }, []);

  // 过滤任务
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const statusMatch = filterStatus === 'all' || task.status === filterStatus;
      // 空字符串代表全部学科，显示所有任务
      const subjectMatch = filterSubject === ALL_SUBJECTS_MARKER || task.subject === filterSubject;
      return statusMatch && subjectMatch;
    });
  }, [tasks, filterStatus, filterSubject]);

  // 按状态分组统计
  const taskStats = useMemo(() => {
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.status === 'pending').length,
      inProgress: tasks.filter((t) => t.status === 'in_progress').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
    };
  }, [tasks]);

  // 处理任务状态变更
  const handleStatusChange = async (taskId: string, status: StudyTask['status'], studyContent?: string) => {
    await TaskStorage.updateTaskStatus(taskId, status, studyContent);
    
    // 如果完成任务，检查是否需要自动打卡
    if (status === 'completed') {
      const completedTasks = tasks.filter(
        (t) => t.status !== 'completed' && (t.id === taskId || tasks.find((tt) => tt.id === t.id))
      );
      // 这里可以触发打卡逻辑
    }
    
    loadTasks();
  };

  // 处理直接删除（点击叉叉）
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
  }) => {
    await TaskStorage.addTask(taskData);
    loadTasks();
  };

  // 获取科目列表（显示文本和实际值分开）
  const subjectOptions = [
    { label: t('study.allSubjects'), value: ALL_SUBJECTS_MARKER },
    ...DEFAULT_SUBJECTS.map((s) => ({ label: s.name, value: s.name })),
  ];

  // 获取用于显示的科目列表
  const subjects = subjectOptions.map((s) => s.label);

  const renderHeaderContent = () => (
    <View style={styles.header}>
      {/* 统计卡片 */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: theme.primary + '15' }]}>
          <ThemedText style={[styles.statNumber, { color: theme.primary }]}>
            {taskStats.total}
          </ThemedText>
          <ThemedText style={styles.statLabel}>{t('study.total')}</ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#fdcb6e15' }]}>
          <ThemedText style={[styles.statNumber, { color: '#fdcb6e' }]}>
            {taskStats.inProgress}
          </ThemedText>
          <ThemedText style={styles.statLabel}>{t('study.inProgress')}</ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#00b89415' }]}>
          <ThemedText style={[styles.statNumber, { color: '#00b894' }]}>
            {taskStats.completed}
          </ThemedText>
          <ThemedText style={styles.statLabel}>{t('study.completed')}</ThemedText>
        </View>
      </View>

      {/* 筛选按钮 */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterButton, { backgroundColor: theme.cardBackground }]}
          onPress={() => setShowFilterModal(true)}
        >
          <ThemedText style={styles.filterButtonText}>
            {filterSubject === ALL_SUBJECTS_MARKER ? t('study.allSubjects') : filterSubject}
          </ThemedText>
          <ThemedText style={styles.filterIcon}>▼</ThemedText>
        </TouchableOpacity>

        <View style={styles.statusTabs}>
          {(['all', 'pending', 'in_progress', 'completed'] as FilterStatus[]).map((status) => (
            <TouchableOpacity
              key={status}
              style={[
                styles.statusTab,
                filterStatus === status && { backgroundColor: theme.primary },
              ]}
              onPress={() => setFilterStatus(status)}
            >
              <ThemedText
                style={[
                  styles.statusTabText,
                  filterStatus === status && { color: '#fff' },
                ]}
              >
                {status === 'all' ? t('study.total') :
                 status === 'pending' ? t('study.pending') :
                 status === 'in_progress' ? t('study.inProgress') : t('study.completed')}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <ThemedText style={styles.emptyIcon}>📚</ThemedText>
      <ThemedText style={styles.emptyTitle}>{t('study.emptyTitle')}</ThemedText>
      <ThemedText style={styles.emptySubtitle}>{t('study.emptySubtitle')}</ThemedText>
    </View>
  );

  const renderPickerItem = ({ item }: { item: string }) => {
    // 找到对应的选项
    const option = subjectOptions.find((opt) => opt.label === item);
    const optionValue = option?.value ?? item;
    
    return (
      <TouchableOpacity
        style={[
          styles.pickerItem,
          filterSubject === optionValue && { backgroundColor: theme.primary + '20' },
        ]}
        onPress={() => {
          setFilterSubject(optionValue);
          setShowFilterModal(false);
        }}
      >
        <ThemedText
          style={[
            styles.pickerItemText,
            filterSubject === optionValue && { color: theme.primary },
          ]}
        >
          {item}
        </ThemedText>
      </TouchableOpacity>
    );
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.titleBar}>
        <ThemedText style={styles.title}>{t('study.title')}</ThemedText>
      </View>

      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TaskCard
            task={item}
            onStatusChange={(status) => handleStatusChange(item.id, status)}
            onDelete={() => handleDirectDelete(item.id)}
          />
        )}
        ListHeaderComponent={renderHeaderContent}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* 添加按钮 */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.primary }]}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <ThemedText style={styles.fabText}>+</ThemedText>
      </TouchableOpacity>

      {/* 添加任务弹窗 */}
      <TaskForm
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddTask}
      />

      {/* 科目筛选弹窗 */}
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
            <ThemedText style={[styles.pickerTitle, { color: theme.textPrimary }]}>{t('study.selectSubject')}</ThemedText>
            <FlatList
              data={subjects}
              keyExtractor={(item) => item}
              renderItem={renderPickerItem}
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
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 100,
    flexGrow: 1,
  },
  emptyListContent: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    backgroundColor: 'transparent',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.8,
    marginTop: 4,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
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
    fontSize: 13,
  },
  filterIcon: {
    fontSize: 10,
    opacity: 0.6,
  },
  statusTabs: {
    flexDirection: 'row',
    gap: 6,
  },
  statusTab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  statusTabText: {
    fontSize: 13,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 100,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    opacity: 0.6,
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
    padding: 16,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  pickerItem: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  pickerItemText: {
    fontSize: 15,
  },
});
