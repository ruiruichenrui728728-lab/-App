import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { CheckInStorage } from '@/utils/checkInStorage';
import { LearningApi } from '@/utils/learningApi';
import {
  PersonalityStorage,
  PersonalityType,
  PPersonalityPlan,
  JPersonalityPlan,
} from '@/utils/personalityStorage';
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

  // 人格状态
  const [personality, setPersonality] = useState<PersonalityType>('J');
  const [pTodayPlan, setPTodayPlan] = useState<PPersonalityPlan | null>(null);
  const [jTodayPlan, setJTodayPlan] = useState<JPersonalityPlan | null>(null);
  const [pProgress, setPProgress] = useState({ total: 0, completed: 0, percentage: 0 });

  // 动画
  const [switchAnim, setSwitchAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // 加载人格和计划
      const { type, pPlan, jPlan } = await PersonalityStorage.getTodayPlanByPersonality();
      setPersonality(type);
      setPTodayPlan(pPlan);
      setJTodayPlan(jPlan);
      if (pPlan) {
        setPProgress(PersonalityStorage.getPPlanProgress(pPlan));
      }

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

  // 切换人格
  const handleSwitchPersonality = async (newType: PersonalityType) => {
    if (newType === personality) return;

    // 动画
    Animated.sequence([
      Animated.timing(switchAnim, { toValue: 0.5, duration: 150, useNativeDriver: true }),
      Animated.timing(switchAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();

    await PersonalityStorage.setPersonalityType(newType);
    setPersonality(newType);
    setSwitchAnim(new Animated.Value(0));

    // 刷新数据
    const { type, pPlan, jPlan } = await PersonalityStorage.getTodayPlanByPersonality();
    setPTodayPlan(pPlan);
    setJTodayPlan(jPlan);
    if (pPlan) {
      setPProgress(PersonalityStorage.getPPlanProgress(pPlan));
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

  // 是否显示 P 人预览
  const isP = personality === 'P';

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <TouchableOpacity
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.push('/learning-flow/cards');
                }
              }}
              style={styles.backBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="chevron-back" size={26} color={theme.text} />
            </TouchableOpacity>
            <View>
              <ThemedText style={styles.title}>成长日记</ThemedText>
              <ThemedText style={styles.subtitle}>记录每一步成长</ThemedText>
            </View>
          </View>
        </View>

        {/* ===== 人格切换开关 ===== */}
        <View style={[styles.personalityCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.personalityLabelRow}>
            <ThemedText style={styles.personalityLabel}>计划模式</ThemedText>
            <ThemedText style={styles.personalityHint}>
              {isP ? '松弛灵活 · 创意导向' : '精准高效 · 时间导向'}
            </ThemedText>
          </View>
          <View style={styles.personalitySwitch}>
            {/* J 人按钮 */}
            <TouchableOpacity
              style={[
                styles.personalityBtn,
                !isP && styles.personalityBtnActiveJ,
              ]}
              onPress={() => handleSwitchPersonality('J')}
              activeOpacity={0.7}
            >
              <View style={styles.personalityBtnContent}>
                <FontAwesome6
                  name="calendar-check"
                  size={20}
                  color={!isP ? '#FFF' : '#5B8DEF'}
                />
                <ThemedText
                  style={[
                    styles.personalityBtnText,
                    { color: !isP ? '#FFF' : '#5B8DEF' },
                  ]}
                >
                  J 人格
                </ThemedText>
                <ThemedText
                  style={[
                    styles.personalityBtnDesc,
                    { color: !isP ? 'rgba(255,255,255,0.75)' : '#8899AA' },
                  ]}
                >
                  精确时间 · 打卡清单
                </ThemedText>
              </View>
            </TouchableOpacity>

            {/* P 人按钮 */}
            <TouchableOpacity
              style={[
                styles.personalityBtn,
                isP && styles.personalityBtnActiveP,
              ]}
              onPress={() => handleSwitchPersonality('P')}
              activeOpacity={0.7}
            >
              <View style={styles.personalityBtnContent}>
                <FontAwesome6
                  name="palette"
                  size={20}
                  color={isP ? '#FFF' : '#E8789A'}
                />
                <ThemedText
                  style={[
                    styles.personalityBtnText,
                    { color: isP ? '#FFF' : '#E8789A' },
                  ]}
                >
                  P 人格
                </ThemedText>
                <ThemedText
                  style={[
                    styles.personalityBtnDesc,
                    { color: isP ? 'rgba(255,255,255,0.75)' : '#8899AA' },
                  ]}
                >
                  松弛缓冲 · 创意激励
                </ThemedText>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* ===== 今日计划预览（根据人格） ===== */}
        <Animated.View style={{ opacity: switchAnim.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [1, 0, 1],
        }) }}>
          {isP ? (
            // P 人计划预览
            <TouchableOpacity
              style={[styles.planPreviewCard, {
                backgroundColor: '#FFF0F5',
                borderColor: '#FFB6C1',
              }]}
              onPress={() => router.push('/growth/p-plan')}
              activeOpacity={0.75}
            >
              <View style={styles.planPreviewHeader}>
                <View style={[styles.planPreviewIcon, { backgroundColor: '#FFE4E9' }]}>
                  <FontAwesome6 name="heart" size={22} color="#E8789A" solid />
                </View>
                <View style={styles.planPreviewInfo}>
                  <ThemedText style={[styles.planPreviewTitle, { color: '#D4607A' }]}>
                    P人今日计划
                  </ThemedText>
                  <ThemedText style={[styles.planPreviewSub, { color: '#E8789A' }]}>
                    {pTodayPlan
                      ? `${pTodayPlan.categories.length} 个分类 · ${pProgress.completed}/${pProgress.total} 完成`
                      : '点击生成你的松弛计划 ✨'}
                  </ThemedText>
                </View>
              </View>
              {pTodayPlan && pProgress.total > 0 && (
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, {
                    width: `${pProgress.percentage}%`,
                    backgroundColor: '#E8789A',
                  }]} />
                </View>
              )}
              <View style={styles.planPreviewArrow}>
                <FontAwesome6 name="chevron-right" size={16} color="#E8789A" />
              </View>
            </TouchableOpacity>
          ) : (
            // J 人计划预览
            <TouchableOpacity
              style={[styles.planPreviewCard, {
                backgroundColor: '#F0F5FF',
                borderColor: '#B0C8F0',
              }]}
              onPress={() => router.push('/growth/j-plan')}
              activeOpacity={0.75}
            >
              <View style={styles.planPreviewHeader}>
                <View style={[styles.planPreviewIcon, { backgroundColor: '#E0EAFF' }]}>
                  <FontAwesome6 name="clock" size={22} color="#5B8DEF" solid />
                </View>
                <View style={styles.planPreviewInfo}>
                  <ThemedText style={[styles.planPreviewTitle, { color: '#4A6DB5' }]}>
                    J人今日计划
                  </ThemedText>
                  <ThemedText style={[styles.planPreviewSub, { color: '#5B8DEF' }]}>
                    {jTodayPlan
                      ? `${jTodayPlan.timeSlots.length} 个时间段 · 精确打卡`
                      : '点击生成精准时间计划 📋'}
                  </ThemedText>
                </View>
              </View>
              {jTodayPlan && (
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, {
                    width: `${PersonalityStorage.getJPlanProgress(jTodayPlan).percentage}%`,
                    backgroundColor: '#5B8DEF',
                  }]} />
                </View>
              )}
              <View style={styles.planPreviewArrow}>
                <FontAwesome6 name="chevron-right" size={16} color="#5B8DEF" />
              </View>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* ===== 打卡卡片 ===== */}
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

        {/* ===== 统计卡片 ===== */}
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

        {/* ===== 学习工具 ===== */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>学习工具</ThemedText>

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

        {/* ===== AI 助手 ===== */}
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

        {/* ===== 复习计划入口 ===== */}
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
  headerTop: { flexDirection: 'row', alignItems: 'flex-start' },
  backBtn: { marginRight: 8, marginTop: 4 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.6, marginTop: 4 },

  // ===== 人格切换 =====
  personalityCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  personalityLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  personalityLabel: { fontSize: 15, fontWeight: '700' },
  personalityHint: { fontSize: 12, opacity: 0.5 },
  personalitySwitch: {
    flexDirection: 'row',
    gap: 10,
  },
  personalityBtn: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E8ECF0',
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  personalityBtnActiveJ: {
    backgroundColor: '#5B8DEF',
    borderColor: '#5B8DEF',
  },
  personalityBtnActiveP: {
    backgroundColor: '#E8789A',
    borderColor: '#E8789A',
  },
  personalityBtnContent: {
    alignItems: 'center',
    gap: 6,
  },
  personalityBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  personalityBtnDesc: {
    fontSize: 11,
    fontWeight: '500',
  },

  // ===== 计划预览卡片 =====
  planPreviewCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  planPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  planPreviewIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  planPreviewInfo: { flex: 1 },
  planPreviewTitle: { fontSize: 16, fontWeight: '700', marginBottom: 3 },
  planPreviewSub: { fontSize: 12, opacity: 0.7 },
  planPreviewArrow: { marginLeft: 8 },
  progressBarBg: {
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.08)',
    borderRadius: 2,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 4,
    borderRadius: 2,
  },

  // ===== 打卡 =====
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
  taskContent: { flex: 1 },
  taskTitle: { fontSize: 18, fontWeight: '700', marginBottom: 3 },
  taskSubtitle: { fontSize: 13, opacity: 0.7, marginBottom: 8 },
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
  taskBadgeText: { fontSize: 12, fontWeight: '600' },
  aiActionsRow: { flexDirection: 'row', gap: 12 },
  aiAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12, gap: 8 },
  aiActionText: { fontSize: 15, fontWeight: '600' },
  planCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 24, padding: 16, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  planLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planText: { gap: 2 },
  planTitle: { fontSize: 16, fontWeight: '700' },
  planSubtitle: { fontSize: 13, opacity: 0.6 },
});
