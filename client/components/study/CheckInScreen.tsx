import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Text,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { CheckInStorage } from '@/utils/checkInStorage';
import { TaskStorage } from '@/utils/taskStorage';
import { Calendar } from './Calendar';
import { AchievementCard } from './AchievementCard';
import { CheckInRecord, Achievement, WeeklySummary } from '@/types/checkIn';
import dayjs from 'dayjs';

// 激励话语表情
const MOTIVATION_EMOJIS = ['🌟', '💪', '✨', '🚀', '🏆', '📈', '💫', '🎯', '🌈', '😊', '🎓', '😎'];

export const CheckInScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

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

  // 加载数据
  const loadData = async () => {
    console.log('[CheckIn] loadData called');
    try {
      // 加载日历数据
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

      // 加载连续天数
      const days = await CheckInStorage.getConsecutiveDays();
      setConsecutiveDays(days);

      // 加载今日打卡
      const today = await CheckInStorage.getTodayRecord();
      setTodayRecord(today);

      // 加载周总结
      const summary = await CheckInStorage.getWeeklySummary();
      setWeeklySummary(summary);

      // 加载成就
      const achievementList = await CheckInStorage.getAchievements();
      setAchievements(achievementList);
      
      console.log('[CheckIn] loadData completed, todayRecord:', today);
    } catch (error) {
      console.error('[CheckIn] loadData error:', error);
    }
  };

  useEffect(() => {
    console.log('[CheckIn] Component mounted');
    loadData();
  }, []);

  // 执行打卡
  const handleCheckIn = useCallback(async () => {
    console.log('[CheckIn] handleCheckIn called, isCheckingIn:', isCheckingIn);
    if (isCheckingIn) {
      console.log('[CheckIn] Already checking in, skipping');
      return;
    }
    
    setIsCheckingIn(true);
    console.log('[CheckIn] Starting check-in process...');
    
    try {
      // 获取今天完成的任务
      const tasks = await TaskStorage.getTasks();
      console.log('[CheckIn] Tasks loaded:', tasks.length);
      
      const today = dayjs().format('YYYY-MM-DD');
      const completedToday = tasks.filter(
        (t) =>
          t.status === 'completed' &&
          t.completedAt &&
          dayjs(t.completedAt).format('YYYY-MM-DD') === today
      );
      
      console.log('[CheckIn] Completed today:', completedToday.length);

      if (completedToday.length === 0) {
        console.log('[CheckIn] No tasks completed today, showing alert');
        setCustomAlert({ title: 'Check-in Failed', message: t('checkIn.noTasksToday') || 'Please complete at least one task first!' });
        setIsCheckingIn(false);
        return;
      }

      console.log('[CheckIn] Performing check-in...');
      const completedIds = completedToday.map((t) => t.id);
      const record = await CheckInStorage.checkIn(completedIds);
      setTodayRecord(record);

      // 显示随机激励话语
      setMotivationMessage(getRandomMotivation());
      hideMotivationAfterDelay();

      // 检查是否有新成就解锁
      const updatedAchievements = await CheckInStorage.getAchievements();
      const newAchievements = updatedAchievements.filter(
        (a, i) => a.unlocked && !achievements[i].unlocked
      );

      if (newAchievements.length > 0) {
        setCustomAlert({ 
          title: '🎉 ' + t('checkIn.checkInSuccess'), 
          message: `Today: ${completedToday.length} tasks!\n\nNew Achievement:\n${newAchievements.map((a) => `${a.icon} ${a.title}`).join('\n')}` 
        });
      } else {
        setCustomAlert({ 
          title: '🎉 ' + t('checkIn.checkInSuccess'), 
          message: `Today: ${completedToday.length} tasks!` 
        });
      }

      loadData();
      console.log('[CheckIn] Check-in completed successfully');
    } catch (error) {
      console.error('[CheckIn] Check-in error:', error);
      setCustomAlert({ title: 'Error', message: 'Check-in failed. Please try again.' });
    } finally {
      setIsCheckingIn(false);
    }
  }, [isCheckingIn, achievements, t]);

  // 获取未解锁的成就数量
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  // 使用 Pressable 替代 TouchableOpacity (更好的 Web 兼容性)
  const CheckInButton = Platform.OS === 'web' ? Pressable : Pressable;

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 标题 */}
        <View style={styles.titleBar}>
          <ThemedText style={styles.title}>{t('checkIn.title')}</ThemedText>
        </View>

        {/* 测试按钮 - 使用 onClick */}
          <View style={{ marginTop: 10, alignItems: 'center' }}>
            <Pressable
              style={{
                backgroundColor: '#ff6b6b',
                paddingVertical: 8,
                paddingHorizontal: 16,
                borderRadius: 8,
              }}
              // @ts-ignore - Web 兼容性
              onClick={() => {
                console.log('[CheckIn] Test button pressed!');
                setCustomAlert({ title: 'Test', message: 'Button works!' });
              }}
            >
              <Text style={{ color: '#fff', fontSize: 14 }}>Test Button</Text>
            </Pressable>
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

          <Pressable
            style={({ pressed }) => [
              styles.checkInButton,
              {
                backgroundColor: todayRecord
                  ? '#00b894'
                  : theme.primary,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            // @ts-ignore - Web 兼容性
            onClick={handleCheckIn}
          >
            <Text style={styles.checkInButtonText}>
              {todayRecord ? '✓ ' + t('checkIn.checkedIn') : t('checkIn.checkInNow')}
            </Text>
          </Pressable>

          {todayRecord && (
            <View style={styles.todayStats}>
              <ThemedText style={styles.todayStatsText}>
                Today: {todayRecord.completedTaskCount} tasks
              </ThemedText>
            </View>
          )}
        </View>

        {/* 激励横幅 */}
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

        {/* 周总结卡片 */}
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

        {/* 日历 */}
        <ThemedText style={styles.sectionHeader}>📅 {t('checkIn.calendar')}</ThemedText>
        <Calendar
          currentMonth={currentMonth}
          onMonthChange={setCurrentMonth}
          calendarData={calendarData}
        />

        {/* 成就入口 */}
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

        {/* 成就列表 */}
        {showAchievements && (
          <View style={styles.achievementsList}>
            {achievements.map((achievement) => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </View>
        )}

        {/* 底部留白 */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* 自定义提示框 */}
      {customAlert && (
        <View style={styles.customAlertOverlay}>
          <View style={styles.customAlertBox}>
            <Text style={styles.customAlertTitle}>{customAlert.title}</Text>
            <Text style={styles.customAlertMessage}>{customAlert.message}</Text>
            <Pressable
              style={styles.customAlertButton}
              // @ts-ignore
              onClick={() => setCustomAlert(null)}
            >
              <Text style={styles.customAlertButtonText}>OK</Text>
            </Pressable>
          </View>
        </View>
      )}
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
  checkInButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  checkInButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  todayStats: {
    marginTop: 12,
    alignItems: 'center',
  },
  todayStatsText: {
    fontSize: 13,
    opacity: 0.7,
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
  // 自定义提示框样式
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
  customAlertButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
