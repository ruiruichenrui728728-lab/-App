import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Text,
  Platform,
  Modal,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { useGuestMode } from '@/contexts/GuestModeContext';
import { CheckInStorage } from '@/utils/checkInStorage';
import { TaskStorage } from '@/utils/taskStorage';
import { Calendar } from './Calendar';
import { AchievementCard } from './AchievementCard';
import { CheckInRecord, Achievement, WeeklySummary } from '@/types/checkIn';
import { ReviewReminderStorage } from '@/utils/reviewReminderStorage';
import { ReviewReminder, MicroHabit } from '@/types/studyTask';
import { MicroHabitStorage } from '@/utils/microHabitStorage';
import { MicroHabitCard } from './MicroHabitCard';
import { MicroHabitManager } from './MicroHabitManager';
import dayjs from 'dayjs';

// 激励话语表情
const MOTIVATION_EMOJIS = ['🌟', '💪', '✨', '🚀', '🏆', '📈', '💫', '🎯', '🌈', '😊', '🎓', '😎'];

export const CheckInScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { recordFeatureUsage } = useGuestMode();

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [calendarData, setCalendarData] = useState<
    Map<string, { completedTaskCount: number; totalTaskCount: number }>
  >(new Map());
  const [consecutiveDays, setConsecutiveDays] = useState(0);
  const [todayRecord, setTodayRecord] = useState<CheckInRecord | null>(null);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [showAchievements, setShowAchievements] = useState(false);
  const [motivationMessage, setMotivationMessage] = useState<{ text: string; emoji: string } | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [customAlert, setCustomAlert] = useState<{ title: string; message: string } | null>(null);
  
  // 复习提醒相关状态
  const [reviewData, setReviewData] = useState<
    Map<string, { count: number; tasks: { taskTitle: string; subject: string; nextReviewTime: string }[] }>
  >(new Map());
  const [showDayDetailModal, setShowDayDetailModal] = useState(false);
  const [selectedDayData, setSelectedDayData] = useState<{
    date: string;
    checkIn?: { completedTaskCount: number; totalTaskCount: number };
    reviews?: { taskTitle: string; subject: string; nextReviewTime: string }[];
  } | null>(null);

  // 微习惯相关状态
  const [microHabits, setMicroHabits] = useState<MicroHabit[]>([]);
  const [showMicroHabitManager, setShowMicroHabitManager] = useState(false);
  const [editingHabit, setEditingHabit] = useState<MicroHabit | null>(null);

  // 获取随机激励话语
  const getRandomMotivation = () => {
    const messages = t('motivation').split('|');
    const randomIndex = Math.floor(Math.random() * messages.length);
    return {
      text: messages[randomIndex],
      emoji: MOTIVATION_EMOJIS[randomIndex % MOTIVATION_EMOJIS.length],
    };
  };

  // 3秒后隐藏激励横幅
  const hideMotivationAfterDelay = () => {
    setTimeout(() => {
      setMotivationMessage(null);
    }, 3000);
  };

  // 获取当月复习提醒数据
  const loadReviewDataForMonth = async (month: Date) => {
    try {
      const reminders = await ReviewReminderStorage.getReminders();
      const monthStart = dayjs(month).startOf('month');
      const monthEnd = dayjs(month).endOf('month');
      
      const reviewMap = new Map<
        string,
        { count: number; tasks: { taskTitle: string; subject: string; nextReviewTime: string }[] }
      >();

      reminders.forEach((reminder: ReviewReminder) => {
        // 查找在这个月需要复习的时间点
        reminder.reviewTimes.forEach((point) => {
          const reviewDate = dayjs(point.reviewAt).format('YYYY-MM-DD');
          const reviewDateDay = dayjs(point.reviewAt);
          
          // 检查是否在当前月的范围内
          if (reviewDateDay.isAfter(monthStart.subtract(1, 'day')) && reviewDateDay.isBefore(monthEnd.add(1, 'day'))) {
            if (!point.isCompleted) {
              const existing = reviewMap.get(reviewDate);
              if (existing) {
                existing.count += 1;
                existing.tasks.push({
                  taskTitle: reminder.taskTitle,
                  subject: reminder.subject,
                  nextReviewTime: dayjs(point.reviewAt).format('HH:mm'),
                });
              } else {
                reviewMap.set(reviewDate, {
                  count: 1,
                  tasks: [{
                    taskTitle: reminder.taskTitle,
                    subject: reminder.subject,
                    nextReviewTime: dayjs(point.reviewAt).format('HH:mm'),
                  }],
                });
              }
            }
          }
        });
      });

      setReviewData(reviewMap);
    } catch (error) {
      console.error('[CheckIn] loadReviewDataForMonth error:', error);
    }
  };

  // 加载数据
  const loadData = async () => {
    try {
      const records = await CheckInStorage.getRecords();
      const calendarMap = new Map<
        string,
        { completedTaskCount: number; totalTaskCount: number }
      >();
      records.forEach((record) => {
        calendarMap.set(record.date, {
          completedTaskCount: record.completedTaskCount,
          totalTaskCount: record.totalTaskCount,
        });
      });
      setCalendarData(calendarMap);

      const days = await CheckInStorage.getConsecutiveDays();
      setConsecutiveDays(days);

      const today = await CheckInStorage.getTodayRecord();
      setTodayRecord(today);

      const summary = await CheckInStorage.getWeeklySummary();
      setWeeklySummary(summary);

      const achievementList = await CheckInStorage.getAchievements();
      setAchievements(achievementList);

      // 加载微习惯
      const habits = await MicroHabitStorage.getHabits();
      setMicroHabits(habits);

      // 加载当月复习数据
      await loadReviewDataForMonth(currentMonth);
    } catch (error) {
      console.error('[CheckIn] loadData error:', error);
    }
  };

  // 微习惯打卡
  const handleMicroHabitCheckIn = async (habitId: string) => {
    await MicroHabitStorage.checkIn(habitId);
    const habits = await MicroHabitStorage.getHabits();
    setMicroHabits(habits);
  };

  // 打开微习惯编辑
  const handleEditMicroHabit = (habit: MicroHabit) => {
    setEditingHabit(habit);
  };

  useEffect(() => {
    loadData();
  }, []);

  // 点击日期查看详情
  const handleDayPress = async (date: string) => {
    const checkIn = calendarData.get(date);
    const review = reviewData.get(date);
    
    // 如果没有复习数据，获取该日期的复习详情
    let reviews: { taskTitle: string; subject: string; nextReviewTime: string }[] = [];
    if (!review) {
      const reminders = await ReviewReminderStorage.getReminders();
      reminders.forEach((reminder: ReviewReminder) => {
        reminder.reviewTimes.forEach((point) => {
          const reviewDate = dayjs(point.reviewAt).format('YYYY-MM-DD');
          if (reviewDate === date && !point.isCompleted) {
            reviews.push({
              taskTitle: reminder.taskTitle,
              subject: reminder.subject,
              nextReviewTime: dayjs(point.reviewAt).format('HH:mm'),
            });
          }
        });
      });
    } else {
      reviews = review.tasks.map(t => ({
        taskTitle: t.taskTitle,
        subject: t.subject,
        nextReviewTime: t.nextReviewTime,
      }));
    }

    setSelectedDayData({
      date,
      checkIn,
      reviews: reviews.length > 0 ? reviews : undefined,
    });
    setShowDayDetailModal(true);
  };

  // 执行打卡
  const handleCheckIn = useCallback(async () => {
    // 检查游客模式 - 超出次数后弹登录提示
    const canUse = recordFeatureUsage('checkin');
    if (!canUse) {
      return;
    }

    if (isCheckingIn) return;
    
    setIsCheckingIn(true);
    
    try {
      const tasks = await TaskStorage.getTasks();
      const today = dayjs().format('YYYY-MM-DD');
      const completedToday = tasks.filter(
        (t) =>
          t.status === 'completed' &&
          t.completedAt &&
          dayjs(t.completedAt).format('YYYY-MM-DD') === today
      );

      // 必须有完成任务才能打卡
      if (completedToday.length === 0) {
        setCustomAlert({ 
          title: '打卡失败', 
          message: '请先完成任务再来打卡吧！\n去完成任务页面添加并完成任务。' 
        });
        setIsCheckingIn(false);
        return;
      }

      const completedIds = completedToday.map((t) => t.id);
      const record = await CheckInStorage.checkIn(completedIds);
      setTodayRecord(record);

      setMotivationMessage(getRandomMotivation());
      hideMotivationAfterDelay();

      const updatedAchievements = await CheckInStorage.getAchievements();
      const newAchievements = updatedAchievements.filter(
        (a, i) => a.unlocked && !achievements[i].unlocked
      );

      if (newAchievements.length > 0) {
        setCustomAlert({ 
          title: '🎉 打卡成功！', 
          message: `今日完成 ${completedToday.length} 个任务！\n\n解锁新成就：\n${newAchievements.map((a) => `${a.icon} ${a.title}`).join('\n')}` 
        });
      } else {
        setCustomAlert({ 
          title: '🎉 打卡成功！', 
          message: `今日完成 ${completedToday.length} 个任务！\n继续保持哦！` 
        });
      }

      loadData();
    } catch (error) {
      console.error('[CheckIn] Check-in error:', error);
      setCustomAlert({ title: '错误', message: '打卡失败，请重试！' });
    } finally {
      setIsCheckingIn(false);
    }
  }, [isCheckingIn, achievements, recordFeatureUsage]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.titleBar}>
          <ThemedText style={styles.title}>{t('checkIn.title')}</ThemedText>
        </View>

        {/* 打卡卡片 */}
        <View style={[styles.checkInCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.checkInHeader}>
            <View>
              <ThemedText style={styles.dateText}>
                {dayjs().format('MM月DD日')}
              </ThemedText>
              <ThemedText style={styles.weekdayText}>
                {dayjs().format('dddd')}
              </ThemedText>
            </View>
            <View style={styles.streakContainer}>
              <ThemedText style={styles.streakNumber}>{consecutiveDays}</ThemedText>
              <ThemedText style={styles.streakLabel}>{t('checkIn.consecutiveDays')}</ThemedText>
            </View>
          </View>

          {/* 打卡按钮 */}
          <TouchableOpacity
            style={styles.checkInButton}
            onPress={handleCheckIn}
            activeOpacity={0.8}
          >
            <Text style={styles.checkInButtonIcon}>📝</Text>
            <Text style={styles.checkInButtonText}>立即打卡</Text>
          </TouchableOpacity>

          <Text style={styles.checkInHint}>也可点击下方日历中的今日日期完成打卡</Text>

          {todayRecord && (
            <View style={styles.todayStats}>
              <ThemedText style={styles.todayStatsText}>
                今日完成: {todayRecord.completedTaskCount} 个任务 ✓
              </ThemedText>
            </View>
          )}
        </View>

        {motivationMessage && (
          <View style={styles.motivationBanner}>
            <ThemedText style={styles.motivationEmoji}>
              {motivationMessage.emoji}
            </ThemedText>
            <ThemedText style={styles.motivationText}>
              {motivationMessage.text}
            </ThemedText>
          </View>
        )}

        {weeklySummary && (
          <View style={[styles.weeklyCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.sectionTitle}>📊 {t('checkIn.weeklySummary')}</ThemedText>
            <View style={styles.weeklyStats}>
              <View style={styles.weeklyStatItem}>
                <ThemedText style={[styles.weeklyStatNumber, { color: theme.primary }]}>
                  {weeklySummary.checkInDays}
                </ThemedText>
                <ThemedText style={styles.weeklyStatLabel}>{t('checkIn.checkInDays')}</ThemedText>
              </View>
              <View style={styles.weeklyStatItem}>
                <ThemedText style={[styles.weeklyStatNumber, { color: '#00b894' }]}>
                  {weeklySummary.totalTasksCompleted}
                </ThemedText>
                <ThemedText style={styles.weeklyStatLabel}>{t('checkIn.tasksCompleted')}</ThemedText>
              </View>
              <View style={styles.weeklyStatItem}>
                <ThemedText style={[styles.weeklyStatNumber, { color: '#fdcb6e' }]}>
                  {weeklySummary.completionRate}%
                </ThemedText>
                <ThemedText style={styles.weeklyStatLabel}>{t('checkIn.completionRate')}</ThemedText>
              </View>
            </View>
          </View>
        )}

        {/* 微习惯养成打卡区域 */}
        <View style={styles.microHabitHeader}>
          <ThemedText style={styles.sectionHeader}>🌱 微习惯养成</ThemedText>
          <TouchableOpacity
            style={[styles.manageHabitBtn, { backgroundColor: theme.primary + '15' }]}
            onPress={() => setShowMicroHabitManager(true)}
          >
            <Text style={[styles.manageHabitText, { color: theme.primary }]}>
              管理习惯
            </Text>
          </TouchableOpacity>
        </View>

        {microHabits.length === 0 ? (
          <View style={[styles.emptyMicroHabit, { backgroundColor: theme.cardBackground }]}>
            <Text style={styles.emptyHabitIcon}>🌱</Text>
            <ThemedText style={styles.emptyHabitTitle}>还没有微习惯</ThemedText>
            <ThemedText style={styles.emptyHabitSubtitle}>
              培养小习惯，成就大未来
            </ThemedText>
            <ThemedText style={styles.emptyHabitDesc}>
              每个习惯以10天为一个小周期，一年共有36个周期
            </ThemedText>
            <TouchableOpacity
              style={[styles.addHabitBtn, { backgroundColor: theme.primary }]}
              onPress={() => setShowMicroHabitManager(true)}
            >
              <Text style={styles.addHabitBtnText}>+ 添加第一个习惯</Text>
            </TouchableOpacity>
          </View>
        ) : (
          microHabits.map((habit) => (
            <MicroHabitCard
              key={habit.id}
              habit={habit}
              onCheckIn={handleMicroHabitCheckIn}
              onManage={() => setShowMicroHabitManager(true)}
            />
          ))
        )}

        <ThemedText style={styles.sectionHeader}>📅 {t('checkIn.calendar')}</ThemedText>
        <Calendar
          currentMonth={currentMonth}
          onMonthChange={(date) => {
            setCurrentMonth(date);
            loadReviewDataForMonth(date);
          }}
          calendarData={calendarData}
          reviewData={reviewData}
          onDayPress={handleDayPress}
        />

        <Pressable
          style={[styles.achievementHeader, { backgroundColor: theme.cardBackground }]}
          onPress={() => setShowAchievements(!showAchievements)}
        >
          <View style={styles.achievementTitleRow}>
            <ThemedText style={styles.sectionTitle}>🏆 {t('checkIn.achievements')}</ThemedText>
            <ThemedText style={styles.achievementCount}>
              {unlockedCount}/{achievements.length}
            </ThemedText>
          </View>
          <ThemedText style={styles.expandIcon}>
            {showAchievements ? '▲' : '▼'}
          </ThemedText>
        </Pressable>

        {showAchievements && (
          <View style={styles.achievementsList}>
            {achievements.map((achievement) => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* 自定义提示框 */}
      {customAlert && (
        <View style={styles.customAlertOverlay}>
          <View style={styles.customAlertBox}>
            <Text style={styles.customAlertTitle}>{customAlert.title}</Text>
            <Text style={styles.customAlertMessage}>{customAlert.message}</Text>
            {Platform.OS === 'web' ? (
              <button
                style={styles.customAlertButtonWeb}
                onClick={() => setCustomAlert(null)}
              >
                OK
              </button>
            ) : (
              <Pressable
                style={styles.customAlertButton}
                onPress={() => setCustomAlert(null)}
              >
                <Text style={styles.customAlertButtonText}>OK</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {/* 日期详情弹窗 */}
      <Modal
        visible={showDayDetailModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDayDetailModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.dayDetailModal, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.dayDetailHeader}>
              <View>
                <ThemedText style={styles.dayDetailTitle}>日期详情</ThemedText>
                <ThemedText style={styles.dayDetailDate}>
                  {selectedDayData && dayjs(selectedDayData.date).format('YYYY年MM月DD日')}
                </ThemedText>
              </View>
              <TouchableOpacity onPress={() => setShowDayDetailModal(false)}>
                <Text style={styles.closeButton}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* 复习提醒 */}
              {selectedDayData?.reviews && selectedDayData.reviews.length > 0 ? (
                <View style={styles.dayDetailSection}>
                  <View style={styles.dayDetailSectionHeader}>
                    <ThemedText style={styles.dayDetailSectionTitle}>
                      🧠 复习提醒 ({selectedDayData.reviews.length}个任务)
                    </ThemedText>
                  </View>
                  {selectedDayData.reviews.map((review, index) => (
                    <View key={index} style={styles.reviewItem}>
                      <View style={styles.reviewItemHeader}>
                        <ThemedText style={styles.reviewTaskTitle} numberOfLines={2}>
                          {review.taskTitle}
                        </ThemedText>
                        <ThemedText style={styles.reviewTime}>
                          {review.nextReviewTime}
                        </ThemedText>
                      </View>
                      <ThemedText style={styles.reviewSubject}>
                        科目：{review.subject}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              ) : (
                <ThemedText style={styles.noDataText}>
                  暂无复习提醒
                </ThemedText>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 微习惯管理弹窗 */}
      <MicroHabitManager
        visible={showMicroHabitManager}
        onClose={() => {
          setShowMicroHabitManager(false);
          setEditingHabit(null);
        }}
        onHabitsChange={async () => {
          const habits = await MicroHabitStorage.getHabits();
          setMicroHabits(habits);
        }}
        editingHabit={editingHabit}
        onEditHabit={setEditingHabit}
      />
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  titleBar: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  checkInCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  motivationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: '#fdcb6e15',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fdcb6e30',
  },
  motivationEmoji: {
    fontSize: 28,
    marginRight: 12,
  },
  motivationText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f39c12',
    flex: 1,
    textAlign: 'center',
  },
  checkInHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  dateText: {
    fontSize: 28,
    fontWeight: '700',
  },
  weekdayText: {
    fontSize: 15,
    opacity: 0.7,
    marginTop: 4,
  },
  streakContainer: {
    alignItems: 'center',
    backgroundColor: '#fdcb6e15',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  streakNumber: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f39c12',
  },
  streakLabel: {
    fontSize: 11,
    opacity: 0.7,
    marginTop: 2,
  },
  checkInTip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.03)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 8,
  },
  checkInTipIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  checkInTipText: {
    fontSize: 14,
    opacity: 0.7,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4A574',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 12,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  checkInButtonIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  checkInButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  checkInHint: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginTop: 10,
  },
  todayStats: {
    marginTop: 12,
    alignItems: 'center',
  },
  todayStatsText: {
    fontSize: 14,
    color: '#00b894',
    fontWeight: '600',
  },
  weeklyCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
  },
  weeklyStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  weeklyStatItem: {
    alignItems: 'center',
  },
  weeklyStatNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  weeklyStatLabel: {
    fontSize: 12,
    opacity: 0.7,
    marginTop: 4,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '600',
    marginHorizontal: 20,
    marginBottom: 8,
    marginTop: 8,
  },
  // 微习惯相关样式
  microHabitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 8,
    marginTop: 16,
  },
  manageHabitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  manageHabitText: {
    fontSize: 13,
    fontWeight: '500',
  },
  emptyMicroHabit: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyHabitIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyHabitTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyHabitSubtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 4,
  },
  emptyHabitDesc: {
    fontSize: 12,
    opacity: 0.5,
    marginBottom: 16,
    textAlign: 'center',
  },
  addHabitBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  addHabitBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  achievementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  achievementTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  achievementCount: {
    fontSize: 13,
    opacity: 0.7,
  },
  expandIcon: {
    fontSize: 12,
    opacity: 0.6,
  },
  achievementsList: {
    marginTop: 8,
  },
  customAlertOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  customAlertBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    marginHorizontal: 32,
    maxWidth: 320,
    width: '80%',
  },
  customAlertTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    textAlign: 'center',
    marginBottom: 12,
  },
  customAlertMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 24,
  },
  customAlertButton: {
    backgroundColor: '#007AFF',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  customAlertButtonWeb: {
    backgroundColor: '#007AFF',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderWidth: 0,
    cursor: 'pointer',
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    width: '100%' as any,
  },
  customAlertButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // 日期详情弹窗样式
  dayDetailModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '70%',
  },
  dayDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  dayDetailTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  dayDetailDate: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 4,
  },
  closeButton: {
    fontSize: 28,
    opacity: 0.6,
  },
  dayDetailSection: {
    marginBottom: 20,
  },
  dayDetailSectionHeader: {
    marginBottom: 12,
  },
  dayDetailSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  reviewItem: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  reviewItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  reviewTaskTitle: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  reviewTime: {
    fontSize: 13,
    color: '#00CEC9',
    fontWeight: '500',
  },
  reviewSubject: {
    fontSize: 13,
    opacity: 0.7,
  },
  noDataText: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
    paddingVertical: 20,
  },
});
