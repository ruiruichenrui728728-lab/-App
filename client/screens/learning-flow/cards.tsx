/**
 * 全链路学习流 - 知识卡片列表页面
 * 支持从会议记录导入生成知识卡片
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
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { CardsApi, KnowledgeCard } from '../../utils/learningApi';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';
const TOKEN_KEY = 'auth_token';

interface MeetingRecord {
  id: number;
  title?: string;
  text: string;
  keywords: string[];
  mindmap: string;
  duration?: number;
  createdAt: string;
}

export default function CardsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState<KnowledgeCard[]>([]);

  // ===== 导入弹窗状态 =====
  const [showImportModal, setShowImportModal] = useState(false);
  const [meetingRecords, setMeetingRecords] = useState<MeetingRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MeetingRecord | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [generating, setGenerating] = useState(false);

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

  // ===== 从会议记录导入 =====
  const handleOpenImport = async () => {
    if (!isAuthenticated) {
      Alert.alert('未登录', '请先登录后再导入会议记录');
      return;
    }

    setShowImportModal(true);
    setLoadingRecords(true);
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      const response = await fetch(`${API_BASE_URL}/api/v1/records`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (response.ok) {
        const data = await response.json();
        const records = (data?.data || data || []) as MeetingRecord[];
        setMeetingRecords(records.filter((r) => r.text && r.text.length > 20));
      } else {
        setMeetingRecords([]);
      }
    } catch (e) {
      console.error('获取会议记录失败:', e);
      setMeetingRecords([]);
    } finally {
      setLoadingRecords(false);
    }
  };

  const handleSelectRecord = (record: MeetingRecord) => {
    setSelectedRecord(record);
    setShowImportModal(false);
    setShowConfirmModal(true);
  };

  const handleConfirmGenerate = async () => {
    if (!selectedRecord) return;

    setShowConfirmModal(false);
    setShowImportModal(false);
    setGenerating(true);

    try {
      const result = await CardsApi.generateFromMeeting(selectedRecord.id);
      if (result.success) {
        Alert.alert('生成成功', `已从会议记录生成 ${result.cards.length} 张知识卡片`, [
          { text: '好的', onPress: () => fetchCards() },
        ]);
      } else {
        Alert.alert('生成失败', result.message || '请重试');
      }
    } catch (e: any) {
      console.error('生成知识卡片失败:', e);
      Alert.alert('生成失败', e?.message || '网络错误，请检查后端服务是否启动');
    } finally {
      setGenerating(false);
      setSelectedRecord(null);
    }
  };

  // 格式化时长
  const formatDuration = (seconds?: number) => {
    if (!seconds) return '';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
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

  if (loading || generating) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          {generating && (
            <ThemedText style={styles.generatingText}>
              AI 正在分析会议记录，生成知识卡片...
            </ThemedText>
          )}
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
        <TouchableOpacity
          style={styles.quickAction}
          onPress={handleOpenImport}
        >
          <View style={[styles.quickIcon, { backgroundColor: '#FFD93D20' }]}>
            <Ionicons name="download-outline" size={20} color="#FFD93D" />
          </View>
          <Text style={styles.quickText}>会议导入</Text>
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
              点击「会议导入」从已保存的会议记录中生成卡片，或创建笔记让 AI 自动生成
            </ThemedText>
          </View>
        }
      />

      {/* ===== 会议记录选择弹窗 (底部抽屉) ===== */}
      <Modal
        visible={showImportModal}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setShowImportModal(false);
          setSelectedRecord(null);
        }}
      >
        <View style={styles.bottomModalOverlay}>
          <View style={[styles.bottomModalContent, { backgroundColor: '#FFFFFF' }]}>
            {/* 顶部指示条 */}
            <View style={styles.bottomModalHandle}>
              <View style={[styles.bottomModalHandleBar, { backgroundColor: theme.border }]} />
            </View>

            <View style={styles.bottomModalHeader}>
              <ThemedText style={styles.bottomModalTitle}>从会议记录导入</ThemedText>
              <TouchableOpacity
                onPress={() => {
                  setShowImportModal(false);
                  setSelectedRecord(null);
                }}
                style={styles.bottomModalCloseBtn}
              >
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ThemedText style={styles.bottomModalSubtitle}>
              选择一条会议记录，系统将自动提取知识点并生成知识卡片
            </ThemedText>

            {loadingRecords ? (
              <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 40 }} />
            ) : meetingRecords.length === 0 ? (
              <View style={styles.noRecordsContainer}>
                <Ionicons name="document-text-outline" size={48} color={theme.border} />
                <ThemedText style={styles.noRecordsText}>暂无会议记录</ThemedText>
                <ThemedText style={styles.noRecordsSubText}>
                  请先录制并保存会议记录
                </ThemedText>
              </View>
            ) : (
              <FlatList
                data={meetingRecords}
                keyExtractor={(item) => item.id.toString()}
                style={styles.bottomRecordList}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.bottomRecordItem, { backgroundColor: theme.background }]}
                    onPress={() => handleSelectRecord(item)}
                  >
                    <View style={styles.recordItemLeft}>
                      <View style={[styles.recordIcon, { backgroundColor: theme.primary + '15' }]}>
                        <Ionicons name="mic" size={18} color={theme.primary} />
                      </View>
                    </View>
                    <View style={styles.recordItemCenter}>
                      <Text style={[styles.recordTitle, { color: theme.text }]} numberOfLines={1}>
                        {item.title || `会议记录 ${item.id}`}
                      </Text>
                      <Text style={[styles.recordMeta, { color: theme.border }]}>
                        {item.text?.length || 0} 字
                        {item.duration ? ` · ${formatDuration(item.duration)}` : ''}
                        {' · '}
                        {new Date(item.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={theme.border} />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ===== 确认生成弹窗 ===== */}
      <Modal
        visible={showConfirmModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowConfirmModal(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={[styles.confirmModal, { backgroundColor: '#FFFFFF' }]}>
            <View style={[styles.confirmIcon, { backgroundColor: theme.primary + '20' }]}>
              <Ionicons name="sparkles" size={36} color={theme.primary} />
            </View>
            <ThemedText style={styles.confirmTitle}>确认生成知识卡片</ThemedText>

            {selectedRecord && (
              <View style={[styles.confirmRecordInfo, { backgroundColor: theme.background }]}>
                <Text style={[styles.confirmRecordName, { color: theme.text }]} numberOfLines={2}>
                  {selectedRecord.title || `会议记录 ${selectedRecord.id}`}
                </Text>
                <Text style={[styles.confirmRecordDetail, { color: theme.border }]}>
                  {selectedRecord.text?.length || 0} 字 · 
                  {selectedRecord.keywords?.length ? ` ${selectedRecord.keywords.length} 个关键词 ·` : ''}
                  {selectedRecord.mindmap ? ' 含思维导图' : ''}
                </Text>
              </View>
            )}

            <ThemedText style={styles.confirmDesc}>
              系统将根据会议内容自动分析并生成 3-8 张知识卡片，包括核心概念、讨论要点和行动项。
            </ThemedText>

            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[styles.confirmCancelBtn, { borderColor: '#E5E5E5' }]}
                onPress={() => setShowConfirmModal(false)}
              >
                <Text style={[styles.confirmCancelText, { color: '#333333' }]}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmStartBtn, { backgroundColor: '#D4A574' }]}
                onPress={handleConfirmGenerate}
              >
                <Text style={[styles.confirmStartText, { color: '#FFFFFF' }]}>开始生成</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 16,
  },
  generatingText: {
    fontSize: 16,
    marginTop: 12,
    textAlign: 'center',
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
    paddingHorizontal: 40,
  },

  // ===== 底部抽屉弹窗样式 =====
  bottomModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  bottomModalContent: {
    maxHeight: '75%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  bottomModalHandle: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  bottomModalHandleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  bottomModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 6,
  },
  bottomModalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  bottomModalCloseBtn: {
    padding: 4,
    marginRight: -4,
  },
  bottomModalSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginBottom: 20,
    lineHeight: 20,
  },
  bottomRecordList: {
    maxHeight: '100%',
  },
  bottomRecordItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
  },
  recordIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noRecordsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noRecordsText: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
  },
  noRecordsSubText: {
    fontSize: 14,
    opacity: 0.5,
    marginTop: 4,
  },
  recordItemLeft: {
    marginRight: 12,
  },
  recordItemCenter: {
    flex: 1,
  },
  recordTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  recordMeta: {
    fontSize: 12,
  },

  // ===== 确认弹窗 =====
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmModal: {
    width: '90%',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
  },
  confirmIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  confirmRecordInfo: {
    width: '100%',
    padding: 14,
    borderRadius: 10,
    marginBottom: 14,
  },
  confirmRecordName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  confirmRecordDetail: {
    fontSize: 12,
  },
  confirmDesc: {
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  confirmActions: {
    flexDirection: 'row',
    width: '100%',
  },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    marginRight: 6,
  },
  confirmCancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  confirmStartBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginLeft: 6,
  },
  confirmStartText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
