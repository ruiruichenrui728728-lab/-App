/**
 * 全链路学习流 - 知识卡片列表页面
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { CardsApi, KnowledgeCard } from '../../utils/learningApi';

export default function CardsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState<KnowledgeCard[]>([]);

  // 获取卡片列表
  const fetchCards = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    try {
      const data = await CardsApi.getList(0, 50);
      setCards(data);
    } catch (error) {
      console.error('获取卡片失败:', error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  // 刷新
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCards();
    setRefreshing(false);
  };

  // 获取难度颜色
  const getDifficultyColor = (difficulty: number) => {
    const colors = ['#4ECDC4', '#6BCB77', '#FFE66D', '#FF9F43', '#EE5A24'];
    return colors[Math.min(difficulty - 1, 4)];
  };

  // 获取难度文字
  const getDifficultyText = (difficulty: number) => {
    const texts = ['简单', '较易', '中等', '较难', '困难'];
    return texts[Math.min(difficulty - 1, 4)];
  };

  // 渲染卡片项
  const renderItem = ({ item }: { item: KnowledgeCard }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.cardBackground }]}
      onPress={() => router.push(`/learning-flow/cards/${item.id}`)}
    >
      <View style={styles.cardHeader}>
        <ThemedText style={styles.cardTitle} numberOfLines={1}>{item.title}</ThemedText>
        <View style={[styles.difficultyBadge, { 
          backgroundColor: getDifficultyColor(item.difficulty) + '30' 
        }]}>
          <Text style={[styles.difficultyText, { color: getDifficultyColor(item.difficulty) }]}>
            {getDifficultyText(item.difficulty)}
          </Text>
        </View>
      </View>
      <ThemedText style={styles.cardContent} numberOfLines={3}>{item.content}</ThemedText>
      {item.keywords && item.keywords.length > 0 && (
        <View style={styles.keywords}>
          {item.keywords.slice(0, 4).map((kw, idx) => (
            <View key={idx} style={[styles.keywordBadge, { backgroundColor: theme.primary + '20' }]}>
              <Text style={[styles.keywordText, { color: theme.primary }]}>{kw}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={styles.cardFooter}>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="refresh" size={14} color={theme.border} />
            <Text style={[styles.statText, { color: theme.border }]}>
              {item.review_count}次
            </Text>
          </View>
          {item.is_due && (
            <View style={styles.dueBadge}>
              <Text style={styles.dueText}>待复习</Text>
            </View>
          )}
        </View>
        {item.next_review_at && (
          <Text style={styles.nextReview}>
            下次: {new Date(item.next_review_at).toLocaleDateString()}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={[styles.header, { backgroundColor: theme.cardBackground }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>知识卡片</ThemedText>
        <View style={styles.headerRight} />
      </View>

      {/* 快捷操作 */}
      <View style={[styles.quickActions, { backgroundColor: theme.cardBackground }]}>
        <TouchableOpacity
          style={styles.quickAction}
          onPress={() => router.push('/learning-flow/cards/review')}
        >
          <View style={[styles.quickIcon, { backgroundColor: '#FF6B6B20' }]}>
            <Ionicons name="play" size={20} color="#FF6B6B" />
          </View>
          <Text style={styles.quickText}>开始复习</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickAction}
          onPress={() => router.push('/learning-flow/notes')}
        >
          <View style={[styles.quickIcon, { backgroundColor: '#4ECDC420' }]}>
            <Ionicons name="add" size={20} color="#4ECDC4" />
          </View>
          <Text style={styles.quickText}>添加卡片</Text>
        </TouchableOpacity>
      </View>

      {/* 卡片列表 */}
      <FlatList
        data={cards}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="albums-outline" size={64} color={theme.border} />
            <ThemedText style={styles.emptyText}>暂无知识卡片</ThemedText>
            <ThemedText style={styles.emptySubText}>
              先创建笔记，AI会自动生成卡片
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
  },
  quickAction: {
    alignItems: 'center',
    gap: 8,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickText: {
    fontSize: 12,
    fontWeight: '500',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '500',
  },
  cardContent: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
    lineHeight: 20,
  },
  keywords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  keywordBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  keywordText: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
  },
  dueBadge: {
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dueText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  nextReview: {
    fontSize: 12,
    opacity: 0.5,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubText: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 8,
    textAlign: 'center',
  },
});
