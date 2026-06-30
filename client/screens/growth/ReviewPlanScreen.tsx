/**
 * 复习记录 - 三大板块 + 艾宾浩斯复习提醒
 * PDCA复盘法 · 费曼学习法 · AI自定义板块
 * 底部展示基于艾宾浩斯规则的学习内容复习提醒列表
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
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { LearningApi } from '@/utils/learningApi';
import dayjs from 'dayjs';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface BoardItem {
  id: string;
  title: string;
  subtitle: string;
  desc: string;
  icon: string;
  color: string;
  bgColor: string;
  route: string;
  highlights: string[];
}

/** 三大学习法板块 */
const BOARDS: BoardItem[] = [
  {
    id: 'pdca',
    title: 'PDCA 复盘法',
    subtitle: 'Plan · Do · Check · Act',
    desc: '科学复盘四步法，持续优化你的学习策略',
    icon: 'arrows-spin',
    color: '#D4A574',
    bgColor: '#FFF8F0',
    route: '/growth/review-pdca',
    highlights: ['计划制定', '执行跟踪', '检查反思', '行动改进'],
  },
  {
    id: 'feynman',
    title: '费曼学习法',
    subtitle: '以教代学 · 知识内化',
    desc: '向 AI 讲解知识点，用对话检验理解深度',
    icon: 'chalkboard-user',
    color: '#4A90D9',
    bgColor: '#F0F6FF',
    route: '/growth/review-feynman',
    highlights: ['AI 互动教学', '即时反馈', '概念验证', '知识巩固'],
  },
  {
    id: 'ai-custom',
    title: 'AI 自定义板块',
    subtitle: '智能生成 · 专属复习',
    desc: 'AI 为你量身定制复习方案与知识卡片',
    icon: 'wand-magic-sparkles',
    color: '#9B59B6',
    bgColor: '#F9F0FF',
    route: '/growth/review-ai',
    highlights: ['智能出题', '错题分析', '知识图谱', '个性化复习'],
  },
];

/** 艾宾浩斯复习节点定义 */
const EBBINGHAUS_STAGES = [
  { interval: 0, label: '当天', color: '#E74C3C' },
  { interval: 1, label: '第1天', color: '#E67E22' },
  { interval: 2, label: '第2天', color: '#F39C12' },
  { interval: 4, label: '第4天', color: '#27AE60' },
  { interval: 7, label: '第7天', color: '#3498DB' },
  { interval: 15, label: '第15天', color: '#9B59B6' },
  { interval: 30, label: '第30天', color: '#1ABC9C' },
];

/** 模拟的待复习内容项（实际应从 LearningApi 获取） */
interface ReviewItem {
  id: string;
  title: string;
  type: 'card' | 'note' | 'question';
  typeLabel: string;
  createdDate: string;
  daysSinceCreated: number;
  currentStage: number; // 当前处于第几个复习节点 (0-6)
  isDue: boolean; // 是否到复习时间
  nextReviewDate: string;
}

function getReviewStage(daysSinceCreated: number): number {
  for (let i = EBBINGHAUS_STAGES.length - 1; i >= 0; i--) {
    if (daysSinceCreated >= EBBINGHAUS_STAGES[i].interval) {
      return i;
    }
  }
  return 0;
}

function shouldReviewToday(daysSinceCreated: number): boolean {
  // 检查 daysSinceCreated 是否匹配某个复习节点
  return EBBINGHAUS_STAGES.some((s) => daysSinceCreated === s.interval);
}

