/**
 * 打卡记录页面 - 对接后端 API
 * 展示打卡日历、统计数据和成就
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { CheckInApi, CardsApi, WrongQuestionsApi } from '../../utils/learningApi';
import type { CheckIn, CheckInStats } from '../../utils/learningApi';
import dayjs from 'dayjs';

// ==================== 类型 ====================

interface DayCell {
  date: string;
  day: number;
  isToday: boolean;
  isCheckedIn: boolean;
  cardsReviewed: number;
  questionsSolved: number;
}

// ==================== 工具函数 ====================

function getMonthDays(year: number, month: number): DayCell[] {
  const today = dayjs().format('YYYY-MM-DD');
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  
  const cells: DayCell[] = [];
  
  // 补齐前面的空单元格
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ date: '', day: 0, isToday: false, isCheckedIn: false, cardsReviewed: 0, questionsSolved: 0 });
  }
  
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({
      date,
      day: d,
      isToday: date === today,
      isCheckedIn: false,
      cardsReviewed: 0,
      questionsSolved: 0,
    });
  }
  
  return cells;
}

// ==================== 组件 ====================

export default function CheckInScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();

  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [isCheckedInToday, setIsCheckedInToday] = useState(false);
  const [stats, setStats] = useState<CheckInStats | null>(null);
  const [calendarData, setCalendarData] = useState<DayCell[]>([]);
  const [selectedMonth, setSelectedMonth] = useState({ year: dayjs().year(), month: dayjs().month() });
  const [history, setHistory] = useState<CheckIn[]>([]);

  // ==================== 加载数据 ====================

  const loadData = useCallback(async () => {
    try {
      const [checkInStats, calendar, todayStatus, checkInHistory] = await Promise.all([
        CheckInApi.getStats().catch(() => null),
        CheckInApi.getCalendar(selectedMonth.year, selectedMonth.month + 1).catch(() => null),
        CheckInApi.getTodayStatus().catch(() => null),
        CheckInApi.getHistory(30).catch(() => []),
      ]);

      setStats(checkInStats);
      setIsCheckedInToday(!!todayStatus);

      // 构建日历数据
      const days = getMonthDays(selectedMonth.year, selectedMonth.month);
      if (calendar?.checked_days) {
        const checkedSet = new Set(calendar.checked_days);
        days.forEach(cell => {
          if (cell.day > 0 && checkedSet.has(cell.day)) {
            cell.isCheckedIn = true;
          }
        });
      }
      setCalendarData(days);
      setHistory(checkInHistory);
    } catch (error) {
      console.error('加载打卡数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ==================== 打卡 ====================

  const handleCheckIn = async () => {
    if (isCheckedInToday) {
      Alert.alert('已打卡', '今天已经打过卡了！');
      return;
    }
    if (checkingIn) return;
    setCheckingIn(true);
    try {
      await CheckInApi.checkIn();
      setIsCheckedInToday(true);
      Alert.alert('🎉 打卡成功！', '继续保持，明天见！');
      loadData();
    } catch (error: any) {
      Alert.alert('打卡失败', error.message || '请稍后重试');
    } finally {
      setCheckingIn(false);
    }
  };

  // ==================== 月份切换 ====================

  const changeMonth = (delta: number) => {
    setSelectedMonth(prev => {
      let newMonth = prev.month + delta;
      let newYear = prev.year;
      if (newMonth < 0) { newMonth = 11; newYear--; }
      if (newMonth > 11) { newMonth = 0; newYear++; }
      return { year: newYear, month: newMonth };
    });
  };

  // ==================== 加载状态 ====================

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>打卡记录</ThemedText>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </ThemedView>
    );
  }

  // ==================== 渲染 ====================

  return (
    <ThemedView style={styles.container}>
      {/* 顶部导航 */}
      <View style={[styles.header, { backgroundColor: theme.cardBackground }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>打卡记录</ThemedText>
        <View style={styles.headerRight} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* 打卡按钮 */}
        <TouchableOpacity
          style={[
            styles.checkInButton,
            {
              backgroundColor: isCheckedInToday ? '#00b894' : theme.primary,
              opacity: isCheckedInToday ? 0.8 : 1,
            },
          ]}
          onPress={handleCheckIn}
          disabled={checkingIn || isCheckedInToday}
        >
          <Ionicons
            name={isCheckedInToday ? 'checkmark-circle' : 'add-circle'}
            size={26}
            color="#fff"
          />
          <Text style={styles.checkInText}>
            {checkingIn ? '打卡中...' : isCheckedInToday ? '今日已打卡' : '立即打卡'}
          </Text>
        </TouchableOpacity>

        {/* 统计卡片 */}
        {stats && (
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
              <Ionicons name="flame" size={24} color="#FFE66D" />
              <ThemedText style={styles.statNumber}>{stats.current_streak}</ThemedText>
              <ThemedText style={styles.statLabel}>当前连续</ThemedText>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
              <Ionicons name="trophy" size={24} color="#4D96FF" />
              <ThemedText style={styles.statNumber}>{stats.longest_streak}</ThemedText>
              <ThemedText style={styles.statLabel}>最高记录</ThemedText>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
              <Ionicons name="library" size={24} color="#6BCB77" />
              <ThemedText style={styles.statNumber}>{stats.total_cards_reviewed}</ThemedText>
              <ThemedText style={styles.statLabel}>累计卡片</ThemedText>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
              <Ionicons name="help-circle" size={24} color="#9B59B6" />
              <ThemedText style={styles.statNumber}>{stats.total_questions_solved}</ThemedText>
              <ThemedText style={styles.statLabel}>累计错题</ThemedText>
            </View>
          </View>
        )}

        {/* 本周数据 */}
        {stats && (
          <View style={[styles.weeklyCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.sectionTitle}>📅 本周概览</ThemedText>
            <View style={styles.weeklyRow}>
              <View style={styles.weeklyItem}>
                <ThemedText style={styles.weeklyNumber}>{stats.this_week_days}</ThemedText>
                <ThemedText style={styles.weeklyLabel}>本周打卡</ThemedText>
              </View>
              <View style={styles.weeklyItem}>
                <ThemedText style={styles.weeklyNumber}>{stats.this_month_days}</ThemedText>
                <ThemedText style={styles.weeklyLabel}>本月打卡</ThemedText>
              </View>
              <View style={styles.weeklyItem}>
                <ThemedText style={styles.weeklyNumber}>{stats.total_days}</ThemedText>
                <ThemedText style={styles.weeklyLabel}>累计天数</ThemedText>
              </View>
            </View>
          </View>
        )}

        {/* 日历 */}
        <View style={styles.calendarSection}>
          {/* 月份切换 */}
          <View style={styles.monthHeader}>
            <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthBtn}>
              <Ionicons name="chevron-back" size={20} color={theme.text} />
            </TouchableOpacity>
            <ThemedText style={styles.monthTitle}>
              {selectedMonth.year}年{selectedMonth.month + 1}月
            </ThemedText>
            <TouchableOpacity onPress={() => changeMonth(1)} style={styles.monthBtn}>
              <Ionicons name="chevron-forward" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* 星期头 */}
          <View style={styles.weekHeader}>
            {['日', '一', '二', '三', '四', '五', '六'].map((d, i) => (
              <Text key={i} style={styles.weekDayText}>{d}</Text>
            ))}
          </View>

          {/* 日期网格 */}
          <View style={styles.calendarGrid}>
            {calendarData.map((cell, i) => (
              <View key={i} style={styles.dayCell}>
                {cell.day > 0 ? (
                  <View
                    style={[
                      styles.dayCircle,
                      cell.isCheckedIn && styles.dayChecked,
                      cell.isToday && styles.dayToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        cell.isCheckedIn && styles.dayNumberChecked,
                        cell.isToday && styles.dayNumberToday,
                      ]}
                    >
                      {cell.day}
                    </Text>
                    {cell.isCheckedIn && (
                      <Ionicons name="checkmark" size={10} color="#fff" style={styles.dayCheckIcon} />
                    )}
                  </View>
                ) : (
                  <View style={styles.dayCircle} />
                )}
              </View>
            ))}
          </View>
        </View>

        {/* 打卡历史列表 */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <ThemedText style={styles.sectionTitle}>📋 最近打卡</ThemedText>
            {history.slice(0, 10).map((item, i) => (
              <View key={i} style={[styles.historyItem, { backgroundColor: theme.cardBackground }]}>
                <View>
                  <ThemedText style={styles.historyDate}>
                    {dayjs(item.date).format('MM月DD日 dddd')}
                  </ThemedText>
                  <ThemedText style={styles.historyDetail}>
                    卡片 {item.cards_reviewed} · 错题 {item.questions_solved}
                  </ThemedText>
                </View>
                <ThemedText style={styles.historyStreak}>🔥 {item.streak_days}天</ThemedText>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // 导航
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  backButton: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerRight: { width: 40 },

  // 打卡按钮
  checkInButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    margin: 16, padding: 18, borderRadius: 18, gap: 10,
  },
  checkInText: { color: '#fff', fontSize: 18, fontWeight: '700' },

  // 统计
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 8, marginBottom: 12 },
  statCard: {
    width: '47.5%', alignItems: 'center', padding: 16, borderRadius: 16, gap: 6,
  },
  statNumber: { fontSize: 26, fontWeight: '700' },
  statLabel: { fontSize: 12, opacity: 0.6 },

  // 本周
  weeklyCard: { marginHorizontal: 16, padding: 16, borderRadius: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  weeklyRow: { flexDirection: 'row', justifyContent: 'space-around' },
  weeklyItem: { alignItems: 'center' },
  weeklyNumber: { fontSize: 22, fontWeight: '700' },
  weeklyLabel: { fontSize: 12, opacity: 0.6, marginTop: 4 },

  // 日历
  calendarSection: { marginHorizontal: 16, marginBottom: 16 },
  monthHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 12,
  },
  monthBtn: { padding: 8 },
  monthTitle: { fontSize: 16, fontWeight: '700' },
  weekHeader: { flexDirection: 'row', marginBottom: 8 },
  weekDayText: {
    flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', opacity: 0.5,
  },
  calendarGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    backgroundColor: 'rgba(0,0,0,0.02)', borderRadius: 16, padding: 8,
  },
  dayCell: {
    width: '14.28%', alignItems: 'center', paddingVertical: 6,
  },
  dayCircle: {
    width: 36, height: 36, borderRadius: 18,
    justifyContent: 'center', alignItems: 'center',
  },
  dayChecked: { backgroundColor: '#6BCB77' },
  dayToday: {
    backgroundColor: 'transparent',
    borderWidth: 2, borderColor: '#4D96FF',
  },
  dayNumber: { fontSize: 14, fontWeight: '500' },
  dayNumberChecked: { color: '#fff' },
  dayNumberToday: { fontWeight: '700' },
  dayCheckIcon: { position: 'absolute', bottom: -2, right: -2 },

  // 历史
  historySection: { paddingHorizontal: 16, marginBottom: 16 },
  historyItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 14, borderRadius: 12, marginBottom: 8,
  },
  historyDate: { fontSize: 14, fontWeight: '600' },
  historyDetail: { fontSize: 12, opacity: 0.6, marginTop: 2 },
  historyStreak: { fontSize: 14, fontWeight: '700', color: '#F5A623' },
});
