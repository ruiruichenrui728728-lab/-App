import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/contexts/AuthContext';
import { useFontSize } from '@/contexts/FontSizeContext';
import dayjs from 'dayjs';

interface DayData {
  date: string;
  day_name: string;
  is_today: boolean;
  is_past: boolean;
  cards_reviewed: number;
  questions_solved: number;
  time_spent: number; // 分钟
  notes_created: number;
  new_cards: number;
}

interface SummaryData {
  notes: { total: number; processed: number };
  cards: { total: number; mastered: number; total_reviews: number };
  wrong_questions: { total: number; mastered: number };
  check_ins: {
    total_days: number;
    longest_streak: number;
    total_time_minutes: number;
    total_time_hours: number;
  };
}

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

// 格式化分钟为可读时间
function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0分钟';
  if (minutes < 60) return `${minutes}分钟`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}小时${m}分钟` : `${h}小时`;
}

export default function LearningDataScreen() {
  const { token } = useAuth();
  const { scale } = useFontSize();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [weeklyData, setWeeklyData] = useState<DayData[]>([]);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const s = useMemo(() => makeStyles(scale), [scale]);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (!token) return;

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const [weeklyRes, summaryRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/learning/stats/weekly`, { headers }),
        fetch(`${API_BASE_URL}/api/v1/learning/stats/summary`, { headers }),
      ]);

      if (weeklyRes.ok) {
        const wData = await weeklyRes.json();
        setWeeklyData(wData.daily_data || []);
      }

      if (summaryRes.ok) {
        const sData = await summaryRes.json();
        setSummary(sData);
      }
    } catch (e) {
      setError('加载失败，请下拉刷新重试');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <Screen>
        <View style={s.loadingContainer}>
          <ActivityIndicator size="large" color="#D4A853" />
        </View>
      </Screen>
    );
  }

  // 计算本周总时长
  const weekTotalMinutes = weeklyData.reduce((sum, d) => sum + (d.time_spent || 0), 0);

  // 获取今日数据
  const todayData = weeklyData.find(d => d.is_today);

  return (
    <Screen>
      <ScrollView
        style={s.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} tintColor="#D4A853" />
        }
      >
        {/* ===== 顶部标题 ===== */}
        <View style={s.header}>
          <FontAwesome6 name="chart-line" size={22} color="#D4A853" />
          <Text style={s.headerTitle}>学习数据</Text>
        </View>

        {error && (
          <View style={s.errorBox}>
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}

        {/* ===== 总览卡片 ===== */}
        <View style={s.overviewRow}>
          <View style={s.overviewCard}>
            <FontAwesome6 name="calendar-check" size={20} color="#D4A853" />
            <Text style={s.overviewNumber}>
              {summary?.check_ins?.total_days || 0}
            </Text>
            <Text style={s.overviewLabel}>累计学习天数</Text>
          </View>
          <View style={[s.overviewCard, s.overviewCardMiddle]}>
            <FontAwesome6 name="clock" size={20} color="#D4A853" />
            <Text style={s.overviewNumber}>
              {summary?.check_ins?.total_time_hours || 0}h
            </Text>
            <Text style={s.overviewLabel}>累计学习时长</Text>
          </View>
          <View style={s.overviewCard}>
            <FontAwesome6 name="fire" size={20} color="#D4A853" />
            <Text style={s.overviewNumber}>
              {summary?.check_ins?.longest_streak || 0}
            </Text>
            <Text style={s.overviewLabel}>最长连续天数</Text>
          </View>
        </View>

        {/* ===== 今日学习 ===== */}
        <View style={s.todayCard}>
          <Text style={s.todayTitle}>📅 今日学习</Text>
          <View style={s.todayStats}>
            <View style={s.todayStatItem}>
              <Text style={s.todayStatNumber}>
                {todayData?.time_spent ? formatDuration(todayData.time_spent) : '0分钟'}
              </Text>
              <Text style={s.todayStatLabel}>学习时长</Text>
            </View>
            <View style={s.todayDivider} />
            <View style={s.todayStatItem}>
              <Text style={s.todayStatNumber}>
                {todayData?.cards_reviewed || 0}
              </Text>
              <Text style={s.todayStatLabel}>复习卡片</Text>
            </View>
            <View style={s.todayDivider} />
            <View style={s.todayStatItem}>
              <Text style={s.todayStatNumber}>
                {todayData?.questions_solved || 0}
              </Text>
              <Text style={s.todayStatLabel}>解答错题</Text>
            </View>
          </View>
        </View>

        {/* ===== 本周每日详情 ===== */}
        <View style={s.weekSection}>
          <Text style={s.sectionTitle}>
            本周学习记录
            <Text style={s.weekTotalText}>  共 {formatDuration(weekTotalMinutes)}</Text>
          </Text>

          <View style={s.weekList}>
            {weeklyData.map((day, index) => {
              const isToday = day.is_today;
              const hasData = day.time_spent > 0 || day.cards_reviewed > 0;

              return (
                <View
                  key={day.date}
                  style={[
                    s.weekItem,
                    isToday && s.weekItemToday,
                    index === weeklyData.length - 1 && s.weekItemLast,
                  ]}
                >
                  {/* 日期列 */}
                  <View style={s.dateColumn}>
                    <Text style={[s.dayName, isToday && s.dayNameToday]}>
                      {day.day_name}
                    </Text>
                    <Text style={[s.dayDate, isToday && s.dayDateToday]}>
                      {dayjs(day.date).format('MM/DD')}
                    </Text>
                    {isToday && <View style={s.todayDot} />}
                  </View>

                  {/* 数据列 */}
                  {hasData ? (
                    <View style={s.dataColumn}>
                      <View style={s.dataRow}>
                        <FontAwesome6 name="clock" size={12} color="#999" />
                        <Text style={s.dataValue}>{formatDuration(day.time_spent)}</Text>
                      </View>
                      <View style={s.dataRow}>
                        <FontAwesome6 name="layer-group" size={12} color="#999" />
                        <Text style={s.dataValue}>{day.cards_reviewed} 卡片</Text>
                      </View>
                      {day.questions_solved > 0 && (
                        <View style={s.dataRow}>
                          <FontAwesome6 name="circle-question" size={12} color="#999" />
                          <Text style={s.dataValue}>{day.questions_solved} 错题</Text>
                        </View>
                      )}
                    </View>
                  ) : (
                    <Text style={s.noData}>暂无学习记录</Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* ===== 累计统计 ===== */}
        {summary && (
          <View style={s.summarySection}>
            <Text style={s.sectionTitle}>累计统计</Text>
            <View style={s.summaryGrid}>
              <View style={s.summaryItem}>
                <Text style={s.summaryNumber}>{summary.cards.total}</Text>
                <Text style={s.summaryLabel}>总卡片</Text>
              </View>
              <View style={s.summaryItem}>
                <Text style={s.summaryNumber}>{summary.cards.mastered}</Text>
                <Text style={s.summaryLabel}>已掌握</Text>
              </View>
              <View style={s.summaryItem}>
                <Text style={s.summaryNumber}>{summary.cards.total_reviews}</Text>
                <Text style={s.summaryLabel}>总复习次数</Text>
              </View>
              <View style={s.summaryItem}>
                <Text style={s.summaryNumber}>{summary.notes.total}</Text>
                <Text style={s.summaryLabel}>总笔记</Text>
              </View>
              <View style={s.summaryItem}>
                <Text style={s.summaryNumber}>{summary.wrong_questions.total}</Text>
                <Text style={s.summaryLabel}>错题总数</Text>
              </View>
              <View style={s.summaryItem}>
                <Text style={s.summaryNumber}>{summary.wrong_questions.mastered}</Text>
                <Text style={s.summaryLabel}>已掌握错题</Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (scale: number) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ===== 头部 =====
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: Math.round(20 * scale),
    fontWeight: 'bold',
    color: '#1F2937',
  },

  errorBox: {
    backgroundColor: '#FEF2F2',
    marginHorizontal: 20,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: {
    color: '#DC2626',
    fontSize: Math.round(13 * scale),
    textAlign: 'center',
  },

  // ===== 总览卡片 =====
  overviewRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 8,
    gap: 10,
  },
  overviewCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  overviewCardMiddle: {},
  overviewNumber: {
    fontSize: Math.round(22 * scale),
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 8,
  },
  overviewLabel: {
    fontSize: Math.round(11 * scale),
    color: '#9CA3AF',
    marginTop: 4,
  },

  // ===== 今日学习 =====
  todayCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 14,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  todayTitle: {
    fontSize: Math.round(16 * scale),
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 14,
  },
  todayStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  todayStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  todayStatNumber: {
    fontSize: Math.round(18 * scale),
    fontWeight: 'bold',
    color: '#D4A853',
  },
  todayStatLabel: {
    fontSize: Math.round(12 * scale),
    color: '#9CA3AF',
    marginTop: 4,
  },
  todayDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#F3F4F6',
  },

  // ===== 本周 =====
  weekSection: {
    marginHorizontal: 20,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: Math.round(15 * scale),
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  weekTotalText: {
    fontSize: Math.round(13 * scale),
    fontWeight: '400',
    color: '#D4A853',
  },
  weekList: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  weekItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  weekItemToday: {
    backgroundColor: '#FEF9ED',
  },
  weekItemLast: {
    borderBottomWidth: 0,
  },
  dateColumn: {
    width: 60,
    alignItems: 'center',
  },
  dayName: {
    fontSize: Math.round(14 * scale),
    fontWeight: '500',
    color: '#6B7280',
  },
  dayNameToday: {
    color: '#D4A853',
    fontWeight: '700',
  },
  dayDate: {
    fontSize: Math.round(11 * scale),
    color: '#9CA3AF',
    marginTop: 2,
  },
  dayDateToday: {
    color: '#D4A853',
  },
  todayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D4A853',
    marginTop: 4,
  },
  dataColumn: {
    flex: 1,
    marginLeft: 16,
    gap: 4,
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dataValue: {
    fontSize: Math.round(13 * scale),
    color: '#4B5563',
  },
  noData: {
    flex: 1,
    marginLeft: 16,
    fontSize: Math.round(13 * scale),
    color: '#D1D5DB',
  },

  // ===== 累计统计 =====
  summarySection: {
    marginHorizontal: 20,
    marginTop: 20,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryItem: {
    width: '47.5%' as any,
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryNumber: {
    fontSize: Math.round(22 * scale),
    fontWeight: 'bold',
    color: '#D4A853',
  },
  summaryLabel: {
    fontSize: Math.round(12 * scale),
    color: '#9CA3AF',
    marginTop: 4,
  },
});
