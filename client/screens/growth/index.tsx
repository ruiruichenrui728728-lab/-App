/**
 * 成长日记 - 主页面（六大板块导航）
 * 逻辑链条：计划 → 执行 → 记录 → 养成 → 工具 → 智能辅助
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { GoalStorage, RecordStorage } from '@/utils/habitGoalStorage';
import dayjs from 'dayjs';

const SCREEN_WIDTH = Dimensions.get('window').width;

/** 大板块定义 */
interface HubSection {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  bgColor: string;
  iconBg: string;
  route: string;
}

const SECTIONS: HubSection[] = [
  {
    id: 'plan',
    title: '计划导入',
    subtitle: '导入课程表 · 创建学习计划',
    icon: 'file-import',
    color: '#D4A574',
    bgColor: '#FFF8F0',
    iconBg: '#F0D9BE',
    route: '/growth/plan-import',
  },
  {
    id: 'companion',
    title: '任务进度跟进',
    subtitle: 'AI陪伴追踪 · 打卡进度条',
    icon: 'list-check',
    color: '#E67E22',
    bgColor: '#FFF5ED',
    iconBg: '#FFE0C2',
    route: '/growth/companion-progress',
  },
  {
    id: 'diary',
    title: '日记导入',
    subtitle: '记录每日心情 · 碎碎念',
    icon: 'book-open',
    color: '#9B59B6',
    bgColor: '#F9F0FF',
    iconBg: '#E8D5F5',
    route: '/growth/diary',
  },
  {
    id: 'habit',
    title: '习惯追踪',
    subtitle: '设定目标 · 记录习惯 · AI评判',
    icon: 'fire',
    color: '#E8789A',
    bgColor: '#FFF0F5',
    iconBg: '#FFD6E3',
    route: '/growth/habit-tracker',
  },
  {
    id: 'tools',
    title: '学习工具',
    subtitle: '笔记 · 卡片 · 错题本 · 打卡',
    icon: 'toolbox',
    color: '#3498DB',
    bgColor: '#EFF7FF',
    iconBg: '#CDE2F5',
    route: '/growth/tools',
  },
  {
    id: 'ai',
    title: 'AI 助手',
    subtitle: 'AI 建构 · 智能问答 · 错题总结',
    icon: 'robot',
    color: '#6C5CE7',
    bgColor: '#F3F0FF',
    iconBg: '#D5D0F5',
    route: '/growth/ai-assistant',
  },
];

const QUOTES = [
  '不积跬步，无以至千里；不积小流，无以成江海。',
  '种一棵树最好的时间是十年前，其次是现在。',
  '每一个微小的坚持，都在悄悄改变你的人生轨迹。',
  '成功不是将来才有的，而是从决定去做的那一刻起，持续累积而成。',
  '自律的顶端是享受孤独，成长的本质是习惯的力量。',
  '你今天的努力，是幸运的伏笔；当下的付出，是明日的花开。',
  '人生没有白走的路，每一步都算数。',
  '世界上最快的捷径，就是脚踏实地。',
];

function getDailyQuote() {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return QUOTES[dayOfYear % QUOTES.length];
}