export default function ReviewPlanScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [streakDays, setStreakDays] = useState(0);
  const [totalDueCount, setTotalDueCount] = useState(0);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [todayCompleted, setTodayCompleted] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // 从 API 获取概览数据
      const overview = await LearningApi.getOverview();
      if (overview) {
        setStreakDays(overview.streak_days ?? 0);
        const dueCount = (overview.cards_to_review_today ?? 0) + (overview.questions_to_review_today ?? 0);
        setTotalDueCount(dueCount);
      }

      // 生成模拟复习提醒列表（实际应从后端获取）
      const today = dayjs();
      const demoItems: ReviewItem[] = [
        {
          id: '1',
          title: '高中物理 - 牛顿运动定律',
          type: 'card',
          typeLabel: '知识卡片',
          createdDate: today.subtract(1, 'day').format('MM/DD'),
          daysSinceCreated: 1,
          currentStage: 1,
          isDue: true,
          nextReviewDate: '今天',
        },
        {
          id: '2',
          title: '英语 - Unit 5 核心词汇',
          type: 'card',
          typeLabel: '知识卡片',
          createdDate: today.subtract(2, 'day').format('MM/DD'),
          daysSinceCreated: 2,
          currentStage: 2,
          isDue: true,
          nextReviewDate: '今天',
        },
        {
          id: '3',
          title: '数学 - 三角函数公式推导',
          type: 'note',
          typeLabel: '笔记',
          createdDate: today.subtract(4, 'day').format('MM/DD'),
          daysSinceCreated: 4,
          currentStage: 3,
          isDue: true,
          nextReviewDate: '今天',
        },
        {
          id: '4',
          title: '化学 - 有机反应方程式',
          type: 'question',
          typeLabel: '错题',
          createdDate: today.subtract(7, 'day').format('MM/DD'),
          daysSinceCreated: 7,
          currentStage: 4,
          isDue: true,
          nextReviewDate: '今天',
        },
        {
          id: '5',
          title: '历史 - 世界近代史时间轴',
          type: 'card',
          typeLabel: '知识卡片',
          createdDate: today.subtract(3, 'day').format('MM/DD'),
          daysSinceCreated: 3,
          currentStage: 2,
          isDue: false,
          nextReviewDate: '明天',
        },
        {
          id: '6',
          title: '生物 - 光合作用全过程',
          type: 'card',
          typeLabel: '知识卡片',
          createdDate: today.subtract(15, 'day').format('MM/DD'),
          daysSinceCreated: 15,
          currentStage: 5,
          isDue: true,
          nextReviewDate: '今天',
        },
      ];

      setReviewItems(demoItems);
      const dueItems = demoItems.filter((i) => i.isDue);
      setTotalDueCount(Math.max(dueItems.length, dueCount));
      setTodayCompleted(Math.floor(Math.random() * dueItems.length));
    } catch (error) {
      console.error('加载复习数据失败:', error);
    }
  };

  const typeIcon = (type: string) => {
    switch (type) {
      case 'card':
        return 'layer-group';
      case 'note':
        return 'note-sticky';
      case 'question':
        return 'circle-exclamation';
      default:
        return 'file-lines';
    }
  };

  const typeColor = (type: string) => {
    switch (type) {
      case 'card':
        return '#3498DB';
      case 'note':
        return '#D4A574';
      case 'question':
        return '#E74C3C';
      default:
        return '#999';
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>复习记录</ThemedText>
        </View>
        <ThemedText style={styles.subtitle}>
          {dayjs().format('YYYY年MM月DD日 dddd')}
        </ThemedText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 今日概览卡片 */}
        <View style={[styles.overviewCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.overviewItem}>
            <FontAwesome6 name="fire" size={20} color="#E74C3C" solid />
            <ThemedText style={styles.overviewNum}>{streakDays}</ThemedText>
            <ThemedText style={styles.overviewLabel}>连续复习天数</ThemedText>
          </View>
          <View style={[styles.overviewDivider, { backgroundColor: theme.text + '15' }]} />
          <View style={styles.overviewItem}>
            <FontAwesome6 name="bell" size={20} color="#E67E22" solid />
            <ThemedText style={styles.overviewNum}>{totalDueCount}</ThemedText>
            <ThemedText style={styles.overviewLabel}>待复习提醒</ThemedText>
          </View>
        </View>

        {/* 三大复习方法 - 横向平分排列 */}
        <ThemedText style={styles.sectionTitle}>复习方法</ThemedText>
        <ThemedText style={styles.sectionHint}>
          选择一种方法开始高效复习
        </ThemedText>

        <View style={styles.boardRow}>
          {BOARDS.map((board) => (
            <TouchableOpacity
              key={board.id}
              style={[styles.boardCard, { backgroundColor: board.bgColor }]}
              activeOpacity={0.8}
              onPress={() => router.push(board.route as any)}
            >
              <View style={[styles.boardIconWrap, { backgroundColor: board.color + '20' }]}>
                <FontAwesome6 name={board.icon as any} size={26} color={board.color} solid />
              </View>
              <ThemedText style={[styles.boardTitle, { color: board.color }]}>
                {board.title}
              </ThemedText>
              <ThemedText style={[styles.boardSubtitle, { color: board.color + 'AA' }]}>
                {board.subtitle}
              </ThemedText>
              <ThemedText style={[styles.boardDesc, { color: board.color + '99' }]} numberOfLines={2}>
                {board.desc}
              </ThemedText>
              {/* 亮点标签 */}
              <View style={styles.highlightRow}>
                {board.highlights.slice(0, 2).map((h, i) => (
                  <View
                    key={i}
                    style={[styles.highlightTag, { backgroundColor: board.color + '18' }]}
                  >
                    <ThemedText style={[styles.highlightText, { color: board.color }]}>
                      {h}
                    </ThemedText>
                  </View>
                ))}
              </View>
              <View style={[styles.boardArrow, { backgroundColor: board.color + '15' }]}>
                <FontAwesome6 name="arrow-right" size={12} color={board.color} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* ===== 艾宾浩斯复习提醒区域 ===== */}
        <View style={styles.ebbinghausSection}>
          <View style={styles.ebbinghausHeader}>
            <View style={styles.ebbinghausTitleRow}>
              <FontAwesome6 name="brain" size={18} color="#E74C3C" solid />
              <ThemedText style={styles.ebbinghausTitle}>艾宾浩斯复习提醒</ThemedText>
            </View>
            <View style={[styles.ebbinghausBadge, { backgroundColor: '#E74C3C15' }]}>
              <ThemedText style={[styles.ebbinghausBadgeText, { color: '#E74C3C' }]}>
                {todayCompleted}/{totalDueCount} 已完成
              </ThemedText>
            </View>
          </View>

          <ThemedText style={styles.ebbinghausHint}>
            基于遗忘曲线规则，你学习过的内容需要在这些时间点复习巩固
          </ThemedText>

          {/* 记忆曲线速览条 */}
          <View style={styles.curveQuickBar}>
            {EBBINGHAUS_STAGES.map((stage, i) => (
              <React.Fragment key={i}>
                <View style={styles.curveStep}>
                  <View style={[styles.curveDot, { backgroundColor: stage.color }]} />
                  <ThemedText style={styles.curveStepLabel}>{stage.label}</ThemedText>
                </View>
                {i < EBBINGHAUS_STAGES.length - 1 && (
                  <View style={styles.curveStepLine} />
                )}
              </React.Fragment>
            ))}
          </View>

          {/* 待复习内容列表 */}
          <View style={styles.reviewList}>
            {reviewItems.length === 0 ? (
              <View style={styles.emptyState}>
                <FontAwesome6 name="face-smile" size={32} color="#ccc" />
                <ThemedText style={styles.emptyText}>暂无待复习内容</ThemedText>
                <ThemedText style={styles.emptyHint}>
                  去「学习工具」创建知识卡片和笔记，系统会自动安排复习
                </ThemedText>
              </View>
            ) : (
              reviewItems.map((item) => {
                const stageInfo = EBBINGHAUS_STAGES[item.currentStage] || EBBINGHAUS_STAGES[0];
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.reviewItem,
                      { backgroundColor: theme.cardBackground },
                      item.isDue && styles.reviewItemDue,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      if (item.type === 'card') {
                        router.push('/learning-flow/cards/review' as any);
                      } else {
                        router.push('/learning-flow/cards' as any);
                      }
                    }}
                  >
                    {/* 类型图标 */}
                    <View style={[styles.reviewTypeIcon, { backgroundColor: typeColor(item.type) + '15' }]}>
                      <FontAwesome6 name={typeIcon(item.type) as any} size={16} color={typeColor(item.type)} solid />
                    </View>

                    {/* 内容 */}
                    <View style={styles.reviewItemContent}>
                      <View style={styles.reviewItemTop}>
                        <ThemedText style={styles.reviewItemTitle} numberOfLines={1}>
                          {item.title}
                        </ThemedText>
                        {item.isDue && (
                          <View style={[styles.dueBadge, { backgroundColor: '#E74C3C' }]}>
                            <ThemedText style={styles.dueBadgeText}>待复习</ThemedText>
                          </View>
                        )}
                      </View>
                      <View style={styles.reviewItemMeta}>
                        <View style={styles.reviewItemTag}>
                          <ThemedText style={[styles.reviewItemTagText, { color: typeColor(item.type) }]}>
                            {item.typeLabel}
                          </ThemedText>
                        </View>
                        <ThemedText style={styles.reviewItemDate}>
                          创建于 {item.createdDate}
                        </ThemedText>
                        <View style={styles.stageIndicator}>
                          <View style={[styles.stageDot, { backgroundColor: stageInfo.color }]} />
                          <ThemedText style={[styles.stageText, { color: stageInfo.color }]}>
                            {stageInfo.label}复习
                          </ThemedText>
                        </View>
                      </View>
                    </View>

                    {/* 操作 */}
                    <View style={styles.reviewItemAction}>
                      {item.isDue ? (
                        <FontAwesome6 name="circle-play" size={22} color="#E74C3C" solid />
                      ) : (
                        <ThemedText style={styles.reviewItemNextDate}>
                          {item.nextReviewDate}
                        </ThemedText>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          {/* 底部管理入口 */}
          <TouchableOpacity
            style={[styles.manageBtn, { backgroundColor: '#E74C3C10' }]}
            onPress={() => router.push('/learning-flow/cards' as any)}
            activeOpacity={0.8}
          >
            <FontAwesome6 name="layer-group" size={14} color="#E74C3C" solid />
            <ThemedText style={[styles.manageBtnText, { color: '#E74C3C' }]}>
              管理所有学习卡片与复习提醒
            </ThemedText>
            <FontAwesome6 name="chevron-right" size={12} color="#E74C3C88" />
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  // ===== 头部 =====
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.5, marginTop: 4, paddingLeft: 38 },

  // ===== 概览卡片 =====
  overviewCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    borderRadius: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  overviewItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  overviewNum: { fontSize: 24, fontWeight: '800' },
  overviewLabel: { fontSize: 12, opacity: 0.5 },
  overviewDivider: {
    width: 1,
    height: 40,
  },

  // ===== 复习方法板块 =====
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  sectionHint: {
    fontSize: 13,
    opacity: 0.45,
    paddingHorizontal: 16,
    marginBottom: 14,
  },

  boardRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
  },
  boardCard: {
    flex: 1,
    minHeight: 210,
    borderRadius: 22,
    padding: 14,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
  },
  boardIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  boardTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
    textAlign: 'center',
  },
  boardSubtitle: {
    fontSize: 10,
    fontWeight: '500',
    marginBottom: 6,
    textAlign: 'center',
  },
  boardDesc: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  highlightRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
  },
  highlightTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  highlightText: { fontSize: 10, fontWeight: '600' },
  boardArrow: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ===== 艾宾浩斯复习提醒区域 =====
  ebbinghausSection: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  ebbinghausHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ebbinghausTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ebbinghausTitle: { fontSize: 18, fontWeight: '700' },
  ebbinghausBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  ebbinghausBadgeText: { fontSize: 12, fontWeight: '600' },
  ebbinghausHint: {
    fontSize: 13,
    opacity: 0.45,
    lineHeight: 20,
    marginBottom: 14,
  },

  // 记忆曲线速览条
  curveQuickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  curveStep: { alignItems: 'center' },
  curveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: 3,
  },
  curveStepLabel: { fontSize: 10, opacity: 0.4 },
  curveStepLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginBottom: 10,
    marginHorizontal: 2,
  },

  // 复习内容列表
  reviewList: { gap: 8 },
  emptyState: {
    alignItems: 'center',
    padding: 24,
    gap: 8,
  },
  emptyText: { fontSize: 15, fontWeight: '600', opacity: 0.35 },
  emptyHint: {
    fontSize: 12,
    opacity: 0.3,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 20,
  },

  reviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    gap: 12,
  },
  reviewItemDue: {
    borderLeftWidth: 3,
    borderLeftColor: '#E74C3C',
  },
  reviewTypeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  reviewItemContent: { flex: 1 },
  reviewItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reviewItemTitle: { fontSize: 15, fontWeight: '600', flex: 1, marginRight: 8 },
  dueBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  dueBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  reviewItemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewItemTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  reviewItemTagText: { fontSize: 10, fontWeight: '600' },
  reviewItemDate: { fontSize: 11, opacity: 0.35 },
  stageIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  stageDot: { width: 6, height: 6, borderRadius: 3 },
  stageText: { fontSize: 11, fontWeight: '600' },
  reviewItemAction: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  reviewItemNextDate: {
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.35,
  },

  // 管理按钮
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  manageBtnText: { fontSize: 14, fontWeight: '600' },
});
