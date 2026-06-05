/**
 * 全链路学习流 - 每日打卡页面
 * 记录学习成果，追踪连续打卡天数
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';

// ==================== 类型定义 ====================

interface DayRecord {
  date: string;
  isCompleted: boolean;
  isToday: boolean;
  cardsReviewed: number;
  questionsSolved: number;
}

interface WeeklyStats {
  completedDays: number;
  totalDays: number;
  currentStreak: number;
  longestStreak: number;
  totalCards: number;
  totalQuestions: number;
}

// ==================== 模拟数据 ====================

const generateCalendarData = (): DayRecord[] => {
  const today = new Date();
  const records: DayRecord[] = [];
  
  for (let i = 29; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    
    const dayStr = date.toISOString().split('T')[0];
    const isToday = i === 0;
    const isCompleted = Math.random() > 0.3; // 模拟数据
    
    records.push({
      date: dayStr,
      isCompleted,
      isToday,
      cardsReviewed: isCompleted ? Math.floor(Math.random() * 15) + 5 : 0,
      questionsSolved: isCompleted ? Math.floor(Math.random() * 8) + 2 : 0,
    });
  }
  
  return records;
};

const mockWeeklyStats: WeeklyStats = {
  completedDays: 5,
  totalDays: 7,
  currentStreak: 12,
  longestStreak: 30,
  totalCards: 156,
  totalQuestions: 42,
};

// ==================== 主组件 ====================

export default function CheckInScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [records] = useState<DayRecord[]>(generateCalendarData());
  const [stats] = useState<WeeklyStats>(mockWeeklyStats);
  const [selectedMonth] = useState(new Date());

  // ==================== 打卡操作 ====================

  const handleQuickCheckIn = () => {
    Alert.alert(
      '🚀 快速打卡',
      '已完成今日学习任务？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确认打卡',
          onPress: () => {
            Alert.alert('🎉 打卡成功！', '继续保持，明天见！');
          },
        },
      ]
    );
  };

  // ==================== 渲染日历 ====================

  const renderCalendar = () => {
    const weeks: DayRecord[][] = [];
    let currentWeek: DayRecord[] = [];
    
    records.forEach((record, index) => {
      currentWeek.push(record);
      if ((index + 1) % 7 === 0 || index === records.length - 1) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    });

    return (
      <View style={styles.calendar}>
        {/* 星期标题 */}
        <View style={styles.weekHeader}>
          {['日', '一', '二', '三', '四', '五', '六'].map((day, i) => (
            <Text key={i} style={styles.weekDayText}>{day}</Text>
          ))}
        </View>

        {/* 日期网格 */}
        {weeks.slice(-5).map((week, weekIndex) => (
          <View key={weekIndex} style={styles.weekRow}>
            {week.map((record, dayIndex) => (
              <TouchableOpacity
                key={dayIndex}
                style={[
                  styles.dayCell,
                  record.isToday && styles.todayCell,
                ]}
                disabled={!record.isToday}
              >
                <View
                  style={[
                    styles.dayCircle,
                    record.isCompleted && styles.completedDay,
                    record.isToday && styles.todayCircle,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      record.isCompleted && styles.completedDayText,
                      record.isToday && styles.todayText,
                    ]}
                  >
                    {new Date(record.date).getDate()}
                  </Text>
                  {record.isCompleted && (
                    <Ionicons
                      name="checkmark"
                      size={12}
                      color="#fff"
                      style={styles.checkIcon}
                    />
                  )}
                </View>
              </TouchableOpacity>
            ))}
            {/* 补齐空单元格 */}
            {week.length < 7 &&
              Array(7 - week.length)
                .fill(null)
                .map((_, i) => (
                  <View key={`empty-${i}`} style={styles.dayCell} />
                ))}
          </View>
        ))}
      </View>
    );
  };

  // ==================== 渲染统计卡片 ====================

  const renderStats = () => (
    <View style={styles.statsGrid}>
      <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
        <View style={[styles.statIcon, { backgroundColor: '#FFE66D20' }]}>
          <Ionicons name="flame" size={24} color="#FFE66D" />
        </View>
        <View>
          <ThemedText style={styles.statNumber}>{stats.currentStreak}</ThemedText>
          <ThemedText style={styles.statLabel}>连续打卡</ThemedText>
        </View>
      </View>

      <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
        <View style={[styles.statIcon, { backgroundColor: '#4D96FF20' }]}>
          <Ionicons name="trophy" size={24} color="#4D96FF" />
        </View>
        <View>
          <ThemedText style={styles.statNumber}>{stats.longestStreak}</ThemedText>
          <ThemedText style={styles.statLabel}>最高记录</ThemedText>
        </View>
      </View>

      <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
        <View style={[styles.statIcon, { backgroundColor: '#6BCB7720' }]}>
          <Ionicons name="library" size={24} color="#6BCB77" />
        </View>
        <View>
          <ThemedText style={styles.statNumber}>{stats.totalCards}</ThemedText>
          <ThemedText style={styles.statLabel}>复习卡片</ThemedText>
        </View>
      </View>

      <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
        <View style={[styles.statIcon, { backgroundColor: '#9B59B620' }]}>
          <Ionicons name="help-circle" size={24} color="#9B59B6" />
        </View>
        <View>
          <ThemedText style={styles.statNumber}>{stats.totalQuestions}</ThemedText>
          <ThemedText style={styles.statLabel}>完成错题</ThemedText>
        </View>
      </View>
    </View>
  );

  // ==================== 渲染本周进度 ====================

  const renderWeeklyProgress = () => {
    const percentage = Math.round((stats.completedDays / stats.totalDays) * 100);
    
    return (
      <View style={[styles.weeklyCard, { backgroundColor: theme.cardBackground }]}>
        <View style={styles.weeklyHeader}>
          <ThemedText style={styles.weeklyTitle}>📅 本周进度</ThemedText>
          <ThemedText style={[styles.weeklyPercent, { color: theme.primary }]}>
            {percentage}%
          </ThemedText>
        </View>
        <View style={[styles.weeklyBar, { backgroundColor: theme.border }]}>
          <View
            style={[
              styles.weeklyFill,
              { width: `${percentage}%`, backgroundColor: theme.primary },
            ]}
          />
        </View>
        <View style={styles.weeklyDays}>
          {Array(7)
            .fill(null)
            .map((_, i) => (
              <View
                key={i}
                style={[
                  styles.weeklyDot,
                  i < stats.completedDays && styles.weeklyDotCompleted,
                ]}
              >
                {i < stats.completedDays && (
                  <Ionicons name="checkmark" size={10} color="#fff" />
                )}
              </View>
            ))}
        </View>
        <ThemedText style={styles.weeklyText}>
          已完成 {stats.completedDays} / {stats.totalDays} 天
        </ThemedText>
      </View>
    );
  };

  // ==================== 渲染成就徽章 ====================

  const renderAchievements = () => {
    const achievements = [
      { id: 1, name: '初学者', desc: '连续打卡 3 天', icon: '🌱', unlocked: true },
      { id: 2, name: '坚持不懈', desc: '连续打卡 7 天', icon: '🔥', unlocked: true },
      { id: 3, name: '学习达人', desc: '连续打卡 14 天', icon: '⭐', unlocked: true },
      { id: 4, name: '学霸', desc: '连续打卡 30 天', icon: '👑', unlocked: false },
      { id: 5, name: '学习大师', desc: '连续打卡 100 天', icon: '🏆', unlocked: false },
    ];

    return (
      <View style={styles.achievementsSection}>
        <ThemedText style={styles.sectionTitle}>🏅 成就徽章</ThemedText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {achievements.map((achievement) => (
            <View
              key={achievement.id}
              style={[
                styles.achievementCard,
                { backgroundColor: theme.cardBackground },
                !achievement.unlocked && styles.achievementLocked,
              ]}
            >
              <Text style={[styles.achievementIcon, !achievement.unlocked && styles.lockedText]}>
                {achievement.icon}
              </Text>
              <ThemedText style={styles.achievementName}>{achievement.name}</ThemedText>
              <ThemedText style={styles.achievementDesc}>{achievement.desc}</ThemedText>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  // ==================== 主渲染 ====================

  return (
    <ThemedView style={styles.container}>
      {/* 顶部导航栏 */}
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
          style={[styles.checkInButton, { backgroundColor: theme.primary }]}
          onPress={handleQuickCheckIn}
        >
          <Ionicons name="checkmark-circle" size={28} color="#fff" />
          <Text style={styles.checkInText}>立即打卡</Text>
        </TouchableOpacity>

        {/* 统计数据 */}
        {renderStats()}

        {/* 周进度 */}
        {renderWeeklyProgress()}

        {/* 日历 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>📆 {selectedMonth.getMonth() + 1} 月打卡记录</ThemedText>
          {renderCalendar()}
        </View>

        {/* 成就 */}
        {renderAchievements()}

        {/* 底部留白 */}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 16,
    padding: 20,
    borderRadius: 20,
    gap: 12,
  },
  checkInText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.6,
  },
  weeklyCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
  },
  weeklyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  weeklyTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  weeklyPercent: {
    fontSize: 16,
    fontWeight: '700',
  },
  weeklyBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  weeklyFill: {
    height: '100%',
    borderRadius: 4,
  },
  weeklyDays: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  weeklyDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weeklyDotCompleted: {
    backgroundColor: '#6BCB77',
  },
  weeklyText: {
    fontSize: 13,
    textAlign: 'center',
    opacity: 0.7,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  calendar: {
    backgroundColor: 'rgba(0,0,0,0.02)',
    borderRadius: 16,
    padding: 12,
  },
  weekHeader: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.5,
  },
  weekRow: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  todayCell: {},
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  completedDay: {
    backgroundColor: '#6BCB77',
  },
  todayCircle: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderWidth: 2,
    borderColor: '#4D96FF',
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: '500',
  },
  completedDayText: {
    color: '#fff',
  },
  todayText: {
    fontWeight: '700',
  },
  checkIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
  },
  achievementsSection: {
    marginBottom: 24,
  },
  achievementCard: {
    width: 100,
    marginRight: 12,
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
  },
  achievementLocked: {
    opacity: 0.5,
  },
  achievementIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  lockedText: {
    opacity: 0.3,
  },
  achievementName: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 10,
    opacity: 0.6,
    textAlign: 'center',
  },
  bottomSpacer: {
    height: 100,
  },
});
