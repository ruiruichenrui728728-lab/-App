import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import { MicroHabit, calculateMicroHabitCycleProgress, MICRO_HABIT_CATEGORIES } from '@/types/studyTask';

interface MicroHabitCardProps {
  habit: MicroHabit;
  onCheckIn: (habitId: string) => void;
  onManage: () => void;
}

export const MicroHabitCard: React.FC<MicroHabitCardProps> = ({
  habit,
  onCheckIn,
  onManage,
}) => {
  const { theme } = useTheme();
  const progress = calculateMicroHabitCycleProgress(habit);
  const category = MICRO_HABIT_CATEGORIES.find((c) => c.id === habit.category) || MICRO_HABIT_CATEGORIES[0];
  const isCheckedToday = habit.completedDates.includes(new Date().toISOString().split('T')[0]);

  // 计算10天周期的完成情况
  const getCycleDays = () => {
    const days = [];
    const start = new Date(habit.createdAt);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + (progress.current - 1) * 10);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 10; i++) {
      const checkDate = new Date(start);
      checkDate.setDate(start.getDate() + i);
      const dateStr = checkDate.toISOString().split('T')[0];
      const isCompleted = habit.completedDates.includes(dateStr);
      const isToday = checkDate.getTime() === today.getTime();
      const isFuture = checkDate > today;

      days.push({ date: checkDate, isCompleted, isToday, isFuture, dayNum: i + 1 });
    }
    return days;
  };

  const cycleDays = getCycleDays();

  return (
    <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, { backgroundColor: habit.color + '20' }]}>
            <Text style={styles.iconText}>{category.icon}</Text>
          </View>
          <View style={styles.titleContainer}>
            <ThemedText style={styles.habitName}>{habit.name}</ThemedText>
            <ThemedText style={styles.cycleInfo}>
              第 {progress.current}/36 个十天 · 已完成{progress.completed}天
            </ThemedText>
          </View>
        </View>
        <TouchableOpacity style={styles.manageBtn} onPress={onManage}>
          <Text style={styles.manageIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* 10天周期进度 */}
      <View style={styles.cycleContainer}>
        <View style={styles.daysRow}>
          {cycleDays.map((day, index) => (
            <View
              key={index}
              style={[
                styles.dayDot,
                day.isFuture && styles.futureDay,
                day.isToday && !day.isCompleted && { borderColor: habit.color, borderWidth: 2 },
                day.isCompleted && { backgroundColor: habit.color },
              ]}
            >
              {!day.isFuture && (
                <Text style={[styles.dayText, day.isCompleted && styles.completedDayText]}>
                  {day.dayNum}
                </Text>
              )}
            </View>
          ))}
        </View>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: habit.color,
                width: `${(progress.completed / 10) * 100}%`,
              },
            ]}
          />
        </View>
      </View>

      {/* 打卡按钮 */}
      <TouchableOpacity
        style={[
          styles.checkInButton,
          { backgroundColor: isCheckedToday ? habit.color + '20' : habit.color },
        ]}
        onPress={() => onCheckIn(habit.id)}
      >
        <Text style={styles.checkInIcon}>{isCheckedToday ? '✓' : '打卡'}</Text>
        <ThemedText
          style={[
            styles.checkInText,
            { color: isCheckedToday ? habit.color : '#fff' },
          ]}
        >
          {isCheckedToday ? '今日已完成' : '今日打卡'}
        </ThemedText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconText: {
    fontSize: 20,
  },
  titleContainer: {
    flex: 1,
  },
  habitName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  cycleInfo: {
    fontSize: 13,
    opacity: 0.6,
  },
  manageBtn: {
    padding: 8,
  },
  manageIcon: {
    fontSize: 18,
  },
  cycleContainer: {
    marginBottom: 16,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dayDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  futureDay: {
    opacity: 0.4,
  },
  dayText: {
    fontSize: 11,
    fontWeight: '500',
    opacity: 0.6,
  },
  completedDayText: {
    color: '#fff',
    opacity: 1,
  },
  progressBar: {
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.08)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  checkInIcon: {
    fontSize: 16,
  },
  checkInText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
