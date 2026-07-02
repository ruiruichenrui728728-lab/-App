import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useFontSize } from '@/contexts/FontSizeContext';
import { getReviewPlans, deleteReviewPlan, togglePlanActive, generateReviewPlan } from '../../utils/learningApi';

// 使用 learningApi 中的 ReviewPlan 类型
import { ReviewPlan as ApiReviewPlan } from '../../utils/learningApi';

interface TodayPlanResponse {
  date: string;
  total_cards: number;
  total_questions: number;
  plan?: ApiReviewPlan;
  check_in?: any;
  motivational_message?: string;
}

// 用于显示的计划
interface DisplayPlan {
  id: number;
  name: string;
  source_type: string;
  source_id: number;
  is_active: boolean;
  next_review_date?: string;
}

export default function PlansScreen() {
  const [todayPlan, setTodayPlan] = useState<TodayPlanResponse | null>(null);
  const [displayPlans, setDisplayPlans] = useState<DisplayPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();
  const { scale } = useFontSize();
  const s = useMemo(() => makeStyles(scale), [scale]);

  const fetchPlans = useCallback(async () => {
    // 游客/未登录：不请求复习计划
    if (!isAuthenticated || !token) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await getReviewPlans();
      setTodayPlan(data);
      // 如果有今日计划，创建显示计划
      if (data.plan) {
        setDisplayPlans([{
          id: data.plan.id,
          name: data.plan.name || '今日复习计划',
          source_type: data.plan.source_type || 'card',
          source_id: data.plan.id,
          is_active: true,
          next_review_date: data.plan.next_review_at,
        }]);
      } else {
        setDisplayPlans([]);
      }
    } catch (error) {
      console.error('获取复习计划失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // 处理打卡操作
  const handleCheckIn = async () => {
    if (!todayPlan?.plan) return;
    try {
      await generateReviewPlan();
      Alert.alert('打卡成功', '今日学习计划已完成！');
      fetchPlans();
    } catch (error) {
      console.error('打卡失败:', error);
      Alert.alert('打卡失败', '请稍后重试');
    }
  };

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPlans();
  };

  const handleToggleActive = async (planId: number, currentActive: boolean) => {
    if (!token) {
      Alert.alert('提示', '请先登录');
      return;
    }
    try {
      await togglePlanActive(token, planId, !currentActive);
      fetchPlans();
    } catch (error) {
      Alert.alert('错误', '切换状态失败');
    }
  };

  const handleDelete = (planId: number) => {
    Alert.alert(
      '确认删除',
      '确定要删除这个复习计划吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            if (!token) {
              Alert.alert('提示', '请先登录');
              return;
            }
            try {
              await deleteReviewPlan(token, planId);
              fetchPlans();
            } catch (error) {
              Alert.alert('错误', '删除失败');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '未安排';
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  };

  const getSourceTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'note': '笔记',
      'card': '知识卡片',
      'wrong_question': '错题',
    };
    return labels[type] || type;
  };

  const getSourceTypeIcon = (type: string) => {
    const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
      'note': 'document-text',
      'card': 'albums',
      'wrong_question': 'close-circle',
    };
    return icons[type] || 'help-circle';
  };

  const getRouteName = (sourceType: string) => {
    const routes: Record<string, string> = {
      'note': 'notes',
      'card': 'cards',
      'wrong_question': 'wrong-questions',
    };
    return routes[sourceType] || 'cards';
  };

  const activePlans = displayPlans.filter((p: DisplayPlan) => p.is_active);
  const inactivePlans = displayPlans.filter((p: DisplayPlan) => !p.is_active);

  if (loading) {
    return (
      <View style={s.container}>
        <Text style={s.loadingText}>加载中...</Text>
      </View>
    );
  }

  return (
    <View style={s.container}>
      {/* 顶部导航栏 */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backButton}>
          <Ionicons name="arrow-back" size={24} color="#262626" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>复习计划</Text>
        <View style={s.headerRight} />
      </View>

      <ScrollView
        style={s.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* 统计卡片 */}
        <View style={s.statsContainer}>
          <View style={s.statCard}>
            <Text style={s.statNumber}>{activePlans.length}</Text>
            <Text style={s.statLabel}>进行中</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statNumber}>{inactivePlans.length}</Text>
            <Text style={s.statLabel}>已暂停</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statNumber}>{displayPlans.length}</Text>
            <Text style={s.statLabel}>总计划</Text>
          </View>
        </View>

        {/* 使用说明 */}
        <View style={s.infoCard}>
          <Ionicons name="information-circle" size={24} color="#1890ff" />
          <Text style={s.infoText}>
            复习计划基于艾宾浩斯遗忘曲线自动生成。当笔记或错题创建后，系统会自动为其安排复习时间。
          </Text>
        </View>

        {/* 进行中的计划 */}
        {activePlans.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>进行中</Text>
            {activePlans.map(plan => (
              <TouchableOpacity
                key={plan.id}
                style={s.planCard}
                onPress={() => router.push(`/learning-flow/${getRouteName(plan.source_type)}/${plan.source_id}`)}
              >
                <View style={s.planHeader}>
                  <View style={s.planIcon}>
                    <Ionicons
                      name={getSourceTypeIcon(plan.source_type)}
                      size={20}
                      color="#fff"
                    />
                  </View>
                  <View style={s.planInfo}>
                    <Text style={s.planName}>{plan.name}</Text>
                    <Text style={s.planType}>
                      {getSourceTypeLabel(plan.source_type)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={s.toggleButton}
                    onPress={() => handleToggleActive(plan.id, true)}
                  >
                    <Ionicons name="pause-circle" size={24} color="#faad14" />
                  </TouchableOpacity>
                </View>
                <View style={s.planFooter}>
                  <View style={s.reviewInfo}>
                    <Ionicons name="time-outline" size={14} color="#8c8c8c" />
                    <Text style={s.reviewText}>
                      下次复习: {formatDate(plan.next_review_date)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDelete(plan.id)}>
                    <Ionicons name="trash-outline" size={20} color="#ff4d4f" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* 已暂停的计划 */}
        {inactivePlans.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>已暂停</Text>
            {inactivePlans.map(plan => (
              <TouchableOpacity
                key={plan.id}
                style={[s.planCard, s.inactivePlan]}
                onPress={() => handleToggleActive(plan.id, false)}
              >
                <View style={s.planHeader}>
                  <View style={[s.planIcon, s.inactiveIcon]}>
                    <Ionicons
                      name={getSourceTypeIcon(plan.source_type)}
                      size={20}
                      color="#fff"
                    />
                  </View>
                  <View style={s.planInfo}>
                    <Text style={[s.planName, s.inactiveText]}>
                      {plan.name}
                    </Text>
                    <Text style={s.planType}>
                      {getSourceTypeLabel(plan.source_type)}
                    </Text>
                  </View>
                  <TouchableOpacity style={s.toggleButton}>
                    <Ionicons name="play-circle" size={24} color="#52c41a" />
                  </TouchableOpacity>
                </View>
                <View style={s.planFooter}>
                  <Text style={s.pausedText}>已暂停复习</Text>
                  <TouchableOpacity onPress={() => handleDelete(plan.id)}>
                    <Ionicons name="trash-outline" size={20} color="#ff4d4f" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* 空状态 */}
        {displayPlans.length === 0 && (
          <View style={s.emptyContainer}>
            <Ionicons name="calendar-outline" size={64} color="#d9d9d9" />
            <Text style={s.emptyTitle}>暂无复习计划</Text>
            <Text style={s.emptyText}>
              创建笔记或添加错题后，系统会自动生成复习计划
            </Text>
            <TouchableOpacity
              style={s.actionButton}
              onPress={() => router.push('/learning-flow/notes')}
            >
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={s.actionButtonText}>创建笔记</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function getRouteName(sourceType: string): string {
  const routes: Record<string, string> = {
    'note': 'notes',
    'card': 'cards',
    'wrong_question': 'wrong-questions',
  };
  return routes[sourceType] || 'notes';
}

const makeStyles = (scale: number) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: Math.round(18 * scale),
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    color: '#262626',
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  loadingText: {
    textAlign: 'center',
    marginTop: 50,
    color: '#666',
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statNumber: {
    fontSize: Math.round(28 * scale),
    fontWeight: 'bold',
    color: '#1890ff',
  },
  statLabel: {
    fontSize: Math.round(12 * scale),
    color: '#8c8c8c',
    marginTop: 4,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#e6f7ff',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 12,
    borderRadius: 8,
    alignItems: 'flex-start',
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: Math.round(13 * scale),
    color: '#1890ff',
    lineHeight: 20,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: Math.round(16 * scale),
    fontWeight: '600',
    color: '#262626',
    marginBottom: 12,
  },
  planCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  inactivePlan: {
    opacity: 0.7,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#1890ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inactiveIcon: {
    backgroundColor: '#d9d9d9',
  },
  planInfo: {
    flex: 1,
    marginLeft: 12,
  },
  planName: {
    fontSize: Math.round(15 * scale),
    fontWeight: '500',
    color: '#262626',
  },
  inactiveText: {
    color: '#8c8c8c',
  },
  planType: {
    fontSize: Math.round(12 * scale),
    color: '#8c8c8c',
    marginTop: 2,
  },
  toggleButton: {
    padding: 4,
  },
  planFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  reviewInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewText: {
    fontSize: Math.round(13 * scale),
    color: '#8c8c8c',
  },
  pausedText: {
    fontSize: Math.round(13 * scale),
    color: '#faad14',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: Math.round(18 * scale),
    fontWeight: '600',
    color: '#262626',
    marginTop: 16,
  },
  emptyText: {
    fontSize: Math.round(14 * scale),
    color: '#8c8c8c',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1890ff',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 20,
    gap: 6,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: Math.round(14 * scale),
    fontWeight: '500',
  },
});
