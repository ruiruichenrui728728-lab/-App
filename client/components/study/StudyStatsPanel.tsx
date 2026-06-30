/**
 * 自习时间统计面板
 * 本周柱状图 · 日趋势 · 总览统计
 */
import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  ScrollView,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { DailyFocusStats } from '@/utils/studyRoomStorage';
import dayjs from 'dayjs';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface StudyStatsPanelProps {
  weeklyStats: DailyFocusStats[];
  todayStats: DailyFocusStats | null;
  totalMinutes: number;
  totalSessions: number;
  streakDays: number;
}

export function StudyStatsPanel({
  weeklyStats,
  todayStats,
  totalMinutes,
  totalSessions,
  streakDays,
}: StudyStatsPanelProps) {
  const { theme } = useTheme();
  const { palette } = useSkin();

  const todayFocus = todayStats?.totalFocusMinutes ?? 0;
  const todayCompleted = todayStats?.completedSessions ?? 0;
  const todayTotal = todayStats?.totalSessions ?? 0;

  const weekTotal = weeklyStats.reduce((s, d) => s + d.totalFocusMinutes, 0);
  const weekSessions = weeklyStats.reduce((s, d) => s + d.completedSessions, 0);
  const maxDayMinutes = Math.max(1, ...weeklyStats.map((d) => d.totalFocusMinutes));

  // 日平均
  const activeDays = weeklyStats.filter((d) => d.totalFocusMinutes > 0).length;
  const avgDaily = activeDays > 0 ? Math.round(weekTotal / activeDays) : 0;

  // 格式化总时长
  const formatTotal = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  // 今日时段分布（模拟数据，实际可扩展）
  const timeSlots = [
    { label: '上午', range: '6:00-12:00', percent: 35, color: '#F39C12' },
    { label: '下午', range: '12:00-18:00', percent: 40, color: '#3498DB' },
    { label: '晚上', range: '18:00-24:00', percent: 25, color: '#9B59B6' },
  ];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {/* ===== 今日概览卡片 ===== */}
      <View style={[styles.todayCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        <ThemedText style={styles.cardTitle}>📋 今日概览</ThemedText>
        <View style={styles.todayGrid}>
          <View style={[styles.todayItem, { backgroundColor: '#FFF5EB' }]}>
            <FontAwesome6 name="clock" size={18} color="#E67E22" solid />
            <ThemedText style={[styles.todayNum, { color: '#E67E22' }]}>
              {todayFocus}
            </ThemedText>
            <ThemedText style={[styles.todayLabel, { color: '#C07830' }]}>
              今日分钟
            </ThemedText>
          </View>
          <View style={[styles.todayItem, { backgroundColor: '#EAFAF3' }]}>
            <FontAwesome6 name="circle-check" size={18} color="#27AE60" solid />
            <ThemedText style={[styles.todayNum, { color: '#27AE60' }]}>
              {todayCompleted}/{todayTotal}
            </ThemedText>
            <ThemedText style={[styles.todayLabel, { color: '#1E7A42' }]}>
              完成番茄
            </ThemedText>
          </View>
          <View style={[styles.todayItem, { backgroundColor: '#F0F6FF' }]}>
            <FontAwesome6 name="fire" size={18} color="#E74C3C" solid />
            <ThemedText style={[styles.todayNum, { color: '#E74C3C' }]}>
              {streakDays}
            </ThemedText>
            <ThemedText style={[styles.todayLabel, { color: '#C0392B' }]}>
              连续天数
            </ThemedText>
          </View>
        </View>
      </View>

      {/* ===== 本周柱状图 ===== */}
      <View style={[styles.chartCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        <View style={styles.chartHeader}>
          <ThemedText style={styles.cardTitle}>📊 本周专注时长</ThemedText>
          <View style={styles.weekTotalBadge}>
            <ThemedText style={[styles.weekTotalText, { color: palette.primary }]}>
              共 {formatTotal(weekTotal)}
            </ThemedText>
          </View>
        </View>

        {/* 柱状图区域 */}
        <View style={styles.barChart}>
          {/* Y轴刻度 */}
          <View style={styles.yAxis}>
            <ThemedText style={styles.yLabel}>{maxDayMinutes}</ThemedText>
            <ThemedText style={styles.yLabel}>{Math.round(maxDayMinutes * 0.67)}</ThemedText>
            <ThemedText style={styles.yLabel}>{Math.round(maxDayMinutes * 0.33)}</ThemedText>
            <ThemedText style={styles.yLabel}>0</ThemedText>
          </View>

          {/* 柱子和网格 */}
          <View style={styles.barsArea}>
            {/* 水平网格线 */}
            <View style={styles.gridLine} />
            <View style={styles.gridLine} />
            <View style={styles.gridLine} />
            <View style={styles.gridLine} />

            {/* 柱子 */}
            <View style={styles.barsRow}>
              {weeklyStats.map((stat, i) => {
                const barHeight = stat.totalFocusMinutes > 0
                  ? Math.max(4, (stat.totalFocusMinutes / maxDayMinutes) * 100)
                  : 0;
                const isToday = stat.date === dayjs().format('YYYY-MM-DD');
                const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
                const dayOfWeek = dayjs(stat.date).day();
                const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                return (
                  <View key={stat.date} style={styles.barItem}>
                    {/* 数值标签 */}
                    {stat.totalFocusMinutes > 0 && (
                      <ThemedText
                        style={[
                          styles.barValue,
                          { color: isToday ? palette.primary : (theme.text + '88') },
                        ]}
                      >
                        {stat.totalFocusMinutes}
                      </ThemedText>
                    )}
                    {/* 柱子 */}
                    <View
                      style={[
                        styles.barTrack,
                        { backgroundColor: theme.text + '08' },
                      ]}
                    >
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${barHeight}%`,
                            backgroundColor: isToday
                              ? palette.primary
                              : isWeekend
                              ? palette.primary + '50'
                              : palette.primary + '80',
                          },
                        ]}
                      />
                    </View>
                    {/* 日期标签 */}
                    <ThemedText
                      style={[
                        styles.barDay,
                        {
                          color: isToday ? palette.primary : (theme.text + '60'),
                          fontWeight: isToday ? '700' : '400',
                        },
                      ]}
                    >
                      {dayNames[i]}
                    </ThemedText>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* 柱状图图例 */}
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: palette.primary }]} />
            <ThemedText style={styles.legendText}>今天</ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: palette.primary + '80' }]} />
            <ThemedText style={styles.legendText}>工作日</ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: palette.primary + '50' }]} />
            <ThemedText style={styles.legendText}>周末</ThemedText>
          </View>
        </View>
      </View>

      {/* ===== 总览统计 ===== */}
      <View style={[styles.summaryCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        <ThemedText style={styles.cardTitle}>🏆 总览</ThemedText>
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryItem, { borderRightColor: theme.text + '10', borderRightWidth: 1 }]}>
            <ThemedText style={[styles.summaryNum, { color: palette.primary }]}>
              {formatTotal(totalMinutes)}
            </ThemedText>
            <ThemedText style={styles.summaryLabel}>累计专注</ThemedText>
          </View>
          <View style={[styles.summaryItem, { borderRightColor: theme.text + '10', borderRightWidth: 1 }]}>
            <ThemedText style={[styles.summaryNum, { color: '#27AE60' }]}>
              {totalSessions}
            </ThemedText>
            <ThemedText style={styles.summaryLabel}>完成番茄</ThemedText>
          </View>
          <View style={[styles.summaryItem, { borderRightColor: theme.text + '10', borderRightWidth: 1 }]}>
            <ThemedText style={[styles.summaryNum, { color: '#E67E22' }]}>
              {avgDaily}m
            </ThemedText>
            <ThemedText style={styles.summaryLabel}>日均时长</ThemedText>
          </View>
          <View style={styles.summaryItem}>
            <ThemedText style={[styles.summaryNum, { color: '#9B59B6' }]}>
              {weekSessions}
            </ThemedText>
            <ThemedText style={styles.summaryLabel}>本周番茄</ThemedText>
          </View>
        </View>
      </View>

      {/* ===== 时段分布 ===== */}
      <View style={[styles.timeSlotCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        <ThemedText style={styles.cardTitle}>⏰ 时段分布</ThemedText>
        {timeSlots.map((slot) => (
          <View key={slot.label} style={styles.timeSlotItem}>
            <View style={styles.timeSlotLabel}>
              <FontAwesome6 name="clock" size={12} color={slot.color} solid />
              <ThemedText style={[styles.timeSlotText, { color: slot.color }]}>
                {slot.label}
              </ThemedText>
              <ThemedText style={styles.timeSlotRange}>{slot.range}</ThemedText>
            </View>
            <View style={styles.timeSlotBarBg}>
              <View
                style={[
                  styles.timeSlotBarFill,
                  { width: `${slot.percent}%`, backgroundColor: slot.color },
                ]}
              />
            </View>
            <ThemedText style={[styles.timeSlotPercent, { color: slot.color }]}>
              {slot.percent}%
            </ThemedText>
          </View>
        ))}
      </View>

      {/* ===== 番茄记录列表 ===== */}
      <View style={[styles.historyCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        <ThemedText style={styles.cardTitle}>📝 每日记录</ThemedText>
        {weeklyStats.filter((s) => s.totalFocusMinutes > 0).length === 0 ? (
          <View style={styles.emptyState}>
            <FontAwesome6 name="clock" size={32} color={theme.text + '30'} />
            <ThemedText style={styles.emptyText}>本周还没有专注记录</ThemedText>
            <ThemedText style={styles.emptyHint}>完成一个番茄钟来开始记录吧！</ThemedText>
          </View>
        ) : (
          weeklyStats
            .filter((s) => s.totalFocusMinutes > 0)
            .map((stat) => {
              const dayName = dayjs(stat.date).format('MM/DD ddd');
              const isToday = stat.date === dayjs().format('YYYY-MM-DD');
              return (
                <View
                  key={stat.date}
                  style={[
                    styles.historyItem,
                    isToday && { backgroundColor: palette.primary + '08' },
                  ]}
                >
                  <View style={styles.historyLeft}>
                    <View style={[styles.historyDot, { backgroundColor: isToday ? palette.primary : '#ddd' }]} />
                    <ThemedText style={[styles.historyDay, isToday && { color: palette.primary, fontWeight: '700' }]}>
                      {dayName}
                      {isToday && ' · 今天'}
                    </ThemedText>
                  </View>
                  <View style={styles.historyRight}>
                    <ThemedText style={[styles.historyMinutes, { color: palette.primary }]}>
                      {stat.totalFocusMinutes}分钟
                    </ThemedText>
                    <ThemedText style={styles.historySessions}>
                      {stat.completedSessions}/{stat.totalSessions} 番茄
                    </ThemedText>
                  </View>
                </View>
              );
            })
        )}
      </View>

      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
    paddingBottom: 40,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 14,
  },

  // ===== 今日概览 =====
  todayCard: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
  },
  todayGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  todayItem: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    gap: 4,
  },
  todayNum: {
    fontSize: 18,
    fontWeight: '800',
  },
  todayLabel: {
    fontSize: 10,
    fontWeight: '600',
  },

  // ===== 柱状图 =====
  chartCard: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  weekTotalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  weekTotalText: {
    fontSize: 13,
    fontWeight: '700',
  },
  barChart: {
    flexDirection: 'row',
    height: 160,
  },
  yAxis: {
    width: 30,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  yLabel: {
    fontSize: 10,
    opacity: 0.3,
  },
  barsArea: {
    flex: 1,
    position: 'relative',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingTop: 16,
  },
  barItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barValue: {
    fontSize: 10,
    fontWeight: '600',
  },
  barTrack: {
    width: '100%',
    maxWidth: 36,
    height: '100%',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
    minHeight: 4,
  },
  barDay: {
    fontSize: 11,
    marginTop: 2,
  },

  // 图例
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 12,
    paddingTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    opacity: 0.4,
  },

  // ===== 总览 =====
  summaryCard: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
  },
  summaryGrid: {
    flexDirection: 'row',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  summaryNum: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryLabel: {
    fontSize: 11,
    opacity: 0.45,
  },

  // ===== 时段分布 =====
  timeSlotCard: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
  },
  timeSlotItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  timeSlotLabel: {
    width: 110,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeSlotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  timeSlotRange: {
    fontSize: 11,
    opacity: 0.35,
    marginLeft: 4,
  },
  timeSlotBarBg: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.04)',
    overflow: 'hidden',
  },
  timeSlotBarFill: {
    height: 8,
    borderRadius: 4,
  },
  timeSlotPercent: {
    fontSize: 12,
    fontWeight: '700',
    width: 36,
    textAlign: 'right',
  },

  // ===== 每日记录 =====
  historyCard: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
  },
  emptyState: {
    alignItems: 'center',
    padding: 24,
    gap: 6,
  },
  emptyText: {
    fontSize: 14,
    opacity: 0.4,
  },
  emptyHint: {
    fontSize: 12,
    opacity: 0.25,
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 4,
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  historyDay: {
    fontSize: 14,
  },
  historyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyMinutes: {
    fontSize: 14,
    fontWeight: '700',
  },
  historySessions: {
    fontSize: 12,
    opacity: 0.35,
  },
});
