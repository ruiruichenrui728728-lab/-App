import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import dayjs from 'dayjs';

interface CalendarDay {
  date: string; // YYYY-MM-DD
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  hasCheckIn: boolean;
  checkInComplete?: number; // 0-1 完成率
  // 新增：复习提醒数据
  reviewCount?: number; // 该天需要复习的任务数量
  hasReview?: boolean; // 是否有复习任务
}

interface CalendarProps {
  currentMonth: Date;
  onMonthChange: (date: Date) => void;
  calendarData: Map<string, { completedTaskCount: number; totalTaskCount: number }>;
  // 新增：复习提醒数据
  reviewData?: Map<string, { count: number; tasks: { taskTitle: string; subject: string }[] }>;
  onDayPress?: (date: string) => void;
}

export const Calendar: React.FC<CalendarProps> = ({
  currentMonth,
  onMonthChange,
  calendarData,
  reviewData,
  onDayPress,
}) => {
  const { theme } = useTheme();

  // 艾宾浩斯曲线颜色
  const EBBINGHAUS_COLORS = {
    primary: '#6C5CE7',
    review: '#00CEC9',
  };

  // 获取日历数据
  const getCalendarDays = (): CalendarDay[] => {
    const startOfMonth = dayjs(currentMonth).startOf('month');
    const endOfMonth = dayjs(currentMonth).endOf('month');
    const startDay = startOfMonth.day(); // 0-6
    const daysInMonth = endOfMonth.date();
    const today = dayjs().format('YYYY-MM-DD');

    const days: CalendarDay[] = [];

    // 上个月的剩余天数
    const prevMonth = startOfMonth.subtract(1, 'month');
    const daysInPrevMonth = prevMonth.daysInMonth();
    for (let i = startDay - 1; i >= 0; i--) {
      const date = prevMonth.date(daysInPrevMonth - i).format('YYYY-MM-DD');
      const record = calendarData.get(date);
      const review = reviewData?.get(date);
      days.push({
        date,
        day: daysInPrevMonth - i,
        isCurrentMonth: false,
        isToday: date === today,
        hasCheckIn: !!record,
        checkInComplete: record
          ? record.totalTaskCount > 0
            ? record.completedTaskCount / record.totalTaskCount
            : 0
          : undefined,
        reviewCount: review?.count,
        hasReview: !!review && review.count > 0,
      });
    }

    // 当前月的天数
    for (let i = 1; i <= daysInMonth; i++) {
      const date = startOfMonth.date(i).format('YYYY-MM-DD');
      const record = calendarData.get(date);
      const review = reviewData?.get(date);
      days.push({
        date,
        day: i,
        isCurrentMonth: true,
        isToday: date === today,
        hasCheckIn: !!record,
        checkInComplete: record
          ? record.totalTaskCount > 0
            ? record.completedTaskCount / record.totalTaskCount
            : 0
          : undefined,
        reviewCount: review?.count,
        hasReview: !!review && review.count > 0,
      });
    }

    // 下个月的天数，补齐到42天（6行）
    const remainingDays = 42 - days.length;
    const nextMonth = endOfMonth.add(1, 'day');
    for (let i = 1; i <= remainingDays; i++) {
      const date = nextMonth.date(i).format('YYYY-MM-DD');
      const record = calendarData.get(date);
      const review = reviewData?.get(date);
      days.push({
        date,
        day: i,
        isCurrentMonth: false,
        isToday: date === today,
        hasCheckIn: !!record,
        checkInComplete: record
          ? record.totalTaskCount > 0
            ? record.completedTaskCount / record.totalTaskCount
            : 0
          : undefined,
        reviewCount: review?.count,
        hasReview: !!review && review.count > 0,
      });
    }

    return days;
  };

  const calendarDays = getCalendarDays();
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  const handlePrevMonth = () => {
    onMonthChange(dayjs(currentMonth).subtract(1, 'month').toDate());
  };

  const handleNextMonth = () => {
    onMonthChange(dayjs(currentMonth).add(1, 'month').toDate());
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.cardBackground }]}>
      {/* 月份导航 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handlePrevMonth} style={styles.navButton}>
          <ThemedText style={styles.navText}>‹</ThemedText>
        </TouchableOpacity>
        <ThemedText style={styles.monthTitle}>
          {dayjs(currentMonth).format('YYYY年M月')}
        </ThemedText>
        <TouchableOpacity onPress={handleNextMonth} style={styles.navButton}>
          <ThemedText style={styles.navText}>›</ThemedText>
        </TouchableOpacity>
      </View>

      {/* 星期标题 */}
      <View style={styles.weekRow}>
        {weekDays.map((day, index) => (
          <View key={index} style={styles.weekCell}>
            <ThemedText style={styles.weekText}>{day}</ThemedText>
          </View>
        ))}
      </View>

      {/* 日期网格 */}
      <View style={styles.daysGrid}>
        {calendarDays.map((day, index) => {
          // 计算完成率百分比显示
          const showPercentage = day.checkInComplete !== undefined && day.checkInComplete > 0 && day.checkInComplete < 1;
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.dayCell,
                day.isToday && styles.todayCell,
                day.isToday && { borderColor: theme.primary },
              ]}
              onPress={() => onDayPress?.(day.date)}
              disabled={!day.isCurrentMonth}
            >
              {/* 外层容器 */}
              <View style={styles.dayContent}>
                {/* 背景层 */}
                <View style={[styles.progressBackground, { backgroundColor: theme.background }]}>
                  {/* 完成率填充层（从下往上） */}
                  {day.checkInComplete !== undefined && day.checkInComplete > 0 && (
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: day.checkInComplete === 1
                            ? '#00b894'
                            : (day.checkInComplete ?? 0) >= 0.5
                              ? '#f39c12'
                              : '#fdcb6e',
                          height: `${Math.round((day.checkInComplete ?? 0) * 100)}%`,
                        },
                      ]}
                    />
                  )}
                  {/* 百分比文字 */}
                  {showPercentage && day.checkInComplete !== undefined && (
                    <View style={styles.percentContainer}>
                      <Text style={[styles.percentText, { color: (day.checkInComplete ?? 0) >= 0.5 ? '#fff' : '#333' }]}>
                        {Math.round((day.checkInComplete ?? 0) * 100)}%
                      </Text>
                    </View>
                  )}
                </View>
                {/* 日期数字（100%完成时显示在顶部） */}
                <Text
                  style={[
                    styles.dayText,
                    !day.isCurrentMonth && styles.otherMonthText,
                    day.isToday && styles.todayText,
                    day.checkInComplete === 1 && styles.completedText,
                    (day.checkInComplete ?? 0) > 0 && (day.checkInComplete ?? 0) < 1 && styles.inProgressText,
                  ]}
                >
                  {day.day}
                </Text>
                {/* 100%完成标记 */}
                {day.checkInComplete === 1 && (
                  <View style={styles.checkMarkContainer}>
                    <Text style={styles.checkMark}>✓</Text>
                  </View>
                )}
              </View>
              {/* 复习提醒指示器 */}
              {day.hasReview && day.reviewCount && day.reviewCount > 0 && (
                <View style={styles.reviewBadge}>
                  <ThemedText style={styles.reviewBadgeText}>{day.reviewCount}</ThemedText>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 图例 */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#00b894' }]} />
          <ThemedText style={styles.legendText}>100%</ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#f39c12' }]} />
          <ThemedText style={styles.legendText}>≥50%</ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#fdcb6e' }]} />
          <ThemedText style={styles.legendText}>{'<50%'}</ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: EBBINGHAUS_COLORS.review + '60' }]} />
          <ThemedText style={styles.legendText}>复习</ThemedText>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  navButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navText: {
    fontSize: 24,
    opacity: 0.6,
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  weekText: {
    fontSize: 13,
    opacity: 0.6,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 2,
  },
  todayCell: {
    borderWidth: 2,
    borderRadius: 10,
  },
  dayContent: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  progressFill: {
    width: '100%',
    borderRadius: 8,
  },
  percentContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  percentText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  dayText: {
    fontSize: 14,
    fontWeight: '600',
    zIndex: 1,
  },
  otherMonthText: {
    opacity: 0.3,
  },
  todayText: {
    fontWeight: '800',
  },
  completedText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  inProgressText: {
    color: '#333',
    fontWeight: 'bold',
  },
  checkMarkContainer: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#00b894',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkMark: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  // 复习提醒指示器
  reviewBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#00CEC9',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  reviewBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '700',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    opacity: 0.7,
  },
});