export default function GrowthDiaryScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [summary, setSummary] = useState({ goals: 0, habits: 0, todayDone: 0, totalToday: 0 });

  useEffect(() => {
    loadSummary();
  }, []);

  const loadSummary = async () => {
    try {
      const allGoals = await GoalStorage.getAll();
      const allRecords = await RecordStorage.getAll();
      const today = dayjs().format('YYYY-MM-DD');
      let todayDone = 0;
      allRecords.forEach((r) => {
        if (r.completedDates.includes(today)) todayDone++;
      });
      setSummary({
        goals: allGoals.filter((g) => g.status === 'active').length,
        habits: allRecords.length,
        todayDone,
        totalToday: allRecords.length,
      });
    } catch (_) {}
  };

  const handleSectionPress = (route: string) => {
    router.push(route);
  };

  const dailyQuote = getDailyQuote();

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ===== 头部标题 ===== */}
        <View style={styles.header}>
          <ThemedText style={styles.title}>成长日记</ThemedText>
          <ThemedText style={styles.subtitle}>记录每一步成长</ThemedText>
        </View>

        {/* ===== 每日激励卡片 ===== */}
        <View style={[styles.inspireCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.inspireTop}>
            <FontAwesome6 name="quote-left" size={16} color="#D4A574" solid />
            <ThemedText style={styles.inspireText}>{dailyQuote}</ThemedText>
          </View>
          <View style={styles.inspireStats}>
            <View style={styles.inspireStatItem}>
              <FontAwesome6 name="bullseye" size={14} color="#D4A574" solid />
              <ThemedText style={styles.inspireStatNum}>{summary.goals}</ThemedText>
              <ThemedText style={styles.inspireStatLabel}>进行中目标</ThemedText>
            </View>
            <View style={styles.inspireDivider} />
            <View style={styles.inspireStatItem}>
              <FontAwesome6 name="fire" size={14} color="#E8789A" solid />
              <ThemedText style={styles.inspireStatNum}>{summary.habits}</ThemedText>
              <ThemedText style={styles.inspireStatLabel}>追踪习惯</ThemedText>
            </View>
            <View style={styles.inspireDivider} />
            <View style={styles.inspireStatItem}>
              <FontAwesome6 name="check-circle" size={14} color="#27AE60" solid />
              <ThemedText style={styles.inspireStatNum}>
                {summary.totalToday > 0 ? Math.round((summary.todayDone / summary.totalToday) * 100) : 0}%
              </ThemedText>
              <ThemedText style={styles.inspireStatLabel}>今日完成</ThemedText>
            </View>
          </View>
        </View>

        {/* ===== 板块标题 ===== */}
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>学习功能板块</ThemedText>
          <ThemedText style={styles.sectionHint}>计划 → 执行 → 记录 → 养成 → 工具 → 智能</ThemedText>
        </View>

        {/* ===== 板块网格 ===== */}
        <View style={styles.hubGrid}>
          {SECTIONS.map((section) => (
            <TouchableOpacity
              key={section.id}
              style={[
                styles.hubCard,
                { backgroundColor: section.bgColor },
              ]}
              onPress={() => handleSectionPress(section.route)}
              activeOpacity={0.75}
            >
              <View style={[styles.hubIconWrap, { backgroundColor: section.iconBg }]}>
                <FontAwesome6
                  name={section.icon as any}
                  size={22}
                  color={section.color}
                  solid
                />
              </View>
              <ThemedText style={[styles.hubTitle, { color: section.color }]}>
                {section.title}
              </ThemedText>
              <ThemedText style={[styles.hubSubtitle, { color: section.color }]}>
                {section.subtitle}
              </ThemedText>
              <View style={styles.hubArrow}>
                <FontAwesome6 name="arrow-right" size={12} color={section.color} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* ===== 底部留白 ===== */}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  // ===== 头部 =====
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.5, marginTop: 4 },

  // ===== 激励卡片 =====
  inspireCard: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 20,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  inspireTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 18,
  },
  inspireText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 24,
    opacity: 0.75,
  },
  inspireStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  inspireStatItem: {
    alignItems: 'center',
    gap: 4,
  },
  inspireStatNum: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  inspireStatLabel: {
    fontSize: 11,
    opacity: 0.45,
    marginTop: 2,
  },
  inspireDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(0,0,0,0.08)',
  },

  // ===== 板块标题 =====
  sectionHeader: { paddingHorizontal: 20, marginBottom: 14, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  sectionHint: { fontSize: 12, opacity: 0.4, marginTop: 4 },

  // ===== 板块网格 =====
  hubGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
  },
  hubCard: {
    width: (SCREEN_WIDTH - 42) / 3,
    borderRadius: 18,
    padding: 16,
    paddingBottom: 34,
    minHeight: 145,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
  },
  hubIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  hubTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  hubSubtitle: {
    fontSize: 10,
    opacity: 0.5,
    lineHeight: 16,
  },
  hubArrow: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },

  // ===== 底部 =====
  bottomSpacer: { height: 20 },
});
