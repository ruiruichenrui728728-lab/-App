import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import dayjs from 'dayjs';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useFocusEffect } from 'expo-router';
import { ReviewReminder } from '@/types/studyTask';
import { ReviewReminderStorage } from '@/utils/reviewReminderStorage';
import { TaskStorage } from '@/utils/taskStorage';
import { useGuestMode } from '@/contexts/GuestModeContext';

// 艾宾浩斯曲线图标和颜色
const EBBINGHAUS_COLORS = {
  primary: '#6C5CE7',
  secondary: '#00CEC9',
  accent: '#FDCB6E',
  success: '#00B894',
  warning: '#E17055',
};

export const ReviewRemindersScreen: React.FC = () => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { recordFeatureUsage, isLoggedIn } = useGuestMode();

  const [reminders, setReminders] = useState<ReviewReminder[]>([]);
  const [todayReminders, setTodayReminders] = useState<ReviewReminder[]>([]);
  const [stats, setStats] = useState({
    totalReminders: 0,
    pendingReminders: 0,
    completedReminders: 0,
    todayReviews: 0,
    successRate: 0,
  });
  const [selectedReminder, setSelectedReminder] = useState<ReviewReminder | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showContentModal, setShowContentModal] = useState(false);
  const [showAddContentModal, setShowAddContentModal] = useState(false);
  const [selectedTaskForContent, setSelectedTaskForContent] = useState<{ id: string; title: string } | null>(null);
  const [newContent, setNewContent] = useState('');
  const [taskStudyContent, setTaskStudyContent] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [isEditingContent, setIsEditingContent] = useState(false);
  const [filterTab, setFilterTab] = useState<'today' | 'upcoming' | 'completed'>('today');
  const [showAddReminderModal, setShowAddReminderModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedScheduleReminder, setSelectedScheduleReminder] = useState<ReviewReminder | null>(null);

  // 加载数据
  const loadData = useCallback(async () => {
    // 未登录时不加载历史数据
    if (!isLoggedIn) {
      setReminders([]);
      setTodayReminders([]);
      setStats({ totalReminders: 0, pendingReminders: 0, completedReminders: 0, todayReviews: 0, successRate: 0 });
      return;
    }

    const allReminders = await ReviewReminderStorage.getReminders();
    const today = await ReviewReminderStorage.getTodayReminders();
    const reviewStats = await ReviewReminderStorage.getReviewStats();

    setReminders(allReminders);
    setTodayReminders(today);
    setStats(reviewStats);
  }, [isLoggedIn]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // 获取过滤后的提醒列表
  const getFilteredReminders = (): ReviewReminder[] => {
    const now = new Date();
    const todayEnd = dayjs().endOf('day').toDate();

    switch (filterTab) {
      case 'today':
        return reminders
          .filter((r) => !r.isCompleted && r.nextReviewAt <= todayEnd)
          .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
      case 'upcoming':
        return reminders
          .filter((r) => !r.isCompleted && r.nextReviewAt > todayEnd)
          .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
      case 'completed':
        return reminders
          .filter((r) => r.isCompleted)
          .sort((a, b) => b.lastReviewAt!.getTime() - a.lastReviewAt!.getTime());
      default:
        return [];
    }
  };

  // 处理复习完成
  const handleReviewComplete = async (reminderId: string, remembered: boolean) => {
    // 检查游客模式 - 超出次数后弹登录提示
    const canUse = recordFeatureUsage('review');
    if (!canUse) {
      return;
    }

    await ReviewReminderStorage.completeReview(reminderId, remembered);
    loadData();

    if (remembered) {
      Alert.alert('复习完成', '记忆巩固成功，继续保持！', [{ text: '好的' }]);
    } else {
      Alert.alert('复习完成', '没关系，温故知新，下次记得更牢！', [{ text: '好的' }]);
    }
  };

  // 查看复习时间表
  const handleViewSchedule = (reminder: ReviewReminder) => {
    setSelectedScheduleReminder(reminder);
    setShowScheduleModal(true);
  };

  // 格式化日期时间
  const formatDateTime = (date: Date): string => {
    return dayjs(date).format('MM月DD日 HH:mm');
  };

  // 获取相对日期描述
  const getRelativeDateLabel = (date: Date): string => {
    const now = new Date();
    const today = dayjs(now).startOf('day');
    const targetDay = dayjs(date).startOf('day');
    const diffDays = targetDay.diff(today, 'day');

    if (diffDays === 0) return '今天';
    if (diffDays === 1) return '明天';
    if (diffDays === 2) return '后天';
    if (diffDays < 7) return `${diffDays}天后`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}周后`;
    return `${Math.floor(diffDays / 30)}个月后`;
  };

  // 添加复习任务
  const handleAddReminder = async () => {
    if (!isLoggedIn) {
      Alert.alert('提示', '请先登录后再添加复习任务');
      return;
    }
    if (!newTaskTitle.trim()) {
      Alert.alert('提示', '请输入任务名称');
      return;
    }
    
    const completedAt = new Date();
    
    await ReviewReminderStorage.createReminder(
      `manual_${Date.now()}`,
      newTaskTitle.trim(),
      '自定义',
      completedAt
    );
    
    setNewTaskTitle('');
    setShowAddReminderModal(false);
    loadData();
    Alert.alert('添加成功', '复习任务已创建');
  };

  // 查看任务学习内容
  const handleViewContent = async (reminder: ReviewReminder) => {
    const tasks = await TaskStorage.getTasks();
    const task = tasks.find((t) => t.id === reminder.taskId);
    const content = task?.studyContent || '';
    setTaskStudyContent(content);
    setEditedContent(content);
    setIsEditingContent(false);
    setSelectedReminder(reminder);
    setShowContentModal(true);
  };

  // 保存学习内容
  const handleSaveContent = async () => {
    if (!isLoggedIn) {
      Alert.alert('提示', '请先登录后再保存');
      return;
    }
    if (!selectedReminder) return;
    
    const tasks = await TaskStorage.getTasks();
    const task = tasks.find((t) => t.id === selectedReminder.taskId);
    
    if (task) {
      await TaskStorage.updateTask(task.id, { studyContent: editedContent });
      setTaskStudyContent(editedContent);
      setIsEditingContent(false);
      Alert.alert('保存成功', '学习内容已更新');
    }
  };

  // 打开添加学习内容弹窗
  const handleOpenAddContent = (reminder: ReviewReminder) => {
    setSelectedTaskForContent({ id: reminder.taskId, title: reminder.taskTitle });
    setNewContent('');
    setShowAddContentModal(true);
  };

  // 保存新添加的学习内容
  const handleSaveNewContent = async () => {
    if (!isLoggedIn) {
      Alert.alert('提示', '请先登录后再保存');
      return;
    }
    if (!selectedTaskForContent || !newContent.trim()) return;
    
    const tasks = await TaskStorage.getTasks();
    const task = tasks.find((t) => t.id === selectedTaskForContent.id);
    
    if (task) {
      const existingContent = task.studyContent || '';
      const updatedContent = existingContent 
        ? `${existingContent}\n\n--- 新增内容 ---\n${newContent.trim()}`
        : newContent.trim();
      await TaskStorage.updateTask(task.id, { studyContent: updatedContent });
      setShowAddContentModal(false);
      setNewContent('');
      Alert.alert('添加成功', '学习内容已添加到任务');
      loadData();
    }
  };

  // 格式化时间差
  const formatTimeDiff = (date: Date): string => {
    const now = new Date();
    const diff = date.getTime() - now.getTime();
    const absDiff = Math.abs(diff);
    const isPast = diff < 0;

    const minutes = Math.floor(absDiff / (1000 * 60));
    const hours = Math.floor(absDiff / (1000 * 60 * 60));
    const days = Math.floor(absDiff / (1000 * 60 * 60 * 24));

    let text = '';
    if (days > 0) {
      text = `${days}天后`;
    } else if (hours > 0) {
      text = `${hours}小时后`;
    } else if (minutes > 0) {
      text = `${minutes}分钟后`;
    } else {
      text = '现在';
    }

    return isPast ? `已到期 ${text}` : text;
  };

  // 判断是否紧急（1小时内）
  const isUrgent = (date: Date): boolean => {
    const diff = date.getTime() - new Date().getTime();
    return diff > 0 && diff <= 60 * 60 * 1000;
  };

  // 判断是否已到期
  const isOverdue = (date: Date): boolean => {
    return date.getTime() < new Date().getTime();
  };

  // 判断是否是指定的复习日期（今天）
  const isReviewDay = (date: Date): boolean => {
    const today = dayjs().format('YYYY-MM-DD');
    const reviewDay = dayjs(date).format('YYYY-MM-DD');
    return today === reviewDay;
  };

  // 渲染复习卡片
  const renderReminderCard = ({ item }: { item: ReviewReminder }) => {
    const urgent = isUrgent(item.nextReviewAt);
    const overdue = isOverdue(item.nextReviewAt);
    const isToday = isReviewDay(item.nextReviewAt);
    const progress = ((item.totalReviews - item.successfulReviews) / item.totalReviews) * 100;
    const currentPoint = item.reviewTimes[item.currentReviewIndex];

    return (
      <View
        style={[
          styles.card,
          { backgroundColor: theme.cardBackground },
          urgent && { borderColor: EBBINGHAUS_COLORS.warning, borderWidth: 2 },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.subjectBadge}>
            <ThemedText style={[styles.subjectText, { color: theme.primary }]}>
              {item.subject}
            </ThemedText>
          </View>
          <View
            style={[
              styles.timeBadge,
              {
                backgroundColor: overdue
                  ? EBBINGHAUS_COLORS.warning + '20'
                  : urgent
                  ? EBBINGHAUS_COLORS.accent + '20'
                  : isToday
                  ? EBBINGHAUS_COLORS.success + '20'
                  : EBBINGHAUS_COLORS.secondary + '20',
              },
            ]}
          >
            <ThemedText
              style={[
                styles.timeText,
                {
                  color: overdue
                    ? EBBINGHAUS_COLORS.warning
                    : urgent
                    ? EBBINGHAUS_COLORS.accent
                    : isToday
                    ? EBBINGHAUS_COLORS.success
                    : EBBINGHAUS_COLORS.secondary,
                },
              ]}
            >
              {overdue ? '!' : ''}{isToday ? '今日复习' : formatTimeDiff(item.nextReviewAt)}
            </ThemedText>
          </View>
        </View>

        <ThemedText style={styles.taskTitle} numberOfLines={2}>
          {item.taskTitle}
        </ThemedText>

        {currentPoint && (
          <View style={styles.reviewPointInfo}>
            <ThemedText style={styles.reviewPointLabel}>
              第 {item.currentReviewIndex + 1} 轮复习：{currentPoint.label}
            </ThemedText>
            <ThemedText style={styles.retentionRate}>
              预计记忆率: {currentPoint.retentionRate}%
            </ThemedText>
          </View>
        )}

        {/* 复习进度条 */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(item.reviewTimes.filter((rt) => rt.isCompleted).length / item.reviewTimes.length) * 100}%`,
                  backgroundColor: EBBINGHAUS_COLORS.success,
                },
              ]}
            />
          </View>
          <ThemedText style={styles.progressText}>
            {item.reviewTimes.filter((rt) => rt.isCompleted).length}/{item.reviewTimes.length}
          </ThemedText>
        </View>

        <View style={styles.cardActions}>
          {item.subject && (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, styles.contentBtn]}
                onPress={() => handleViewContent(item)}
              >
                <ThemedText style={[styles.actionBtnText, { color: theme.primary }]}>
                  学习笔记
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.addContentBtn]}
                onPress={() => handleOpenAddContent(item)}
              >
                <ThemedText style={styles.addContentBtnText}>添加笔记</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.scheduleBtn]}
                onPress={() => handleViewSchedule(item)}
              >
                <ThemedText style={styles.scheduleBtnText}>复习时间表</ThemedText>
              </TouchableOpacity>
            </>
          )}
          
          {/* 只有在指定的复习日期（今天）才能点击复习按钮 */}
          {isToday ? (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, styles.forgotBtn]}
                onPress={() => handleReviewComplete(item.id, false)}
              >
                <ThemedText style={styles.forgotBtnText}>有点忘了</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.rememberedBtn]}
                onPress={() => handleReviewComplete(item.id, true)}
              >
                <ThemedText style={styles.rememberedBtnText}>记住了</ThemedText>
              </TouchableOpacity>
            </>
          ) : (
            <View style={[styles.actionBtn, styles.waitingReviewBtn]}>
              <ThemedText style={styles.waitingReviewText}>
                {dayjs(item.nextReviewAt).format('MM/DD')} 可复习
              </ThemedText>
            </View>
          )}
        </View>
      </View>
    );
  };

  // 渲染空状态
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <ThemedText style={styles.emptyIcon}>🧠</ThemedText>
      <ThemedText style={styles.emptyTitle}>
        {filterTab === 'completed' ? '暂无已复习内容' : '暂无待复习内容'}
      </ThemedText>
      <ThemedText style={styles.emptySubtitle}>
        {filterTab === 'completed'
          ? '完成学习任务后会自动生成复习提醒'
          : '完成任务后根据艾宾浩斯曲线安排复习'}
      </ThemedText>
    </View>
  );

  // 渲染统计卡片
  const renderStatsCard = () => (
    <View style={[styles.statsCard, { backgroundColor: EBBINGHAUS_COLORS.primary + '15' }]}>
      <View style={styles.statsHeader}>
        <ThemedText style={styles.statsTitle}>艾宾浩斯记忆曲线</ThemedText>
        <ThemedText style={styles.statsSubtitle}>科学复习，记得更牢</ThemedText>
      </View>
      <View style={styles.statsGrid}>
        <View style={styles.statItem}>
          <ThemedText style={[styles.statNumber, { color: EBBINGHAUS_COLORS.primary }]}>
            {stats.todayReviews}
          </ThemedText>
          <ThemedText style={styles.statLabel}>今日待复习</ThemedText>
        </View>
        <View style={styles.statItem}>
          <ThemedText style={[styles.statNumber, { color: EBBINGHAUS_COLORS.secondary }]}>
            {stats.completedReminders}
          </ThemedText>
          <ThemedText style={styles.statLabel}>已完成</ThemedText>
        </View>
        <View style={styles.statItem}>
          <ThemedText style={[styles.statNumber, { color: EBBINGHAUS_COLORS.accent }]}>
            {stats.successRate}%
          </ThemedText>
          <ThemedText style={styles.statLabel}>记忆成功率</ThemedText>
        </View>
      </View>
    </View>
  );

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.titleBar}>
        <ThemedText style={styles.title}>复习提醒</ThemedText>
      </View>

      <FlatList
        data={getFilteredReminders()}
        keyExtractor={(item) => item.id}
        renderItem={renderReminderCard}
        ListHeaderComponent={
          <>
            {renderStatsCard()}
            <View style={styles.filterTabs}>
              {(['today', 'upcoming', 'completed'] as const).map((tab) => (
                <TouchableOpacity
                  key={tab}
                  style={[
                    styles.filterTab,
                    filterTab === tab && { backgroundColor: theme.primary },
                  ]}
                  onPress={() => setFilterTab(tab)}
                >
                  <ThemedText
                    style={[
                      styles.filterTabText,
                      filterTab === tab && { color: '#fff' },
                    ]}
                  >
                    {tab === 'today' ? '今日复习' : tab === 'upcoming' ? '待复习' : '已复习'}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </>
        }
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* 浮动添加按钮 */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: EBBINGHAUS_COLORS.primary }]}
        onPress={() => setShowAddReminderModal(true)}
        activeOpacity={0.8}
      >
        <ThemedText style={styles.fabText}>+</ThemedText>
      </TouchableOpacity>

      {/* 添加复习任务弹窗 */}
      <Modal
        visible={showAddReminderModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddReminderModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.addReminderModal, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.addReminderHeader}>
              <ThemedText style={styles.addReminderTitle}>添加复习任务</ThemedText>
              <TouchableOpacity onPress={() => setShowAddReminderModal(false)}>
                <ThemedText style={styles.closeButton}>×</ThemedText>
              </TouchableOpacity>
            </View>
            
            <TextInput
              style={[styles.addReminderInput, { 
                color: theme.text, 
                backgroundColor: theme.background,
                borderColor: EBBINGHAUS_COLORS.primary + '40',
              }]}
              value={newTaskTitle}
              onChangeText={setNewTaskTitle}
              placeholder="请输入复习任务名称..."
              placeholderTextColor="#999"
              multiline
              textAlignVertical="top"
              autoFocus
            />
            
            <View style={styles.addReminderActions}>
              <TouchableOpacity
                style={[styles.addReminderBtn, styles.addReminderCancelBtn]}
                onPress={() => {
                  setNewTaskTitle('');
                  setShowAddReminderModal(false);
                }}
              >
                <ThemedText style={styles.addReminderCancelBtnText}>取消</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.addReminderBtn, 
                  styles.addReminderSubmitBtn,
                  { backgroundColor: newTaskTitle.trim() ? EBBINGHAUS_COLORS.primary : '#ccc' }
                ]}
                onPress={handleAddReminder}
                disabled={!newTaskTitle.trim()}
              >
                <ThemedText style={styles.addReminderSubmitBtnText}>添加</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 学习内容查看/编辑弹窗 */}
      <Modal
        visible={showContentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowContentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle} numberOfLines={1}>
                {selectedReminder?.taskTitle}
              </ThemedText>
              <View style={styles.modalHeaderActions}>
                {isEditingContent ? (
                  <>
                    <TouchableOpacity 
                      style={[styles.editBtn, styles.cancelBtn]}
                      onPress={() => {
                        setEditedContent(taskStudyContent);
                        setIsEditingContent(false);
                      }}
                    >
                      <ThemedText style={styles.cancelBtnText}>取消</ThemedText>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.editBtn, styles.saveBtn]}
                      onPress={handleSaveContent}
                    >
                      <ThemedText style={styles.saveBtnText}>保存</ThemedText>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity 
                    style={[styles.editBtn, styles.editBtnSingle]}
                    onPress={() => setIsEditingContent(true)}
                  >
                    <ThemedText style={styles.editBtnText}>编辑</ThemedText>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setShowContentModal(false)}>
                  <ThemedText style={styles.closeButton}>×</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
            {isEditingContent ? (
              <TextInput
                style={[styles.contentInput, { color: theme.text }]}
                value={editedContent}
                onChangeText={setEditedContent}
                placeholder="请输入学习内容..."
                placeholderTextColor={theme.textSecondary || '#999'}
                multiline
                textAlignVertical="top"
              />
            ) : (
              <ScrollView style={styles.contentScroll}>
                <ThemedText style={styles.contentText}>
                  {taskStudyContent || '暂无学习内容，请点击编辑添加'}
                </ThemedText>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* 添加学习内容弹窗 */}
      <Modal
        visible={showAddContentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddContentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle} numberOfLines={2}>
                添加学习笔记
              </ThemedText>
              <TouchableOpacity onPress={() => setShowAddContentModal(false)}>
                <ThemedText style={styles.closeButton}>×</ThemedText>
              </TouchableOpacity>
            </View>
            
            {selectedTaskForContent && (
              <View style={[styles.taskInfoBadge, { backgroundColor: EBBINGHAUS_COLORS.primary + '15' }]}>
                <ThemedText style={[styles.taskInfoText, { color: EBBINGHAUS_COLORS.primary }]}>
                  任务：{selectedTaskForContent.title}
                </ThemedText>
              </View>
            )}
            
            <TextInput
              style={[styles.addContentInput, { color: theme.text, backgroundColor: theme.background }]}
              value={newContent}
              onChangeText={setNewContent}
              placeholder="请输入今天学到的知识点、笔记或疑问..."
              placeholderTextColor={theme.secondaryText || '#999'}
              multiline
              textAlignVertical="top"
              autoFocus
            />
            
            <View style={styles.addContentActions}>
              <TouchableOpacity
                style={[styles.modalContentBtn, styles.addContentCancelBtn]}
                onPress={() => setShowAddContentModal(false)}
              >
                <ThemedText style={styles.addContentCancelBtnText}>取消</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalContentBtn, 
                  styles.addContentSubmitBtn,
                  { backgroundColor: newContent.trim() ? EBBINGHAUS_COLORS.primary : '#ccc' }
                ]}
                onPress={handleSaveNewContent}
                disabled={!newContent.trim()}
              >
                <ThemedText style={styles.addContentSubmitBtnText}>保存</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 复习时间表弹窗 */}
      <Modal
        visible={showScheduleModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowScheduleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.scheduleModal, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.scheduleHeader}>
              <View>
                <ThemedText style={styles.scheduleTitle}>复习时间表</ThemedText>
                {selectedScheduleReminder && (
                  <ThemedText style={styles.scheduleSubtitle} numberOfLines={1}>
                    {selectedScheduleReminder.taskTitle}
                  </ThemedText>
                )}
              </View>
              <TouchableOpacity onPress={() => setShowScheduleModal(false)}>
                <ThemedText style={styles.closeButton}>×</ThemedText>
              </TouchableOpacity>
            </View>

            {/* 艾宾浩斯曲线说明 */}
            <View style={[styles.scheduleInfo, { backgroundColor: EBBINGHAUS_COLORS.primary + '10' }]}>
              <ThemedText style={[styles.scheduleInfoText, { color: EBBINGHAUS_COLORS.primary }]}>
                根据艾宾浩斯记忆曲线，科学安排复习时间，记得更牢固！
              </ThemedText>
            </View>

            {/* 复习时间线 */}
            <ScrollView style={styles.scheduleList}>
              {selectedScheduleReminder?.reviewTimes.map((point, index) => {
                const isCompleted = point.isCompleted;
                const isCurrent = index === selectedScheduleReminder.currentReviewIndex;
                const isPast = point.reviewAt.getTime() < new Date().getTime() && !isCompleted;

                return (
                  <View key={index} style={styles.scheduleItem}>
                    {/* 时间线 */}
                    <View style={styles.timelineContainer}>
                      <View
                        style={[
                          styles.timelineDot,
                          {
                            backgroundColor: isCompleted
                              ? EBBINGHAUS_COLORS.success
                              : isCurrent
                              ? EBBINGHAUS_COLORS.primary
                              : isPast
                              ? EBBINGHAUS_COLORS.warning
                              : EBBINGHAUS_COLORS.secondary,
                          },
                        ]}
                      >
                        {isCompleted ? (
                          <ThemedText style={styles.checkmark}>✓</ThemedText>
                        ) : isCurrent ? (
                          <ThemedText style={styles.currentDot}>●</ThemedText>
                        ) : (
                          <ThemedText style={styles.dotNumber}>{index + 1}</ThemedText>
                        )}
                      </View>
                      {index < (selectedScheduleReminder?.reviewTimes.length || 0) - 1 && (
                        <View
                          style={[
                            styles.timelineLine,
                            {
                              backgroundColor: isCompleted
                                ? EBBINGHAUS_COLORS.success
                                : theme.border,
                            },
                          ]}
                        />
                      )}
                    </View>

                    {/* 内容 */}
                    <View style={[styles.scheduleContent, { backgroundColor: theme.background }]}>
                      <View style={styles.scheduleRow}>
                        <ThemedText style={styles.scheduleLabel}>
                          第 {index + 1} 轮复习
                        </ThemedText>
                        {isCurrent && (
                          <View style={[styles.currentBadge, { backgroundColor: EBBINGHAUS_COLORS.primary + '20' }]}>
                            <ThemedText style={[styles.currentBadgeText, { color: EBBINGHAUS_COLORS.primary }]}>
                              即将复习
                            </ThemedText>
                          </View>
                        )}
                        {isCompleted && (
                          <View style={[styles.completedBadge, { backgroundColor: EBBINGHAUS_COLORS.success + '20' }]}>
                            <ThemedText style={[styles.completedBadgeText, { color: EBBINGHAUS_COLORS.success }]}>
                              已完成
                            </ThemedText>
                          </View>
                        )}
                      </View>
                      <ThemedText style={styles.scheduleTimeLabel}>{point.label}</ThemedText>
                      <ThemedText style={styles.scheduleDate}>
                        {formatDateTime(point.reviewAt)}
                        <ThemedText style={styles.relativeDate}> ({getRelativeDateLabel(point.reviewAt)})</ThemedText>
                      </ThemedText>
                      <View style={styles.retentionRow}>
                        <ThemedText style={styles.retentionLabel}>预计记忆率：</ThemedText>
                        <View style={styles.retentionBarContainer}>
                          <View
                            style={[
                              styles.retentionBar,
                              {
                                width: `${point.retentionRate}%`,
                                backgroundColor: point.retentionRate > 70
                                  ? EBBINGHAUS_COLORS.success
                                  : point.retentionRate > 40
                                  ? EBBINGHAUS_COLORS.accent
                                  : EBBINGHAUS_COLORS.warning,
                              },
                            ]}
                          />
                        </View>
                        <ThemedText
                          style={[
                            styles.retentionValue,
                            {
                              color: point.retentionRate > 70
                                ? EBBINGHAUS_COLORS.success
                                : point.retentionRate > 40
                                ? EBBINGHAUS_COLORS.accent
                                : EBBINGHAUS_COLORS.warning,
                            },
                          ]}
                        >
                          {point.retentionRate}%
                        </ThemedText>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {/* 底部说明 */}
            <View style={[styles.scheduleFooter, { borderTopColor: theme.border }]}>
              <ThemedText style={styles.footerText}>
                💡 提示：每次复习后，记忆留存率会逐步提高，坚持完成所有复习轮次！
              </ThemedText>
            </View>
          </View>
        </View>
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
  statsCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  statsHeader: {
    marginBottom: 16,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  statsSubtitle: {
    fontSize: 13,
    opacity: 0.7,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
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
  filterTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  filterTabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  card: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  subjectBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  subjectText: {
    fontSize: 12,
    fontWeight: '600',
  },
  timeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  reviewPointInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  reviewPointLabel: {
    fontSize: 13,
    opacity: 0.8,
  },
  retentionRate: {
    fontSize: 13,
    color: EBBINGHAUS_COLORS.accent,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 3,
    marginRight: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    opacity: 0.7,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  contentBtn: {
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },
  forgotBtn: {
    backgroundColor: EBBINGHAUS_COLORS.warning + '20',
  },
  forgotBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: EBBINGHAUS_COLORS.warning,
  },
  rememberedBtn: {
    backgroundColor: EBBINGHAUS_COLORS.success,
  },
  rememberedBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#fff',
  },
  waitingReviewBtn: {
    backgroundColor: 'rgba(0,0,0,0.08)',
    flex: 1,
  },
  waitingReviewText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#999',
    textAlign: 'center',
  },
  addContentBtn: {
    backgroundColor: EBBINGHAUS_COLORS.primary,
  },
  addContentBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#fff',
  },
  taskInfoBadge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 12,
  },
  taskInfoText: {
    fontSize: 13,
    fontWeight: '500',
  },
  addContentInput: {
    minHeight: 150,
    fontSize: 15,
    lineHeight: 24,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  addContentActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalContentBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  addContentCancelBtn: {
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  addContentCancelBtnText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  addContentSubmitBtn: {
    backgroundColor: EBBINGHAUS_COLORS.primary,
  },
  addContentSubmitBtnText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: '500',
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
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  editBtnSingle: {
    backgroundColor: EBBINGHAUS_COLORS.primary + '20',
  },
  editBtnText: {
    fontSize: 13,
    color: EBBINGHAUS_COLORS.primary,
    fontWeight: '500',
  },
  saveBtn: {
    backgroundColor: EBBINGHAUS_COLORS.success,
  },
  saveBtnText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '500',
  },
  cancelBtn: {
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  cancelBtnText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  closeButton: {
    fontSize: 28,
    opacity: 0.6,
  },
  contentScroll: {
    marginBottom: 20,
  },
  contentText: {
    fontSize: 15,
    lineHeight: 24,
  },
  contentInput: {
    flex: 1,
    minHeight: 200,
    fontSize: 15,
    lineHeight: 24,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  // 浮动添加按钮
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
  // 添加复习任务弹窗
  addReminderModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40,
  },
  addReminderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  addReminderTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  addReminderInput: {
    minHeight: 100,
    fontSize: 15,
    lineHeight: 24,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  addReminderActions: {
    flexDirection: 'row',
    gap: 12,
  },
  addReminderBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  addReminderCancelBtn: {
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  addReminderCancelBtnText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  addReminderSubmitBtn: {
    backgroundColor: EBBINGHAUS_COLORS.primary,
  },
  addReminderSubmitBtnText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: '600',
  },
  // 复习时间表弹窗样式
  scheduleBtn: {
    backgroundColor: EBBINGHAUS_COLORS.secondary + '20',
  },
  scheduleBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: EBBINGHAUS_COLORS.secondary,
  },
  scheduleModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  scheduleTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  scheduleSubtitle: {
    fontSize: 14,
    opacity: 0.7,
    maxWidth: 250,
  },
  scheduleInfo: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  scheduleInfoText: {
    fontSize: 13,
    textAlign: 'center',
  },
  scheduleList: {
    flex: 1,
  },
  scheduleItem: {
    flexDirection: 'row',
    marginBottom: 0,
  },
  timelineContainer: {
    width: 40,
    alignItems: 'center',
  },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  currentDot: {
    color: '#fff',
    fontSize: 12,
  },
  dotNumber: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    minHeight: 60,
    marginVertical: 4,
  },
  scheduleContent: {
    flex: 1,
    marginLeft: 12,
    marginBottom: 16,
    padding: 14,
    borderRadius: 12,
  },
  scheduleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  scheduleLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  currentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  currentBadgeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  completedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  completedBadgeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  scheduleTimeLabel: {
    fontSize: 13,
    opacity: 0.7,
    marginBottom: 4,
  },
  scheduleDate: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  relativeDate: {
    fontSize: 12,
    opacity: 0.6,
    fontWeight: '400',
  },
  retentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  retentionLabel: {
    fontSize: 12,
    opacity: 0.7,
  },
  retentionBarContainer: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 3,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  retentionBar: {
    height: '100%',
    borderRadius: 3,
  },
  retentionValue: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 36,
    textAlign: 'right',
  },
  scheduleFooter: {
    paddingTop: 16,
    borderTopWidth: 1,
    marginTop: 8,
  },
  footerText: {
    fontSize: 13,
    opacity: 0.8,
    textAlign: 'center',
  },
});
