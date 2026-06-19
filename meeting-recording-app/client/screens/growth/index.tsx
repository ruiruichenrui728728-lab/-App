import React, { useState, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { CheckInStorage } from '@/utils/checkInStorage';
import { LearningApi } from '@/utils/learningApi';
import dayjs from 'dayjs';

export default function GrowthDiaryScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [consecutiveDays, setConsecutiveDays] = useState(0);
  const [todayProgress, setTodayProgress] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [totalCards, setTotalCards] = useState(0);
  const [masteryRate, setMasteryRate] = useState(0);
  const [isCheckedIn, setIsCheckedIn] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const days = await CheckInStorage.getConsecutiveDays();
      setConsecutiveDays(days);

      const overview = await LearningApi.getOverview();
      if (overview) {
        setStreakDays(overview.streak_days);
        setTotalCards(overview.total_cards);
        setMasteryRate(overview.mastery_rate);
        setIsCheckedIn(!!overview.today_check_in);

        const totalToday = overview.cards_to_review_today + overview.questions_to_review_today;
        const completedToday = overview.today_check_in
          ? overview.today_check_in.cards_reviewed + overview.today_check_in.questions_solved
          : 0;
        const progress = totalToday > 0
          ? Math.round((completedToday / totalToday) * 100)
          : (overview.today_check_in ? 100 : 0);
        setTodayProgress(progress);
      }
    } catch (error) {
      console.error('加载成长数据失败:', error);
    }
  };

  const handleCheckIn = async () => {
    if (isCheckedIn) {
      Alert.alert('提示', '今天已经打卡啦！');
      return;
    }
    try {
      await CheckInStorage.syncCheckInWithTasks([]);
      setIsCheckedIn(true);
      setConsecutiveDays((prev) => prev + 1);
      Alert.alert('打卡成功！', '继续保持，你是最棒的！');
    } catch (error) {
      Alert.alert('错误', '打卡失败，请重试');
    }
  };

  const quickActions = [
    { icon: 'list-check', title: '学习任务', color: '#D4A574', bgColor: '#FFF5EB', iconBg: '#F0D9BE', size: 'large', route: '/study' },
    { icon: 'pencil', title: '记笔记', color: '#9B59B6', bgColor: '#F9EEFF', iconBg: '#E4D1EE', route: '/learning-flow/notes' },
    { icon: 'albums', title: '知识卡片', color: '#3498DB', bgColor: '#EFF7FF', iconBg: '#CDE2F5', route: '/learning-flow/cards' },
    { icon: 'alert-circle', title: '错题本', color: '#E74C3C', bgColor: '#FFEFEF', iconBg: '#F5CDCD', route: '/learning-flow/wrong-questions' },
    { icon: 'calendar', title: '打卡记录', color: '#27AE60', bgColor: '#EAFAF3', iconBg: '#B8EED4', route: '/learning-flow/check-in' },
  ];

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>成长日记</ThemedText>
          <ThemedText style={styles.subtitle}>记录每一步成长</ThemedText>
        </View>

        <View style={[styles.checkInCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.checkInHeader}>
            <View>
              <ThemedText style={styles.dateText}>{dayjs().format('MM月DD日')}</ThemedText>
              <ThemedText style={styles.weekdayText}>{dayjs().format('dddd')}</ThemedText>
            </View>
            <View style={styles.streakContainer}>
              <ThemedText style={styles.streakNumber}>{consecutiveDays}</ThemedText>
              <ThemedText style={styles.streakLabel}>连续天数</ThemedText>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.checkInButton, { backgroundColor: isCheckedIn ? '#00b894' : theme.primary }]}
            onPress={handleCheckIn}
          >
            <FontAwesome6 name={isCheckedIn ? 'check-circle' : 'fingerprint'} size={20} color="#fff" />
            <ThemedText style={styles.checkInButtonText}>
              {isCheckedIn ? '今日已打卡' : '立即打卡'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.statNumber}>{todayProgress}%</ThemedText>
            <ThemedText style={styles.statLabel}>今日进度</ThemedText>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.statNumber}>{streakDays}</ThemedText>
            <ThemedText style={styles.statLabel}>学习 streak</ThemedText>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.statNumber}>{totalCards}</ThemedText>
            <ThemedText style={styles.statLabel}>知识卡片</ThemedText>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.statNumber}>{masteryRate}%</ThemedText>
            <ThemedText style={styles.statLabel}>掌握率</ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>学习工具</ThemedText>
          
          {/* 学习任务 - 大卡片 */}
          <TouchableOpacity
            style={[styles.taskCard, { backgroundColor: '#FFF5EB' }]}
            onPress={() => router.push('/study')}
            activeOpacity={0.75}
          >
            <View style={[styles.taskIconContainer, { backgroundColor: '#F0D9BE' }]}>
              <FontAwesome6 name="list-check" size={28} color="#D4A574" solid />
            </View>
            <View style={styles.taskContent}>
              <ThemedText style={[styles.taskTitle, { color: '#B8834A' }]}>学习任务</ThemedText>
              <ThemedText style={[styles.taskSubtitle, { color: '#C4A078' }]}>管理每日学习计划 · 跟踪进度</ThemedText>
              <View style={styles.taskBadge}>
                <FontAwesome6 name="arrow-right" size={12} color="#C4956A" />
                <ThemedText style={[styles.taskBadgeText, { color: '#C4956A' }]}>立即查看</ThemedText>
              </View>
            </View>
            <FontAwesome6 name="chevron-right" size={20} color="#D4A574" style={{ opacity: 0.35 }} />
          </TouchableOpacity>

          {/* 其他小工具 */}
          <View style={styles.quickActionsRow}>
            {quickActions.slice(1).map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.quickAction, { backgroundColor: item.bgColor }]}
                onPress={() => router.push(item.route)}
                activeOpacity={0.75}
              >
                <View style={[styles.quickActionIconWrap, { backgroundColor: item.iconBg }]}>
                  <FontAwesome6 name={item.icon as any} size={18} color={item.color} solid />
                </View>
                <ThemedText style={[styles.quickActionText, { color: item.color }]}>
                  {item.title}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>AI 助手</ThemedText>
          <View style={styles.aiActionsRow}>
            <TouchableOpacity
              style={[styles.aiAction, { backgroundColor: '#6c5ce720' }]}
              onPress={() => router.push('/ai-builder')}
            >
              <FontAwesome6 name="brain" size={20} color="#6c5ce7" />
              <ThemedText style={[styles.aiActionText, { color: '#6c5ce7' }]}>AI 建构</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.aiAction, { backgroundColor: '#6c5ce720' }]}
              onPress={() => router.push('/study')}
            >
              <FontAwesome6 name="robot" size={20} color="#6c5ce7" />
              <ThemedText style={[styles.aiActionText, { color: '#6c5ce7' }]}>AI 问答</ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.planCard, { backgroundColor: theme.cardBackground }]}
          onPress={() => router.push('/learning-flow/plans')}
        >
          <View style={styles.planLeft}>
            <FontAwesome6 name="clipboard-list" size={24} color={theme.primary} />
            <View style={styles.planText}>
              <ThemedText style={styles.planTitle}>复习计划</ThemedText>
              <ThemedText style={styles.planSubtitle}>查看今日复习任务</ThemedText>
            </View>
          </View>
          <FontAwesome6 name="chevron-right" size={18} color={theme.textSecondary} />
        </TouchableOpacity>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.6, marginTop: 4 },
  checkInCard: {
    marginHorizontal: 16, padding: 20, borderRadius: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  checkInHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  dateText: { fontSize: 20, fontWeight: '700' },
  weekdayText: { fontSize: 14, opacity: 0.6, marginTop: 2 },
  streakContainer: { alignItems: 'center' },
  streakNumber: { fontSize: 32, fontWeight: '800', color: '#F5A623' },
  streakLabel: { fontSize: 12, opacity: 0.6 },
  checkInButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, gap: 8 },
  checkInButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  statsRow: { flexDirection: 'row', marginHorizontal: 16, marginTop: 16, gap: 8 },
  statCard: { flex: 1, alignItems: 'center', padding: 12, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  statNumber: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 11, opacity: 0.6, marginTop: 4 },
  section: { marginTop: 24, paddingHorizontal: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  quickActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickAction: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, gap: 8, flex: 1, minWidth: '45%' },
  quickActionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  quickActionText: { fontSize: 14, fontWeight: '600' },
  
  // 学习任务大卡片
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F5E6D3',
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  taskIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 3,
  },
  taskSubtitle: {
    fontSize: 13,
    opacity: 0.7,
    marginBottom: 8,
  },
  taskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#FFF9F0',
  },
  taskBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  aiActionsRow: { flexDirection: 'row', gap: 12 },
  aiAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12, gap: 8 },
  aiActionText: { fontSize: 15, fontWeight: '600' },
  planCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 24, padding: 16, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  planLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planText: { gap: 2 },
  planTitle: { fontSize: 16, fontWeight: '700' },
  planSubtitle: { fontSize: 13, opacity: 0.6 },
});
