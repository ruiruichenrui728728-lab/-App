import React, { useState, useEffect, useCallback, useRef } from 'react';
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

  // Web 环境的按钮引用
  const webButtonRef = useRef<HTMLButtonElement>(null);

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
    } catch (error) {
      console.error('[CheckIn] loadData error:', error);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // 执行打卡
  const handleCheckIn = useCallback(async () => {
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
  }, [isCheckingIn, achievements]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  // Web 环境下使用原生 HTML button
  const renderCheckInButton = () => {
    if (Platform.OS === 'web') {
      return (
        <button
          ref={webButtonRef}
          style={{
            width: '100%',
            padding: '14px',
            borderRadius: '12px',
            backgroundColor: todayRecord ? '#00b894' : theme.primary,
            border: 'none',
            cursor: 'pointer',
            color: '#fff',
            fontSize: '16px',
            fontWeight: '600',
          }}
          onClick={handleCheckIn}
        >
          {todayRecord ? '✓ ' + (t('checkIn.checkedIn') || 'Checked In') : (t('checkIn.checkInNow') || 'Check In Now')}
        </button>
      );
    }

    return (
      <Pressable
        style={({ pressed }) => [
          styles.checkInButton,
          {
            backgroundColor: todayRecord ? '#00b894' : theme.primary,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
        onPress={handleCheckIn}
      >
        <Text style={styles.checkInButtonText}>
          {todayRecord ? '✓ ' + (t('checkIn.checkedIn') || 'Checked In') : (t('checkIn.checkInNow') || 'Check In Now')}
        </Text>
      </Pressable>
    );
  };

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

          {renderCheckInButton()}

          {todayRecord && (
            <View style={styles.todayStats}>
              <ThemedText style={styles.todayStatsText}>
                Today: {todayRecord.completedTaskCount} tasks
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

        <ThemedText style={styles.sectionHeader}>📅 {t('checkIn.calendar')}</ThemedText>
        <Calendar
          currentMonth={currentMonth}
          onMonthChange={setCurrentMonth}
          calendarData={calendarData}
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
                style={{
                  backgroundColor: '#007AFF',
                  borderRadius: 10,
                  paddingTop: 12,
                  paddingBottom: 12,
                  paddingLeft: 24,
                  paddingRight: 24,
                  border: 'none',
                  cursor: 'pointer',
                  color: '#fff',
                  fontSize: 16,
                  fontWeight: '600',
                  width: '100%',
                }}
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
