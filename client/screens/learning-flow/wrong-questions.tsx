/**
 * 全链路学习流 - 错题本列表页面
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { WrongQuestionsApi, WrongQuestion } from '../../utils/learningApi';

export default function WrongQuestionsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<WrongQuestion[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<WrongQuestion | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unmastered' | 'mastered'>('all');

  // 获取错题列表
  const fetchQuestions = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    try {
      const mastered = filter === 'all' ? undefined : filter === 'mastered';
      const data = await WrongQuestionsApi.getList(0, 50, undefined, mastered);
      setQuestions(data);
    } catch (error) {
      console.error('获取错题失败:', error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, filter]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  // 刷新
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchQuestions();
    setRefreshing(false);
  };

  // 复习错题
  const handleReview = async (wasCorrect: boolean) => {
    if (!selectedQuestion) return;

    try {
      const result = await WrongQuestionsApi.submitReview(selectedQuestion.id, wasCorrect);
      
      if (result.mastered) {
        Alert.alert('🎉 恭喜！', '这道题你已经完全掌握了！');
      } else {
        Alert.alert(wasCorrect ? '正确！' : '错误', result.message);
      }
      
      setShowAnswer(false);
      setSelectedQuestion(null);
      await fetchQuestions();
    } catch (error: any) {
      Alert.alert('操作失败', error.message || '请稍后重试');
    }
  };

  // 删除错题
  const handleDelete = async (question: WrongQuestion) => {
    Alert.alert('确认删除', '确定要删除这道错题吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await WrongQuestionsApi.delete(question.id);
            await fetchQuestions();
          } catch (error: any) {
            Alert.alert('删除失败', error.message || '请稍后重试');
          }
        },
      },
    ]);
  };

  // 渲染错题项
  const renderItem = ({ item }: { item: WrongQuestion }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.cardBackground }]}
      onPress={() => {
        setSelectedQuestion(item);
        setShowAnswer(false);
      }}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.statusBadge, { 
          backgroundColor: item.mastered ? '#4ECDC420' : '#FF6B6B20' 
        }]}>
          <Text style={{ 
            color: item.mastered ? '#4ECDC4' : '#FF6B6B',
            fontSize: 12,
            fontWeight: '600',
          }}>
            {item.mastered ? '已掌握' : '待巩固'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={18} color="#E74C3C" />
        </TouchableOpacity>
      </View>
      <ThemedText style={styles.questionText}>{item.question}</ThemedText>
      {item.category && (
        <View style={[styles.categoryBadge, { backgroundColor: theme.primary + '20' }]}>
          <Text style={[styles.categoryText, { color: theme.primary }]}>{item.category}</Text>
        </View>
      )}
      <View style={styles.cardFooter}>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="refresh" size={14} color={theme.border} />
            <Text style={[styles.statText, { color: theme.border }]}>
              复习{item.times_reviewed}次
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  // 渲染空状态
  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="checkmark-circle-outline" size={64} color={theme.border} />
      <ThemedText style={styles.emptyText}>暂无错题</ThemedText>
      <ThemedText style={styles.emptySubText}>
        {filter === 'all' 
          ? '继续保持，答错时会自动收录到这里'
          : filter === 'unmastered'
            ? '所有错题都已掌握，太棒了！'
            : '还没有已掌握的错题，继续努力！'
        }
      </ThemedText>
    </View>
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
        <ThemedText style={styles.headerTitle}>错题本</ThemedText>
        <View style={styles.headerRight} />
      </View>

      {/* 筛选标签 */}
      <View style={[styles.filterTabs, { backgroundColor: theme.cardBackground }]}>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'all' && { backgroundColor: theme.primary + '20' }]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && { color: theme.primary }]}>
            全部
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'unmastered' && { backgroundColor: theme.primary + '20' }]}
          onPress={() => setFilter('unmastered')}
        >
          <Text style={[styles.filterText, filter === 'unmastered' && { color: theme.primary }]}>
            待巩固
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'mastered' && { backgroundColor: theme.primary + '20' }]}
          onPress={() => setFilter('mastered')}
        >
          <Text style={[styles.filterText, filter === 'mastered' && { color: theme.primary }]}>
            已掌握
          </Text>
        </TouchableOpacity>
      </View>

      {/* 错题列表 */}
      <FlatList
        data={questions}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={renderEmpty}
      />

      {/* 错题详情弹窗 */}
      <Modal visible={!!selectedQuestion} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.background }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>复习错题</ThemedText>
              <TouchableOpacity onPress={() => { setSelectedQuestion(null); setShowAnswer(false); }}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>

            {selectedQuestion && (
              <View style={styles.questionContent}>
                {/* 题目 */}
                <View style={[styles.questionBox, { backgroundColor: theme.cardBackground }]}>
                  <Text style={styles.label}>题目</Text>
                  <ThemedText style={styles.questionTextModal}>
                    {selectedQuestion.question}
                  </ThemedText>
                </View>

                {/* 答案（点击显示） */}
                <TouchableOpacity
                  style={[styles.answerBox, { backgroundColor: theme.cardBackground }]}
                  onPress={() => setShowAnswer(!showAnswer)}
                >
                  <View style={styles.answerHeader}>
                    <Text style={styles.label}>答案</Text>
                    <Ionicons
                      name={showAnswer ? 'eye-off' : 'eye'}
                      size={20}
                      color={theme.primary}
                    />
                  </View>
                  {showAnswer ? (
                    <ThemedText style={styles.answerText}>
                      {selectedQuestion.answer}
                    </ThemedText>
                  ) : (
                    <Text style={styles.tapHint}>点击查看答案</Text>
                  )}
                </TouchableOpacity>

                {/* 错误答案 */}
                {selectedQuestion.wrong_answer && (
                  <View style={[styles.wrongBox, { backgroundColor: '#FF6B6B15' }]}>
                    <Text style={[styles.label, { color: '#FF6B6B' }]}>你的答案</Text>
                    <Text style={styles.wrongText}>{selectedQuestion.wrong_answer}</Text>
                  </View>
                )}

                {/* 错误原因 */}
                {selectedQuestion.reason && (
                  <View style={[styles.reasonBox, { backgroundColor: theme.cardBackground }]}>
                    <Text style={styles.label}>错误原因</Text>
                    <ThemedText style={styles.reasonText}>{selectedQuestion.reason}</ThemedText>
                  </View>
                )}

                {/* 操作按钮 */}
                {showAnswer && (
                  <View style={styles.actionButtons}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#FF6B6B' }]}
                      onPress={() => handleReview(false)}
                    >
                      <Ionicons name="close" size={20} color="#fff" />
                      <Text style={styles.actionBtnText}>答错了</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#4ECDC4' }]}
                      onPress={() => handleReview(true)}
                    >
                      <Ionicons name="checkmark" size={20} color="#fff" />
                      <Text style={styles.actionBtnText}>记住了</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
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
  },
  filterTabs: {
    flexDirection: 'row',
    margin: 16,
    padding: 4,
    borderRadius: 12,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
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
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  deleteBtn: {
    padding: 4,
  },
  questionText: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
    marginBottom: 8,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '500',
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
    paddingHorizontal: 32,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  questionContent: {
    gap: 12,
  },
  questionBox: {
    padding: 16,
    borderRadius: 12,
  },
  answerBox: {
    padding: 16,
    borderRadius: 12,
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  answerText: {
    fontSize: 15,
    lineHeight: 22,
  },
  tapHint: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  wrongBox: {
    padding: 16,
    borderRadius: 12,
  },
  wrongText: {
    fontSize: 15,
    color: '#FF6B6B',
    lineHeight: 22,
  },
  reasonBox: {
    padding: 16,
    borderRadius: 12,
  },
  reasonText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    opacity: 0.6,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  questionTextModal: {
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 24,
  },
});
