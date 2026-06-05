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
import { LearningApi, CheckInApi, CardsApi, WrongQuestionsApi } from '../../utils/learningApi';

// ==================== 类型定义 ====================

interface TodayStats {
  cardsToReview: number;
  questionsToReview: number;
  streakDays: number;
  todayProgress: number;
  totalCards: number;
  masteryRate: number;
  isCheckedIn: boolean;
}

interface MotivationalMessage {
  message: string;
  emoji: string;
}

// ==================== 组件 ====================

export default function LearningFlowScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<TodayStats>({
    cardsToReview: 0,
    questionsToReview: 0,
    streakDays: 0,
    todayProgress: 0,
    totalCards: 0,
    masteryRate: 0,
    isCheckedIn: false,
  });
  const [motivation, setMotivation] = useState<MotivationalMessage>({
    message: '坚持学习，成就更好的自己！',
    emoji: '📚',
  });

  // ==================== 获取数据 ====================

  const fetchData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    try {
      // 并行获取所有数据
      const [overview, cardsStats, questionsStats, checkInStats] = await Promise.all([
        LearningApi.getOverview().catch(() => null),
        CardsApi.getStats().catch(() => null),
        WrongQuestionsApi.getDueCount().catch(() => ({ count: 0 })),
        CheckInApi.getStats().catch(() => null),
      ]);

      if (overview) {
        // 计算今日进度
        const totalToday = overview.cards_to_review_today + overview.questions_to_review_today;
        const completedToday = overview.today_check_in 
          ? overview.today_check_in.cards_reviewed + overview.today_check_in.questions_solved
          : 0;
        const progress = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : (overview.today_check_in ? 100 : 0);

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

      // 更新激励语
      if (overview?.motivational_message) {
        const [emoji, ...messageParts] = overview.motivational_message.split(' ');
        setMotivation({
          emoji: emoji || '📚',
          message: messageParts.join(' ') || '坚持学习，成就更好的自己！',
        });
      }
    } catch (error) {
      console.error('获取学习数据失败:', error);
      // 使用默认值
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ==================== 刷新数据 ====================

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  // ==================== 打卡操作 ====================

  const handleCheckIn = async () => {
    if (!isAuthenticated) {
      Alert.alert('提示', '请先登录后再打卡');
      return;
    }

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
      if (error.message?.includes('已打卡')) {
        Alert.alert('提示', '今日已打卡');
      } else {
        Alert.alert('打卡失败', error.message || '请稍后重试');
      }
    }
  };

  // ==================== 渲染 ====================

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.text }]}>加载中...</Text>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* 激励语 */}
        <View style={[styles.motivationCard, { backgroundColor: theme.primary + '15' }]}>
          <Text style={styles.motivationEmoji}>{motivation.emoji}</Text>
          <ThemedText style={styles.motivationText}>{motivation.message}</ThemedText>
        </View>

        {/* 今日概览 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>📋 今日任务</ThemedText>
          
          <View style={styles.statsGrid}>
            {/* 待复习卡片 */}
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

            {/* 待复习错题 */}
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

          {/* 今日进度 */}
          <View style={[styles.progressCard, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.progressHeader}>
              <ThemedText style={styles.progressTitle}>今日进度</ThemedText>
              <ThemedText style={[styles.progressPercent, { color: theme.primary }]}>
                {stats.todayProgress}%
              </ThemedText>
            </View>
            <View style={[styles.progressBar, { backgroundColor: theme.border }]}>
              <View
                style={[
                  styles.progressFill,
                  { 
                    width: `${stats.todayProgress}%`,
                    backgroundColor: theme.primary
                  }
                ]}
              />
            </View>
          </View>

          {/* 打卡按钮 */}
          <TouchableOpacity
            style={[
              styles.checkInButton,
              { 
                backgroundColor: stats.isCheckedIn ? '#4ECDC4' : theme.primary,
                opacity: stats.isCheckedIn ? 0.7 : 1
              }
            ]}
            onPress={handleCheckIn}
            disabled={stats.isCheckedIn}
          >
            <Ionicons 
              name={stats.isCheckedIn ? "checkmark-circle" : "add-circle"} 
              size={24} 
              color="#fff" 
            />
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
                <View style={[styles.dataIcon, { backgroundColor: '#FFE66D20' }]}>
                  <Ionicons name="flame" size={20} color="#FFE66D" />
                </View>
                <View>
                  <ThemedText style={styles.dataNumber}>{stats.streakDays}</ThemedText>
                  <ThemedText style={styles.dataLabel}>连续天数</ThemedText>
                </View>
              </View>

              <View style={styles.dataItem}>
                <View style={[styles.dataIcon, { backgroundColor: '#6BCB7720' }]}>
                  <Ionicons name="library" size={20} color="#6BCB77" />
                </View>
                <View>
                  <ThemedText style={styles.dataNumber}>{stats.totalCards}</ThemedText>
                  <ThemedText style={styles.dataLabel}>知识卡片</ThemedText>
                </View>
              </View>

              <View style={styles.dataItem}>
                <View style={[styles.dataIcon, { backgroundColor: '#4D96FF20' }]}>
                  <Ionicons name="trophy" size={20} color="#4D96FF" />
                </View>
                <View>
                  <ThemedText style={styles.dataNumber}>{stats.masteryRate}%</ThemedText>
                  <ThemedText style={styles.dataLabel}>掌握率</ThemedText>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* 快速入口 */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>🚀 快速入口</ThemedText>
          
          <View style={styles.quickActions}>
            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/notes')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#9B59B620' }]}>
                <Ionicons name="pencil" size={24} color="#9B59B6" />
              </View>
              <ThemedText style={styles.quickText}>记笔记</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/cards')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#3498DB20' }]}>
                <Ionicons name="albums" size={24} color="#3498DB" />
              </View>
              <ThemedText style={styles.quickText}>知识卡片</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/wrong-questions')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#E74C3C20' }]}>
                <Ionicons name="alert-circle" size={24} color="#E74C3C" />
              </View>
              <ThemedText style={styles.quickText}>错题本</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickAction, { backgroundColor: theme.cardBackground }]}
              onPress={() => router.push('/learning-flow/check-in')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#2ECC7120' }]}>
                <Ionicons name="calendar" size={24} color="#2ECC71" />
              </View>
              <ThemedText style={styles.quickText}>打卡记录</ThemedText>
            </TouchableOpacity>
          </View>
        </View>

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  motivationCard: {
    margin: 16,
    padding: 20,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  motivationEmoji: {
    fontSize: 40,
    marginRight: 16,
  },
  motivationText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 4,
  },
  progressCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  progressPercent: {
    fontSize: 15,
    fontWeight: '700',
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  checkInText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  dataCard: {
    padding: 16,
    borderRadius: 16,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  dataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dataIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dataNumber: {
    fontSize: 20,
    fontWeight: '700',
  },
  dataLabel: {
    fontSize: 12,
    opacity: 0.6,
  },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickAction: {
    width: '47%',
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickText: {
    fontSize: 15,
    fontWeight: '500',
  },
  bottomSpacer: {
    height: 100,
  },
});
