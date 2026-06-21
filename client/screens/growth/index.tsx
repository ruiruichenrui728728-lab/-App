/**
 * 成长日记首页 - 日历视图 + 每日任务 + 完成度填充
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  RefreshControl,
  ActivityIndicator,
  Animated,
  LayoutAnimation,
  Platform,
  UIManager,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  LearningApi,
  CheckInApi,
  PlansApi,
} from '@/utils/learningApi';
import type {
  LearningOverview,
  CheckIn,
  CheckInStats,
} from '@/utils/learningApi';
import dayjs from 'dayjs';

// 安卓 LayoutAnimation 支持
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ==================== 类型 ====================

interface DayCell {
  date: string;
  day: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isCheckedIn: boolean;
  cardsReviewed: number;
  questionsSolved: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
}

interface TaskDetail {
  type: 'card' | 'question';
  id: number;
  title: string;
  completed: boolean;
}

// ==================== 工具 ====================

function getMonthDays(
  year: number,
  month: number,
  checkedDays: Map<string, { cards: number; questions: number }>,
  planDays: Map<string, { cards: number; questions: number }>,
): DayCell[] {
  const today = dayjs().format('YYYY-MM-DD');
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const cells: DayCell[] = [];

  // 补齐前面的空单元格
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({
      date: '',
      day: 0,
      isToday: false,
      isPast: false,
      isFuture: false,
      isCheckedIn: false,
      cardsReviewed: 0,
      questionsSolved: 0,
      totalTasks: 0,
      completedTasks: 0,
      completionRate: 0,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const checked = checkedDays.get(String(d));
    const plan = planDays.get(String(d));

    const cardsReviewed = checked?.cards || 0;
    const questionsSolved = checked?.questions || 0;
    const totalTasks = (plan?.cards || 0) + (plan?.questions || 0);
    const completedTasks = cardsReviewed + questionsSolved;
    const completionRate =
      totalTasks > 0 ? Math.min(completedTasks / totalTasks, 1) : 0;

    cells.push({
      date: dateStr,
      day: d,
      isToday: dateStr === today,
      isPast: dateStr < today,
      isFuture: dateStr > today,
      isCheckedIn: !!checked,
      cardsReviewed,
      questionsSolved,
      totalTasks,
      completedTasks,
      completionRate,
    });
  }

  return cells;
}

// ==================== 组件 ====================

export default function GrowthDiaryScreen() {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  // 概览数据
  const [overview, setOverview] = useState<LearningOverview | null>(null);
  const [checkInStats, setCheckInStats] = useState<CheckInStats | null>(null);

  // 日历
  const [selectedMonth, setSelectedMonth] = useState({
    year: dayjs().year(),
    month: dayjs().month(),
  });
  const [calendarData, setCalendarData] = useState<DayCell[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dateTasks, setDateTasks] = useState<TaskDetail[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  // 动画
  const [expandAnim] = useState(() => new Animated.Value(0));

  // ==================== 书本翻开动画 ====================
  const [showBook, setShowBook] = useState(true);
  const [bookAnim] = useState(() => new Animated.Value(0));
  const [bookOpacity] = useState(() => new Animated.Value(1));
  const [pageFlip] = useState(() => new Animated.Value(0));
  const [bookScale] = useState(() => new Animated.Value(0.8));

  useEffect(() => {
    // 书本翻开动画序列
    const animateBook = async () => {
      // 第一阶段：书本从小变大（0.5s）
      Animated.spring(bookScale, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }).start();

      // 延迟 0.6s 后开始翻页
      await new Promise(resolve => setTimeout(resolve, 800));

      // 第二阶段：翻页动画（1s）
      Animated.timing(pageFlip, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }).start();

      // 延迟 1.2s 后书本淡出
      await new Promise(resolve => setTimeout(resolve, 1400));

      // 第三阶段：书本淡出，内容淡入
      Animated.parallel([
        Animated.timing(bookOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(bookAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setShowBook(false);
      });
    };

    animateBook();
  }, []);

  // ==================== 加载数据 ====================

  const loadData = useCallback(async () => {
    try {
      const [overviewData, stats] = await Promise.all([
        LearningApi.getOverview().catch(() => null),
        CheckInApi.getStats().catch(() => null),
      ]);

      setOverview(overviewData);
      setCheckInStats(stats);
    } catch (error) {
      console.error('加载成长数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCalendar = useCallback(async () => {
    try {
      const calendar = await CheckInApi.getCalendar(
        selectedMonth.year,
        selectedMonth.month + 1,
      ).catch(() => null);

      const checkedMap = new Map<string, { cards: number; questions: number }>();
      const planMap = new Map<string, { cards: number; questions: number }>();

      if (calendar?.daily_details) {
        Object.entries(calendar.daily_details).forEach(([day, detail]) => {
          checkedMap.set(day, {
            cards: detail.cards_reviewed || 0,
            questions: detail.questions_solved || 0,
          });
        });
      }

      // 如果是当月，额外从学习概览获取今日待复习任务数
      if (selectedMonth.month === dayjs().month() && selectedMonth.year === dayjs().year() && overview) {
        const today = String(dayjs().date());
        planMap.set(today, {
          cards: overview.cards_to_review_today || 0,
          questions: overview.questions_to_review_today || 0,
        });
      }

      const cells = getMonthDays(
        selectedMonth.year,
        selectedMonth.month,
        checkedMap,
        planMap,
      );
      setCalendarData(cells);
    } catch (error) {
      console.error('加载日历失败:', error);
    }
  }, [selectedMonth, overview]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!loading) loadCalendar();
  }, [selectedMonth, loading]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadData(), loadCalendar()]);
    setRefreshing(false);
  };

  // ==================== 打卡 ====================

  const handleCheckIn = async () => {
    if (overview?.today_check_in) {
      Alert.alert('已打卡', '今天已经打过卡了，明天继续加油！');
      return;
    }
    if (checkingIn) return;
    setCheckingIn(true);
    try {
      await CheckInApi.checkIn();
      setOverview(prev =>
        prev
          ? {
              ...prev,
              today_check_in: {
                id: 0,
                user_id: 0,
                date: dayjs().format('YYYY-MM-DD'),
                cards_reviewed: 0,
                questions_solved: 0,
                time_spent: 0,
                notes_count: 0,
                new_cards_added: 0,
                streak_days: (prev.streak_days || 0) + 1,
                status: 'done',
                created_at: new Date().toISOString(),
              },
            }
          : prev,
      );
      Alert.alert('🎉 打卡成功！', '继续保持，明天见！');
      await loadCalendar();
    } catch (error: any) {
      if (error.message?.includes('已打卡')) {
        Alert.alert('提示', '今天已经打过卡了');
      } else {
        Alert.alert('打卡失败', error.message || '请稍后重试');
      }
    } finally {
      setCheckingIn(false);
    }
  };

  // ==================== 日期点击 ====================

  const handleDatePress = (cell: DayCell) => {
    if (cell.day === 0) return;

    if (selectedDate === cell.date) {
      // 收起
      setSelectedDate(null);
      setDateTasks([]);
      Animated.timing(expandAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    } else {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setSelectedDate(cell.date);
      loadDateTasks(cell);
    }
  };

  const loadDateTasks = async (cell: DayCell) => {
    setLoadingTasks(true);
    // 模拟任务数据（后端暂无可直接查某天详情的 API，用打卡数据推断）
    const tasks: TaskDetail[] = [];

    if (cell.cardsReviewed > 0) {
      for (let i = 0; i < cell.cardsReviewed; i++) {
        tasks.push({
          type: 'card',
          id: i,
          title: `知识卡片 #${i + 1}`,
          completed: true,
        });
      }
    }
    if (cell.questionsSolved > 0) {
      for (let i = 0; i < cell.questionsSolved; i++) {
        tasks.push({
          type: 'question',
          id: i + 100,
          title: `错题 #${i + 1}`,
          completed: true,
        });
      }
    }
    // 如果未完成的任务
    if (cell.isToday && overview) {
      const remainingCards = overview.cards_to_review_today - cell.cardsReviewed;
      const remainingQuestions = overview.questions_to_review_today - cell.questionsSolved;
      for (let i = 0; i < remainingCards; i++) {
        tasks.push({
          type: 'card',
          id: 1000 + i,
          title: `待复习卡片`,
          completed: false,
        });
      }
      for (let i = 0; i < remainingQuestions; i++) {
        tasks.push({
          type: 'question',
          id: 2000 + i,
          title: `待复习错题`,
          completed: false,
        });
      }
    }

    setDateTasks(tasks);
    setLoadingTasks(false);

    Animated.timing(expandAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  // ==================== 月份切换 ====================

  const changeMonth = (delta: number) => {
    setSelectedMonth(prev => {
      let newMonth = prev.month + delta;
      let newYear = prev.year;
      if (newMonth < 0) {
        newMonth = 11;
        newYear--;
      }
      if (newMonth > 11) {
        newMonth = 0;
        newYear++;
      }
      return { year: newYear, month: newMonth };
    });
    setSelectedDate(null);
    setDateTasks([]);
  };

  // ==================== 今日数据 ====================

  const todayProgress = overview
    ? overview.cards_to_review_today + overview.questions_to_review_today > 0
      ? overview.today_check_in
        ? 100
        : Math.round(
            (overview.cards_to_review_today + overview.questions_to_review_today) /
              (overview.cards_to_review_today + overview.questions_to_review_today + 1) *
              0
          )
      : overview.today_check_in
        ? 100
        : 0
    : 0;

  // 实际今日进度
  const calcTodayProgress = () => {
    if (!overview) return 0;
    const total = overview.cards_to_review_today + overview.questions_to_review_today;
    if (total === 0) return overview.today_check_in ? 100 : 0;
    if (!overview.today_check_in) return 0;
    const done =
      (overview.today_check_in.cards_reviewed || 0) +
      (overview.today_check_in.questions_solved || 0);
    return Math.min(Math.round((done / total) * 100), 100);
  };

  // ==================== 加载状态 ====================

  // ==================== 书本翻开动画覆盖层 ====================
  const renderBookOverlay = () => {
    if (!showBook) return null;

    const pageFlipFront = pageFlip.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: ['0deg', '-90deg', '-180deg'],
    });
    const pageFlipBack = pageFlip.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: ['180deg', '90deg', '0deg'],
    });

    return (
      <Animated.View
        style={[
          styles.bookOverlay,
          {
            opacity: bookOpacity,
          },
        ]}
        pointerEvents="none"
      >
        {/* 书本容器 */}
        <Animated.View
          style={[
            styles.bookContainer,
            {
              transform: [{ scale: bookScale }],
            },
          ]}
        >
          {/* 书脊 */}
          <View style={styles.bookSpine}>
            <View style={styles.spineLines}>
              {[0, 1, 2, 3].map(i => (
                <View key={i} style={styles.spineLine} />
              ))}
            </View>
            <Text style={styles.spineTitle}>成{'\n'}长{'\n'}日{'\n'}记</Text>
          </View>

          {/* 左页（封面内侧） */}
          <Animated.View
            style={[
              styles.bookPage,
              styles.bookLeft,
              {
                backgroundColor: '#FFF8E7',
                transform: [
                  { perspective: 800 },
                  { rotateY: pageFlipFront },
                ],
              },
            ]}
          >
            <View style={styles.pageInner}>
              <Text style={styles.pageChapter}>📖 目录</Text>
              <View style={styles.pageLine} />
              <Text style={styles.pageContent}>
                1. 每日打卡记录{'\n'}
                2. 学习数据统计{'\n'}
                3. 知识卡片复习{'\n'}
                4. 成长轨迹回顾
              </Text>
            </View>
          </Animated.View>

          {/* 右页（翻开后的内容页） */}
          <Animated.View
            style={[
              styles.bookPage,
              styles.bookRight,
              {
                backgroundColor: '#FFFEF5',
                transform: [
                  { perspective: 800 },
                  { rotateY: pageFlipBack },
                ],
              },
            ]}
          >
            <View style={styles.pageInner}>
              <Text style={styles.pageChapter}>📝 今日寄语</Text>
              <View style={styles.pageLine} />
              <Text style={styles.pageContent}>
                "学习是积累的过程，{'\n'}
                每一次努力都算数。{'\n'}
                坚持打卡，{'\n'}
                见证自己的成长！"
              </Text>
              <View style={styles.pageDecoration}>🌟</View>
            </View>
          </Animated.View>
        </Animated.View>

        {/* 提示文字 */}
        <Animated.Text
          style={[
            styles.bookHint,
            {
              opacity: pageFlip.interpolate({
                inputRange: [0, 0.6, 1],
                outputRange: [0, 1, 1],
              }),
            },
          ]}
        >
          翻开成长日记...
        </Animated.Text>
      </Animated.View>
    );
  };

  if (loading) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: palette.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={palette.primary} />
          <ThemedText style={styles.loadingText}>加载中...</ThemedText>
        </View>
        {renderBookOverlay()}
      </ThemedView>
    );
  }

  // ==================== 渲染 ====================

  const isCheckedInToday = !!overview?.today_check_in;

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: palette.background }]}>
      {/* 书本翻开动画覆盖层 */}
      {renderBookOverlay()}

      <Animated.View
        style={[
          styles.contentWrapper,
          {
            opacity: bookAnim,
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
        {/* 头部 */}
        <View style={styles.header}>
          <ThemedText style={styles.title}>成长日记</ThemedText>
          <ThemedText style={[styles.subtitle, { color: palette.textSecondary }]}>
            📚 坚持学习，成就更好的自己！
          </ThemedText>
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
              <ThemedText style={styles.streakNumber}>
                {overview?.streak_days || 0}
              </ThemedText>
              <ThemedText style={styles.streakLabel}>连续天数</ThemedText>
            </View>
          </View>

          {/* 今日任务概览 */}
          <View style={styles.todayTasks}>
            <View style={styles.taskItem}>
              <Ionicons name="document-text" size={16} color="#FF6B6B" />
              <ThemedText style={styles.taskText}>
                待复习 {overview?.cards_to_review_today || 0} 张卡片
              </ThemedText>
            </View>
            <View style={styles.taskItem}>
              <Ionicons name="close-circle" size={16} color="#4ECDC4" />
              <ThemedText style={styles.taskText}>
                待复习 {overview?.questions_to_review_today || 0} 道错题
              </ThemedText>
            </View>
          </View>

          {/* 打卡按钮 */}
          <TouchableOpacity
            style={[
              styles.checkInButton,
              {
                backgroundColor: isCheckedInToday ? '#00b894' : palette.primary,
              },
              checkingIn && { opacity: 0.7 },
            ]}
            onPress={handleCheckIn}
            disabled={checkingIn}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isCheckedInToday ? 'checkmark-circle' : 'finger-print'}
              size={22}
              color="#fff"
            />
            <ThemedText style={styles.checkInButtonText}>
              {checkingIn
                ? '打卡中...'
                : isCheckedInToday
                  ? '今日已打卡'
                  : '立即打卡'}
            </ThemedText>
          </TouchableOpacity>

          {isCheckedInToday && overview?.today_check_in && (
            <View style={styles.checkedInDetail}>
              <ThemedText style={styles.checkedInText}>
                ✅ 已完成{' '}
                {overview.today_check_in.cards_reviewed || 0} 张卡片 ·{' '}
                {overview.today_check_in.questions_solved || 0} 道错题
              </ThemedText>
            </View>
          )}
        </View>

        {/* 四项核心数据 */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={[styles.statNumber, { color: theme.primary }]}>
              {calcTodayProgress()}%
            </ThemedText>
            <ThemedText style={styles.statLabel}>今日进度</ThemedText>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={[styles.statNumber, { color: '#F5A623' }]}>
              {checkInStats?.longest_streak || 0}
            </ThemedText>
            <ThemedText style={styles.statLabel}>最高记录</ThemedText>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={[styles.statNumber, { color: '#3498DB' }]}>
              {overview?.total_cards || 0}
            </ThemedText>
            <ThemedText style={styles.statLabel}>知识卡片</ThemedText>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={[styles.statNumber, { color: '#00b894' }]}>
              {overview?.mastery_rate || 0}%
            </ThemedText>
            <ThemedText style={styles.statLabel}>掌握率</ThemedText>
          </View>
        </View>

        {/* ==================== 日历 ==================== */}
        <View style={styles.calendarSection}>
          {/* 月份切换 */}
          <View style={styles.monthHeader}>
            <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthBtn}>
              <Ionicons name="chevron-back" size={22} color={theme.text} />
            </TouchableOpacity>
            <ThemedText style={styles.monthTitle}>
              {selectedMonth.year}年{selectedMonth.month + 1}月
            </ThemedText>
            <TouchableOpacity onPress={() => changeMonth(1)} style={styles.monthBtn}>
              <Ionicons name="chevron-forward" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* 星期头 */}
          <View style={styles.weekHeader}>
            {['日', '一', '二', '三', '四', '五', '六'].map((d, i) => (
              <ThemedText key={i} style={styles.weekDayText}>
                {d}
              </ThemedText>
            ))}
          </View>

          {/* 日期网格 */}
          <View style={[styles.calendarGrid, { backgroundColor: theme.cardBackground }]}>
            {calendarData.map((cell, i) => (
              <TouchableOpacity
                key={i}
                style={styles.dayCell}
                onPress={() => handleDatePress(cell)}
                activeOpacity={cell.day > 0 ? 0.6 : 1}
              >
                {cell.day > 0 ? (
                  <View style={styles.dayContent}>
                    {/* 填充效果背景 */}
                    <View style={styles.dayFillContainer}>
                      <View
                        style={[
                          styles.dayFill,
                          {
                            height: `${Math.round(cell.completionRate * 100)}%`,
                            backgroundColor:
                              cell.completionRate >= 1
                                ? '#00b894'
                                : cell.completionRate >= 0.5
                                  ? '#fdcb6e'
                                  : cell.completionRate > 0
                                    ? '#e17055'
                                    : 'transparent',
                            borderBottomLeftRadius: cell.completionRate < 1 ? 0 : 12,
                            borderBottomRightRadius: cell.completionRate < 1 ? 0 : 12,
                          },
                        ]}
                      />
                    </View>

                    {/* 日期圆圈 */}
                    <View
                      style={[
                        styles.dayCircle,
                        cell.isCheckedIn && styles.dayChecked,
                        cell.isToday && styles.dayToday,
                        selectedDate === cell.date && styles.daySelected,
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.dayNumber,
                          cell.isCheckedIn && styles.dayNumberChecked,
                          cell.isToday && styles.dayNumberToday,
                        ]}
                      >
                        {cell.day}
                      </ThemedText>
                      {cell.isCheckedIn && (
                        <Ionicons
                          name="checkmark"
                          size={9}
                          color="#fff"
                          style={styles.dayCheckIcon}
                        />
                      )}
                    </View>

                    {/* 完成指示条 */}
                    {cell.completionRate > 0 && cell.completionRate < 1 && (
                      <View style={styles.completionBar}>
                        <View
                          style={[
                            styles.completionFill,
                            { width: `${Math.round(cell.completionRate * 100)}%` },
                          ]}
                        />
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={styles.dayCircle} />
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* 图例 */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#00b894' }]} />
              <ThemedText style={styles.legendText}>已完成</ThemedText>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#fdcb6e' }]} />
              <ThemedText style={styles.legendText}>部分完成</ThemedText>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#e17055' }]} />
              <ThemedText style={styles.legendText}>未开始</ThemedText>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: theme.primary, borderRadius: 10, width: 10, height: 10 }]} />
              <ThemedText style={styles.legendText}>今天</ThemedText>
            </View>
          </View>

          {/* 选中日期的任务详情 */}
          {selectedDate && (
            <Animated.View
              style={[
                styles.taskDetailPanel,
                {
                  backgroundColor: theme.cardBackground,
                  opacity: expandAnim,
                  transform: [
                    {
                      translateY: expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-10, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.taskDetailHeader}>
                <ThemedText style={styles.taskDetailTitle}>
                  📅 {dayjs(selectedDate).format('MM月DD日 dddd')}
                </ThemedText>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedDate(null);
                    setDateTasks([]);
                  }}
                >
                  <Ionicons name="close" size={20} color={theme.text} />
                </TouchableOpacity>
              </View>

              {loadingTasks ? (
                <ActivityIndicator
                  size="small"
                  color={theme.primary}
                  style={{ marginVertical: 16 }}
                />
              ) : dateTasks.length > 0 ? (
                <>
                  {/* 完成度进度条 */}
                  {(() => {
                    const done = dateTasks.filter(t => t.completed).length;
                    const rate =
                      dateTasks.length > 0
                        ? Math.round((done / dateTasks.length) * 100)
                        : 0;
                    return (
                      <View style={styles.progressRow}>
                        <View style={styles.progressBar}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${rate}%`,
                                backgroundColor: rate >= 100 ? '#00b894' : '#fdcb6e',
                              },
                            ]}
                          />
                        </View>
                        <ThemedText style={styles.progressText}>
                          {rate}%
                        </ThemedText>
                      </View>
                    );
                  })()}

                  {/* 任务列表 */}
                  {dateTasks.map((task, idx) => (
                    <View key={idx} style={styles.taskDetailItem}>
                      <Ionicons
                        name={
                          task.type === 'card'
                            ? task.completed
                              ? 'checkmark-circle'
                              : 'ellipse-outline'
                            : task.completed
                              ? 'checkmark-circle'
                              : 'ellipse-outline'
                        }
                        size={18}
                        color={
                          task.completed ? '#00b894' : 'rgba(0,0,0,0.2)'
                        }
                      />
                      <ThemedText
                        style={[
                          styles.taskDetailName,
                          task.completed && styles.taskDetailCompleted,
                        ]}
                      >
                        {task.title}
                      </ThemedText>
                      <View
                        style={[
                          styles.taskTypeBadge,
                          {
                            backgroundColor:
                              task.type === 'card'
                                ? '#FF6B6B20'
                                : '#4ECDC420',
                          },
                        ]}
                      >
                        <ThemedText
                          style={[
                            styles.taskTypeText,
                            {
                              color:
                                task.type === 'card' ? '#FF6B6B' : '#4ECDC4',
                            },
                          ]}
                        >
                          {task.type === 'card' ? '卡片' : '错题'}
                        </ThemedText>
                      </View>
                    </View>
                  ))}
                </>
              ) : (
                <ThemedText style={styles.noTaskText}>
                  暂无打卡记录
                </ThemedText>
              )}
            </Animated.View>
          )}
        </View>

        {/* 累计数据 */}
        <View style={[styles.totalCard, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.totalTitle}>📊 累计学习数据</ThemedText>
          <View style={styles.totalRow}>
            <View style={styles.totalItem}>
              <ThemedText style={styles.totalNumber}>
                {checkInStats?.total_cards_reviewed || 0}
              </ThemedText>
              <ThemedText style={styles.totalLabel}>累计复习卡片</ThemedText>
            </View>
            <View style={styles.totalDivider} />
            <View style={styles.totalItem}>
              <ThemedText style={styles.totalNumber}>
                {checkInStats?.total_questions_solved || 0}
              </ThemedText>
              <ThemedText style={styles.totalLabel}>累计解决错题</ThemedText>
            </View>
          </View>
        </View>

        {/* 快捷入口 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>快捷入口</ThemedText>
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={[styles.quickBtn, { backgroundColor: '#9B59B620' }]}
              onPress={() => router.push('/learning-flow/cards')}
            >
              <Ionicons name="albums" size={24} color="#9B59B6" />
              <ThemedText style={[styles.quickText, { color: '#9B59B6' }]}>
                知识卡片
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickBtn, { backgroundColor: '#E74C3C20' }]}
              onPress={() => router.push('/learning-flow/wrong-questions')}
            >
              <Ionicons name="alert-circle" size={24} color="#E74C3C" />
              <ThemedText style={[styles.quickText, { color: '#E74C3C' }]}>
                错题本
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickBtn, { backgroundColor: '#2ECC7120' }]}
              onPress={() => router.push('/learning-flow/check-in')}
            >
              <Ionicons name="calendar" size={24} color="#2ECC71" />
              <ThemedText style={[styles.quickText, { color: '#2ECC71' }]}>
                打卡记录
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 80 }} />
        </ScrollView>
      </Animated.View>
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentWrapper: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, opacity: 0.6 },
  header: { paddingHorizontal: 20, paddingVertical: 16 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.6, marginTop: 4 },

  // ========== 书本翻开动画 ==========
  bookOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3E2723',
    zIndex: 999,
  },
  bookContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: 320,
  },
  bookSpine: {
    width: 24,
    backgroundColor: '#5D4037',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
    zIndex: 2,
  },
  spineLines: {
    position: 'absolute',
    top: 10,
    bottom: 10,
    justifyContent: 'space-around',
  },
  spineLine: {
    width: 12,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  spineTitle: {
    color: '#FFD54F',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 22,
  },
  bookPage: {
    width: 140,
    height: '100%',
    padding: 16,
    justifyContent: 'center',
    backfaceVisibility: 'hidden' as const,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  bookLeft: {
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    borderRightWidth: 1,
    borderRightColor: '#E8D5B7',
  },
  bookRight: {
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    borderLeftWidth: 1,
    borderLeftColor: '#E8D5B7',
  },
  pageInner: {
    flex: 1,
    justifyContent: 'center',
  },
  pageChapter: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5D4037',
    marginBottom: 10,
  },
  pageLine: {
    width: 30,
    height: 2,
    backgroundColor: '#D4A574',
    marginBottom: 12,
  },
  pageContent: {
    fontSize: 12,
    color: '#6D4C41',
    lineHeight: 20,
  },
  pageDecoration: {
    fontSize: 24,
    textAlign: 'center',
    marginTop: 12,
  },
  bookHint: {
    color: '#FFD54F',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 30,
    letterSpacing: 2,
  },

  // 打卡卡片
  checkInCard: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  checkInHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateText: { fontSize: 22, fontWeight: '700' },
  weekdayText: { fontSize: 13, opacity: 0.6, marginTop: 2 },
  streakContainer: { alignItems: 'center' },
  streakNumber: { fontSize: 32, fontWeight: '800', color: '#F5A623' },
  streakLabel: { fontSize: 12, opacity: 0.6 },

  todayTasks: {
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 6,
  },
  taskItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  taskText: { fontSize: 14, opacity: 0.8 },

  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  checkInButtonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  checkedInDetail: { marginTop: 12, alignItems: 'center' },
  checkedInText: { fontSize: 13, opacity: 0.7 },

  // 四项数据
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    gap: 8,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statNumber: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, opacity: 0.6, marginTop: 4 },

  // ========== 日历 ==========
  calendarSection: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  monthBtn: { padding: 8 },
  monthTitle: { fontSize: 17, fontWeight: '700' },

  weekHeader: {
    flexDirection: 'row',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.45,
  },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 16,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },

  dayCell: {
    width: '14.28%',
    alignItems: 'center',
    paddingVertical: 4,
  },

  dayContent: {
    alignItems: 'center',
    width: '100%',
  },

  // 填充效果
  dayFillContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 48,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: 'hidden',
  },
  dayFill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },

  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  dayChecked: {
    backgroundColor: '#6BCB77',
  },
  dayToday: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#4D96FF',
  },
  daySelected: {
    borderWidth: 2.5,
    borderColor: '#6C5CE7',
  },

  dayNumber: {
    fontSize: 14,
    fontWeight: '500',
  },
  dayNumberChecked: {
    color: '#fff',
    fontWeight: '700',
  },
  dayNumberToday: {
    fontWeight: '700',
    color: '#4D96FF',
  },
  dayCheckIcon: {
    position: 'absolute',
    bottom: -1,
    right: -1,
  },

  // 完成指示条
  completionBar: {
    width: 30,
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.08)',
    borderRadius: 2,
    marginTop: 2,
    overflow: 'hidden',
  },
  completionFill: {
    height: '100%',
    backgroundColor: '#fdcb6e',
    borderRadius: 2,
  },

  // 图例
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 12,
    flexWrap: 'wrap',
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
    opacity: 0.55,
  },

  // 任务详情面板
  taskDetailPanel: {
    marginTop: 12,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  taskDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  taskDetailTitle: {
    fontSize: 16,
    fontWeight: '700',
  },

  // 进度条
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '700',
    width: 36,
    textAlign: 'right',
  },

  // 任务项
  taskDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.04)',
    gap: 10,
  },
  taskDetailName: {
    flex: 1,
    fontSize: 14,
  },
  taskDetailCompleted: {
    opacity: 0.5,
    textDecorationLine: 'line-through',
  },
  taskTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  taskTypeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  noTaskText: {
    textAlign: 'center',
    fontSize: 14,
    opacity: 0.4,
    paddingVertical: 20,
  },

  // 累计数据
  totalCard: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 18,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  totalTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 14,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalItem: {
    flex: 1,
    alignItems: 'center',
  },
  totalNumber: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F5A623',
  },
  totalLabel: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 4,
  },
  totalDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },

  // 快捷入口
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  quickText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
