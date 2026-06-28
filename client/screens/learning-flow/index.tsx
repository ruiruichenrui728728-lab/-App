/**
 * 全链路学习流 - 主页面
 * 展示今日学习概览、快速入口和进度
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { LearningApi, CheckInApi } from '../../utils/learningApi';
import { LearningCoach } from '../../components/study/LearningCoach';

// ==================== 类型 ====================

interface TodayStats {
  cardsToReview: number;
  questionsToReview: number;
  streakDays: number;
  todayProgress: number;
  totalCards: number;
  masteryRate: number;
  isCheckedIn: boolean;
}

// ==================== 组件 ====================

export default function LearningFlowScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [showCoach, setShowCoach] = useState(false);
  const [stats, setStats] = useState<TodayStats>({
    cardsToReview: 0,
    questionsToReview: 0,
    streakDays: 0,
    todayProgress: 0,
    totalCards: 0,
    masteryRate: 0,
    isCheckedIn: false,
  });

  // ==================== 获取数据 ====================

  const fetchData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      const overview = await LearningApi.getOverview().catch(() => null);
      if (overview) {
        const totalToday = overview.cards_to_review_today + overview.questions_to_review_today;
        const completedToday = overview.today_check_in
          ? overview.today_check_in.cards_reviewed + overview.today_check_in.questions_solved
          : 0;
        const progress = totalToday > 0
          ? Math.round((completedToday / totalToday) * 100)
          : overview.today_check_in ? 100 : 0;

        setStats({
          cardsToReview: overview.cards_to_review_today,
          questionsToReview: overview.questions_to_review_today,
          streakDays: overview.streak_days,
          todayProgress: progress,
          totalCards: overview.total_cards,
          masteryRate: overview.mastery_rate,
          isCheckedIn: !!overview.today_check_in,
        });
      }
    } catch (error) {
      console.error('获取学习数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  // ==================== 打卡 ====================

  const handleCheckIn = async () => {
    if (stats.isCheckedIn) {
      Alert.alert('已打卡', '今天已经打过卡了！');
      return;
    }
    if (checkingIn) return;
    setCheckingIn(true);
    try {
      await CheckInApi.checkIn({
        cards_reviewed: stats.cardsToReview,
        questions_solved: stats.questionsToReview,
      });
      setStats(prev => ({
        ...prev,
        todayProgress: 100,
        streakDays: prev.streakDays + 1,
        isCheckedIn: true,
      }));
      Alert.alert('🎉 打卡成功！', '继续保持，明天见！');
    } catch (error: any) {
      Alert.alert('打卡失败', error.message || '请稍后重试');
    } finally {
      setCheckingIn(false);
    }
  };

  // ==================== 加载状态 ====================

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </ThemedView>
    );
  }

  // ==================== 渲染 ====================

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* 今日任务 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>📋 今日任务</ThemedText>

          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={[styles.statCard, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/cards/review')}
            >
              <View style={[styles.statIcon, { backgroundColor: '#FF6B6B20' }]}>
                <Ionicons name="document-text" size={24} color="#FF6B6B" />
              </View>
              <ThemedText style={styles.statNumber}>{stats.cardsToReview}</ThemedText>
              <ThemedText style={styles.statLabel}>待复习卡片</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statCard, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/wrong-questions')}
            >
              <View style={[styles.statIcon, { backgroundColor: '#4ECDC420' }]}>
                <Ionicons name="close-circle" size={24} color="#4ECDC4" />
              </View>
              <ThemedText style={styles.statNumber}>{stats.questionsToReview}</ThemedText>
              <ThemedText style={styles.statLabel}>待复习错题</ThemedText>
            </TouchableOpacity>
          </View>

          {/* 进度条 */}
          <View style={[styles.progressCard, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.progressHeader}>
              <ThemedText style={styles.progressTitle}>今日进度</ThemedText>
              <ThemedText style={[styles.progressPercent, { color: theme.primary }]}>
                {stats.todayProgress}%
              </ThemedText>
            </View>
            <View style={[styles.progressBar, { backgroundColor: theme.border }]}>
              <View style={[styles.progressFill, { width: `${stats.todayProgress}%`, backgroundColor: theme.primary }]} />
            </View>
          </View>

          {/* 打卡按钮 */}
          <TouchableOpacity
            style={[
              styles.checkInButton,
              {
                backgroundColor: stats.isCheckedIn ? '#4ECDC4' : theme.primary,
                opacity: stats.isCheckedIn ? 0.7 : 1,
              },
            ]}
            onPress={handleCheckIn}
            disabled={stats.isCheckedIn || checkingIn}
          >
            <Ionicons name={stats.isCheckedIn ? 'checkmark-circle' : 'add-circle'} size={24} color="#fff" />
            <Text style={styles.checkInText}>
              {stats.isCheckedIn ? '今日已完成' : '立即打卡'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 学习数据 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>📊 学习数据</ThemedText>
          <View style={[styles.dataCard, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.dataRow}>
              <View style={styles.dataItem}>
                <Ionicons name="flame" size={22} color="#FFE66D" />
                <View>
                  <ThemedText style={styles.dataNumber}>{stats.streakDays}</ThemedText>
                  <ThemedText style={styles.dataLabel}>连续天数</ThemedText>
                </View>
              </View>
              <View style={styles.dataItem}>
                <Ionicons name="library" size={22} color="#6BCB77" />
                <View>
                  <ThemedText style={styles.dataNumber}>{stats.totalCards}</ThemedText>
                  <ThemedText style={styles.dataLabel}>知识卡片</ThemedText>
                </View>
              </View>
              <View style={styles.dataItem}>
                <Ionicons name="trophy" size={22} color="#4D96FF" />
                <View>
                  <ThemedText style={styles.dataNumber}>{stats.masteryRate}%</ThemedText>
                  <ThemedText style={styles.dataLabel}>掌握率</ThemedText>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* 快捷入口 — 精简为4个核心 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>🚀 快捷入口</ThemedText>
          <View style={styles.quickActions}>
            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/cards')}
            >
              <Ionicons name="albums" size={22} color="#3498DB" />
              <ThemedText style={styles.quickText}>知识卡片</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/wrong-questions')}
            >
              <Ionicons name="alert-circle" size={22} color="#E74C3C" />
              <ThemedText style={styles.quickText}>错题本</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/notes')}
            >
              <Ionicons name="pencil" size={22} color="#9B59B6" />
              <ThemedText style={styles.quickText}>记笔记</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/check-in')}
            >
              <Ionicons name="calendar" size={22} color="#2ECC71" />
              <ThemedText style={styles.quickText}>打卡记录</ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* AI 教练悬浮按钮 */}
      <TouchableOpacity
        style={[styles.coachButton, { backgroundColor: theme.primary }]}
        onPress={() => setShowCoach(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.coachButtonIcon}>🤖</Text>
        <Text style={styles.coachButtonText}>AI 教练</Text>
      </TouchableOpacity>

      {/* AI 教练弹窗 */}
      <LearningCoach visible={showCoach} onClose={() => setShowCoach(false)} />
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  section: { paddingHorizontal: 16, marginBottom: 24, marginTop: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },

  statsGrid: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  statCard: { flex: 1, padding: 16, borderRadius: 16, alignItems: 'center' },
  statIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  statNumber: { fontSize: 28, fontWeight: '700' },
  statLabel: { fontSize: 12, opacity: 0.6, marginTop: 4 },

  progressCard: { padding: 16, borderRadius: 16, marginBottom: 12 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  progressTitle: { fontSize: 15, fontWeight: '600' },
  progressPercent: { fontSize: 15, fontWeight: '700' },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },

  checkInButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 16, borderRadius: 16, gap: 8,
  },
  checkInText: { color: '#fff', fontSize: 17, fontWeight: '600' },

  dataCard: { padding: 16, borderRadius: 16 },
  dataRow: { flexDirection: 'row', justifyContent: 'space-around' },
  dataItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dataNumber: { fontSize: 20, fontWeight: '700' },
  dataLabel: { fontSize: 12, opacity: 0.6 },

  quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickAction: {
    width: '47%', padding: 16, borderRadius: 16,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  quickText: { fontSize: 15, fontWeight: '500' },
  bottomSpacer: { height: 100 },
  coachButton: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  coachButtonIcon: {
    fontSize: 20,
  },
  coachButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});
