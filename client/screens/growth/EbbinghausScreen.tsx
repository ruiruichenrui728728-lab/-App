/**
 * 艾宾浩斯记忆曲线页面
 * 科学复习间隔 · 可视化曲线 · 任务追踪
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

// 艾宾浩斯复习节点（天）
const EBBINGHAUS_INTERVALS = [
  { day: 0, label: '学习当天', color: '#E74C3C', retention: 100 },
  { day: 1, label: '第1天', color: '#E67E22', retention: 58 },
  { day: 2, label: '第2天', color: '#F39C12', retention: 44 },
  { day: 4, label: '第4天', color: '#27AE60', retention: 36 },
  { day: 7, label: '第7天', color: '#3498DB', retention: 28 },
  { day: 15, label: '第15天', color: '#9B59B6', retention: 25 },
  { day: 30, label: '第30天', color: '#1ABC9C', retention: 21 },
];

interface MemoryStage {
  day: number;
  label: string;
  date: string;
  count: number;
  completed: number;
  color: string;
}

export default function EbbinghausScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [stages, setStages] = useState<MemoryStage[]>([]);
  const [totalCards, setTotalCards] = useState(12);
  const [todayReviewed, setTodayReviewed] = useState(3);
  const [todayTotal, setTodayTotal] = useState(5);
  const [streakDays, setStreakDays] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const overview = await LearningApi.getOverview();
      if (overview) {
        setStreakDays(overview.streak_days ?? 0);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
    }

    // 生成复习节点
    const today = dayjs();
    const generated: MemoryStage[] = EBBINGHAUS_INTERVALS.map((interval) => {
      const targetDate = today.add(interval.day, 'day');
      const count = Math.max(1, Math.floor(Math.random() * 8) + 2);
      const completed = interval.day <= 0 ? todayReviewed : Math.floor(Math.random() * count);
      return {
        day: interval.day,
        label: interval.label,
        date: targetDate.format('MM/DD'),
        count,
        completed,
        color: interval.color,
      };
    });
    setStages(generated);
  };

  // 今天完成的百分比
  const todayPercent = todayTotal > 0 ? Math.round((todayReviewed / todayTotal) * 100) : 0;

  // 记忆曲线数据点（用于可视化）
  const curvePoints = EBBINGHAUS_INTERVALS.map((p) => p.retention);
  const maxRetention = 100;

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>艾宾浩斯记忆曲线</ThemedText>
        </View>
        <ThemedText style={styles.subtitle}>科学复习间隔 · 高效抗遗忘</ThemedText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 今日概览 */}
        <View style={styles.overviewRow}>
          <View style={[styles.overviewCard, { backgroundColor: '#FFF5EB' }]}>
            <FontAwesome6 name="brain" size={20} color="#E67E22" solid />
            <ThemedText style={[styles.overviewNum, { color: '#E67E22' }]}>
              {totalCards}
            </ThemedText>
            <ThemedText style={[styles.overviewLabel, { color: '#C07830' }]}>
              记忆卡片总数
            </ThemedText>
          </View>
          <View style={[styles.overviewCard, { backgroundColor: '#EAFAF3' }]}>
            <FontAwesome6 name="circle-check" size={20} color="#27AE60" solid />
            <ThemedText style={[styles.overviewNum, { color: '#27AE60' }]}>
              {todayPercent}%
            </ThemedText>
            <ThemedText style={[styles.overviewLabel, { color: '#1E7A42' }]}>
              今日完成度
            </ThemedText>
          </View>
          <View style={[styles.overviewCard, { backgroundColor: '#F0F6FF' }]}>
            <FontAwesome6 name="fire" size={20} color="#3498DB" solid />
            <ThemedText style={[styles.overviewNum, { color: '#3498DB' }]}>
              {streakDays}
            </ThemedText>
            <ThemedText style={[styles.overviewLabel, { color: '#2E7DAB' }]}>
              连续天数
            </ThemedText>
          </View>
        </View>

        {/* 今日任务进度 */}
        <View style={[styles.progressCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.progressHeader}>
            <View style={styles.progressTitleRow}>
              <FontAwesome6 name="clock" size={16} color="#D4A574" solid />
              <ThemedText style={styles.progressTitle}>今日复习任务</ThemedText>
            </View>
            <ThemedText style={[styles.progressFraction, { color: '#D4A574' }]}>
              {todayReviewed}/{todayTotal}
            </ThemedText>
          </View>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${todayPercent}%`, backgroundColor: '#D4A574' },
              ]}
            />
          </View>
          <ThemedText style={styles.progressHint}>
            还剩 {todayTotal - todayReviewed} 张卡片待复习
          </ThemedText>
        </View>

        {/* 记忆曲线可视化 */}
        <View style={[styles.curveCard, { backgroundColor: theme.cardBackground }]}>
          <ThemedText style={styles.curveTitle}>📈 遗忘曲线与复习节点</ThemedText>
          <ThemedText style={styles.curveSubtitle}>
            及时复习可将记忆保留率从 20% 提升至 90%+
          </ThemedText>

          {/* 曲线图 */}
          <View style={styles.curveChart}>
            {/* Y轴标签 */}
            <View style={styles.yAxis}>
              <ThemedText style={styles.yLabel}>100%</ThemedText>
              <ThemedText style={styles.yLabel}>75%</ThemedText>
              <ThemedText style={styles.yLabel}>50%</ThemedText>
              <ThemedText style={styles.yLabel}>25%</ThemedText>
              <ThemedText style={styles.yLabel}>0%</ThemedText>
            </View>

            {/* 图表区域 */}
            <View style={styles.chartArea}>
              {/* 网格线 */}
              <View style={[styles.gridLine, { top: '0%' }]} />
              <View style={[styles.gridLine, { top: '25%' }]} />
              <View style={[styles.gridLine, { top: '50%' }]} />
              <View style={[styles.gridLine, { top: '75%' }]} />
              <View style={[styles.gridLine, { top: '100%' }]} />

              {/* 曲线连接线 - SVG 风格的折线 */}
              <View style={styles.curveLineContainer}>
                {curvePoints.map((point, i) => {
                  const x = (i / (curvePoints.length - 1)) * 100;
                  const y = 100 - (point / maxRetention) * 100;
                  return (
                    <React.Fragment key={i}>
                      {/* 连接线到下一个点 */}
                      {i < curvePoints.length - 1 && (() => {
                        const nextX = ((i + 1) / (curvePoints.length - 1)) * 100;
                        const nextY = 100 - (curvePoints[i + 1] / maxRetention) * 100;
                        const dx = nextX - x;
                        const dy = nextY - y;
                        const length = Math.sqrt(dx * dx + dy * dy);
                        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
                        return (
                          <View
                            style={[
                              styles.curveSegment,
                              {
                                left: `${x}%`,
                                top: `${y}%`,
                                width: `${length}%`,
                                transform: [{ rotate: `${angle}deg` }],
                                transformOrigin: 'left center',
                              },
                            ]}
                          />
                        );
                      })()}
                      {/* 数据点 */}
                      <View
                        style={[
                          styles.dataPoint,
                          {
                            left: `${x}%`,
                            top: `${y}%`,
                            backgroundColor: EBBINGHAUS_INTERVALS[i].color,
                          },
                        ]}
                      >
                        <ThemedText style={styles.dataPointText}>
                          {point}%
                        </ThemedText>
                      </View>
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
          </View>

          {/* X轴标签 */}
          <View style={styles.xAxis}>
            {EBBINGHAUS_INTERVALS.map((interval, i) => (
              <ThemedText key={i} style={styles.xLabel}>
                {interval.label}
              </ThemedText>
            ))}
          </View>

          {/* 图例说明 */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#E74C3C' }]} />
              <ThemedText style={styles.legendText}>不复习的记忆曲线</ThemedText>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#27AE60' }]} />
              <ThemedText style={styles.legendText}>及时复习的记忆曲线</ThemedText>
            </View>
          </View>
        </View>

        {/* 复习节点时间线 */}
        <View style={styles.timelineSection}>
          <ThemedText style={styles.timelineTitle}>📅 复习节点规划</ThemedText>

          {stages.map((stage, index) => {
            const isToday = stage.day === 0;
            const isPast = stage.day < 0;
            const isFuture = stage.day > 0;
            const percent = stage.count > 0 ? Math.round((stage.completed / stage.count) * 100) : 0;

            return (
              <View key={index} style={styles.timelineItem}>
                {/* 时间线连接 */}
                {index < stages.length - 1 && (
                  <View style={styles.timelineLine} />
                )}

                {/* 节点 */}
                <View style={styles.timelineNodeRow}>
                  <View
                    style={[
                      styles.timelineNode,
                      {
                        backgroundColor: isToday ? stage.color : stage.color + '30',
                        borderColor: stage.color,
                        borderWidth: isToday ? 3 : 2,
                      },
                    ]}
                  >
                    {isPast ? (
                      <FontAwesome6 name="check" size={10} color="#fff" solid />
                    ) : (
                      <ThemedText style={[styles.timelineDayNum, { color: isToday ? '#fff' : stage.color }]}>
                        {stage.day}
                      </ThemedText>
                    )}
                  </View>

                  {/* 节点内容 */}
                  <View
                    style={[
                      styles.timelineCard,
                      {
                        backgroundColor: isToday ? stage.color + '12' : theme.cardBackground,
                        borderColor: isToday ? stage.color + '40' : 'transparent',
                        borderWidth: isToday ? 1 : 0,
                      },
                    ]}
                  >
                    <View style={styles.timelineCardHeader}>
                      <View>
                        <ThemedText style={[styles.timelineCardTitle, isToday && { color: stage.color, fontWeight: '800' }]}>
                          {stage.label}
                          {isToday && ' 🔔 今天'}
                        </ThemedText>
                        <ThemedText style={styles.timelineCardDate}>{stage.date}</ThemedText>
                      </View>
                      {isToday && (
                        <TouchableOpacity
                          style={[styles.reviewBtn, { backgroundColor: stage.color }]}
                          onPress={() => router.push('/learning-flow/cards/review' as any)}
                        >
                          <ThemedText style={styles.reviewBtnText}>去复习</ThemedText>
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* 进度条 */}
                    <View style={styles.timelineProgressRow}>
                      <View style={styles.timelineProgressBg}>
                        <View
                          style={[
                            styles.timelineProgressFill,
                            { width: `${percent}%`, backgroundColor: stage.color },
                          ]}
                        />
                      </View>
                      <ThemedText style={[styles.timelineProgressText, { color: stage.color }]}>
                        {stage.completed}/{stage.count}
                      </ThemedText>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* 底部操作 */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: '#F0F6FF' }]}
            onPress={() => router.push('/learning-flow/cards' as any)}
          >
            <FontAwesome6 name="layer-group" size={16} color="#3498DB" solid />
            <ThemedText style={[styles.actionBtnText, { color: '#3498DB' }]}>
              管理记忆卡片
            </ThemedText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: '#F9F0FF' }]}
            onPress={() => router.push('/learning-flow/cards/review' as any)}
          >
            <FontAwesome6 name="play" size={16} color="#9B59B6" solid />
            <ThemedText style={[styles.actionBtnText, { color: '#9B59B6' }]}>
              开始今日复习
            </ThemedText>
          </TouchableOpacity>
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.45, marginTop: 4, paddingLeft: 38 },

  // 概览
  overviewRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginTop: 12,
    marginBottom: 16,
  },
  overviewCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    gap: 4,
  },
  overviewNum: { fontSize: 20, fontWeight: '800' },
  overviewLabel: { fontSize: 10, fontWeight: '600' },

  // 今日进度
  progressCard: {
    marginHorizontal: 16,
    padding: 18,
    borderRadius: 20,
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTitle: { fontSize: 16, fontWeight: '700' },
  progressFraction: { fontSize: 18, fontWeight: '800' },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: 8,
    borderRadius: 4,
  },
  progressHint: { fontSize: 12, opacity: 0.4 },

  // 记忆曲线
  curveCard: {
    marginHorizontal: 16,
    padding: 18,
    borderRadius: 20,
    marginBottom: 16,
  },
  curveTitle: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  curveSubtitle: { fontSize: 13, opacity: 0.45, marginBottom: 16 },
  curveChart: {
    flexDirection: 'row',
    height: 180,
    marginBottom: 4,
  },
  yAxis: {
    width: 36,
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  yLabel: { fontSize: 10, opacity: 0.35, textAlign: 'right', paddingRight: 6 },
  chartArea: {
    flex: 1,
    position: 'relative',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  curveLineContainer: {
    flex: 1,
    position: 'relative',
    marginHorizontal: 16,
  },
  curveSegment: {
    position: 'absolute',
    height: 2,
    backgroundColor: '#E74C3C',
    opacity: 0.6,
  },
  dataPoint: {
    position: 'absolute',
    width: 36,
    height: 20,
    marginLeft: -18,
    marginTop: -10,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dataPointText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#fff',
  },
  xAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 52,
    paddingRight: 4,
    marginBottom: 12,
  },
  xLabel: { fontSize: 10, opacity: 0.35 },

  // 图例
  legend: {
    flexDirection: 'row',
    gap: 20,
    paddingTop: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, opacity: 0.45 },

  // 复习节点时间线
  timelineSection: { paddingHorizontal: 16, marginTop: 4 },
  timelineTitle: { fontSize: 17, fontWeight: '700', marginBottom: 14 },
  timelineItem: { position: 'relative' },
  timelineLine: {
    position: 'absolute',
    left: 17,
    top: 28,
    width: 2,
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  timelineNodeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  timelineNode: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  timelineDayNum: { fontSize: 13, fontWeight: '700' },
  timelineCard: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    marginBottom: 4,
  },
  timelineCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  timelineCardTitle: { fontSize: 15, fontWeight: '600' },
  timelineCardDate: { fontSize: 12, opacity: 0.35, marginTop: 2 },
  reviewBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  reviewBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  timelineProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timelineProgressBg: {
    flex: 1,
    height: 5,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  timelineProgressFill: {
    height: 5,
    borderRadius: 2.5,
  },
  timelineProgressText: { fontSize: 12, fontWeight: '600' },

  // 操作按钮
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  actionBtnText: { fontSize: 14, fontWeight: '600' },
});
