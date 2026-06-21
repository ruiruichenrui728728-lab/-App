/**
 * 全链路学习流 - 知识卡片复习页面
 * 基于艾宾浩斯遗忘曲线的智能复习
 * - 可随时返回
 * - 复习完成后显示随机英文名言鼓励
 * - 打卡统计 + 分享图片
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  Alert,
  Modal,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ThemedView } from '../../../components/ThemedView';
import { ThemedText } from '../../../components/ThemedText';
import { useTheme } from '../../../contexts/ThemeContext';
import { getRandomQuote } from '../../../utils/quotes';
import CheckInShareCard from '../../../components/study/CheckInShareCard';

// ==================== 类型定义 ====================

interface KnowledgeCard {
  id: number;
  title: string;
  content: string;
  difficulty: number;
  keywords: string[];
  reviewCount: number;
  nextReviewAt: string;
}

type ReviewResult = 'again' | 'hard' | 'good' | 'easy';

interface ReviewSession {
  currentIndex: number;
  totalCards: number;
  results: Map<number, ReviewResult>;
  startTime: number;
}

// ==================== 模拟数据 ====================

const mockCards: KnowledgeCard[] = [
  {
    id: 1,
    title: '艾宾浩斯遗忘曲线',
    content: '遗忘在学习之后立即开始，而且遗忘的进程并不是均匀的。最初遗忘速度很快，以后逐渐缓慢。',
    difficulty: 3,
    keywords: ['记忆', '遗忘', '复习'],
    reviewCount: 2,
    nextReviewAt: new Date().toISOString(),
  },
  {
    id: 2,
    title: '刻意练习',
    content: '一种有目的的练习，需要走出舒适区，专注于练习技巧，并在练习中获得反馈。',
    difficulty: 4,
    keywords: ['练习', '技能', '提升'],
    reviewCount: 1,
    nextReviewAt: new Date().toISOString(),
  },
  {
    id: 3,
    title: '费曼学习法',
    content: '用简单易懂的语言解释一个概念，就像你要教给一个完全不懂的人一样。',
    difficulty: 2,
    keywords: ['学习', '理解', '输出'],
    reviewCount: 3,
    nextReviewAt: new Date().toISOString(),
  },
  {
    id: 4,
    title: '间隔重复',
    content: '在学习新知识后，延迟复习时间，随着记忆稳固逐渐增加复习间隔。',
    difficulty: 3,
    keywords: ['复习', '间隔', '记忆'],
    reviewCount: 1,
    nextReviewAt: new Date().toISOString(),
  },
  {
    id: 5,
    title: '元认知',
    content: '对自己思维过程的认识和理解，包括知道自己在学习什么、如何学习。',
    difficulty: 5,
    keywords: ['认知', '反思', '策略'],
    reviewCount: 0,
    nextReviewAt: new Date().toISOString(),
  },
];

// ==================== 主组件 ====================

export default function CardReviewScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const [session, setSession] = useState<ReviewSession>({
    currentIndex: 0,
    totalCards: mockCards.length,
    results: new Map(),
    startTime: Date.now(),
  });
  const [showAnswer, setShowAnswer] = useState(false);
  const [flipAnim] = useState(new Animated.Value(0));
  const [cards] = useState<KnowledgeCard[]>(mockCards);
  
  // 完成状态
  const [isComplete, setIsComplete] = useState(false);
  const [completeQuote, setCompleteQuote] = useState('');
  const [totalTimeSpent, setTotalTimeSpent] = useState(0);
  const [showShareCard, setShowShareCard] = useState(false);
  const [exitConfirmVisible, setExitConfirmVisible] = useState(false);

  // ==================== 翻转动画 ====================

  const flipCard = () => {
    Animated.spring(flipAnim, {
      toValue: showAnswer ? 0 : 1,
      friction: 8,
      tension: 10,
      useNativeDriver: true,
    }).start();
    setShowAnswer(!showAnswer);
  };

  const frontInterpolate = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backInterpolate = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  // ==================== 返回确认 ====================

  const handleGoBack = () => {
    const completedCount = session.results.size;
    if (completedCount > 0 && !isComplete) {
      setExitConfirmVisible(true);
    } else {
      router.back();
    }
  };

  const confirmExit = () => {
    setExitConfirmVisible(false);
    router.back();
  };

  // ==================== 复习结果处理 ====================

  const handleReviewResult = useCallback(async (result: ReviewResult) => {
    const currentCard = cards?.[session.currentIndex];
    if (!currentCard) return;
    
    // 记录结果
    const newResults = new Map(session.results);
    newResults.set(currentCard.id, result);
    
    // 计算用时
    const timeSpent = Math.floor((Date.now() - session.startTime) / 1000);
    
    // TODO: 调用 API 提交复习结果
    console.log('Review result:', {
      cardId: currentCard.id,
      result,
      timeSpent,
    });
    
    // 移动到下一张
    if (session.currentIndex < session.totalCards - 1) {
      setSession(prev => ({
        ...prev,
        currentIndex: prev.currentIndex + 1,
        results: newResults,
        startTime: Date.now(),
      }));
      setShowAnswer(false);
      flipAnim.setValue(0);
    } else {
      // 复习完成
      const finalTimeSpent = Math.floor((Date.now() - (session.startTime - timeSpent * 1000)) / 1000);
      setSession(prev => ({
        ...prev,
        results: newResults,
      }));
      setTotalTimeSpent(finalTimeSpent);
      setIsComplete(true);
      setCompleteQuote(getRandomQuote());
    }
  }, [cards, session]);

  // ==================== 统计计算 ====================

  const getStats = () => {
    const results = session.results;
    let easyCount = 0, goodCount = 0, hardCount = 0, againCount = 0;
    results.forEach((v) => {
      if (v === 'easy') easyCount++;
      else if (v === 'good') goodCount++;
      else if (v === 'hard') hardCount++;
      else if (v === 'again') againCount++;
    });
    return { easyCount, goodCount, hardCount, againCount };
  };

  // ==================== 渲染 ====================

  const currentCard = cards?.[session.currentIndex];
  const completedCount = session.results.size;

  // 防护：如果卡片不存在，显示空状态
  if (!currentCard && !isComplete) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="close" size={28} color={theme.text} />
          </TouchableOpacity>
          <View style={{ width: 28 }} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ThemedText style={{ fontSize: 16, opacity: 0.6 }}>暂无复习卡片</ThemedText>
        </View>
      </ThemedView>
    );
  }

  // ==================== 完成页面 ====================
  if (isComplete) {
    const { easyCount, goodCount, hardCount, againCount } = getStats();
    const masteryRate = session.totalCards > 0
      ? Math.round(((easyCount + goodCount) / session.totalCards) * 100)
      : 0;
    const minutes = Math.floor(totalTimeSpent / 60);
    const seconds = totalTimeSpent % 60;

    return (
      <ThemedView style={styles.container}>
        <ScrollView contentContainerStyle={styles.completeContainer}>
          {/* 顶部大图标 */}
          <View style={styles.completeIconArea}>
            <Text style={styles.completeEmoji}>
              {masteryRate >= 90 ? '🏆' : masteryRate >= 70 ? '🌟' : masteryRate >= 50 ? '💪' : '📚'}
            </Text>
            <ThemedText style={styles.completeTitle}>🎉 复习完成！</ThemedText>
            <ThemedText style={styles.completeSubtitle}>
              {masteryRate >= 90
                ? 'Excellent! You truly mastered today\'s material!'
                : masteryRate >= 70
                ? 'Great job! You\'re making solid progress!'
                : masteryRate >= 50
                ? 'Good effort! Keep pushing forward!'
                : 'Every review brings you closer to mastery!'}
            </ThemedText>
          </View>

          {/* 统计卡片 */}
          <View style={styles.statsCard}>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{session.totalCards}</Text>
                <Text style={styles.statDesc}>复习卡片</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statNumber, { color: '#69DB7C' }]}>{easyCount + goodCount}</Text>
                <Text style={styles.statDesc}>已掌握</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statNumber, { color: '#8B5CF6' }]}>{masteryRate}%</Text>
                <Text style={styles.statDesc}>掌握率</Text>
              </View>
            </View>
            <View style={styles.statsDivider} />
            <View style={styles.statsRow}>
              <View style={styles.miniStat}>
                <View style={[styles.miniDot, { backgroundColor: '#4D96FF' }]} />
                <Text style={styles.miniLabel}>简单 {easyCount}</Text>
              </View>
              <View style={styles.miniStat}>
                <View style={[styles.miniDot, { backgroundColor: '#69DB7C' }]} />
                <Text style={styles.miniLabel}>一般 {goodCount}</Text>
              </View>
              <View style={styles.miniStat}>
                <View style={[styles.miniDot, { backgroundColor: '#FFA94D' }]} />
                <Text style={styles.miniLabel}>困难 {hardCount}</Text>
              </View>
              <View style={styles.miniStat}>
                <View style={[styles.miniDot, { backgroundColor: '#FF6B6B' }]} />
                <Text style={styles.miniLabel}>忘记 {againCount}</Text>
              </View>
            </View>
            <View style={styles.timeBox}>
              <Ionicons name="time-outline" size={14} color="#9CA3AF" />
              <Text style={styles.timeBoxText}>用时 {minutes}分{seconds}秒</Text>
            </View>
          </View>

          {/* 名言 */}
          <View style={styles.quoteCard}>
            <Ionicons name="chatbubble-ellipses" size={24} color="#8B5CF6" style={styles.quoteIcon} />
            <Text style={styles.quoteText}>{completeQuote}</Text>
          </View>

          {/* 底部按钮 */}
          <View style={styles.completeButtons}>
            <TouchableOpacity
              style={styles.shareBtn}
              onPress={() => setShowShareCard(true)}
            >
              <Ionicons name="share-social" size={22} color="#fff" />
              <Text style={styles.shareBtnText}>打卡分享</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={20} color="#6B7280" />
              <Text style={styles.backBtnText}>返回</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* 分享卡片 Modal */}
        <Modal visible={showShareCard} transparent animationType="fade">
          <CheckInShareCard
            totalCards={session.totalCards}
            easyCount={easyCount}
            goodCount={goodCount}
            hardCount={hardCount}
            againCount={againCount}
            timeSpent={totalTimeSpent}
            quote={completeQuote}
            onClose={() => setShowShareCard(false)}
          />
        </Modal>

        {/* 退出确认 Modal */}
        <Modal visible={exitConfirmVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>确定要退出吗？</Text>
              <Text style={styles.modalMessage}>
                你已经复习了 {completedCount} 张卡片，退出后进度不会保存。
              </Text>
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setExitConfirmVisible(false)}
                >
                  <Text style={styles.modalCancelText}>继续复习</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalConfirmBtn}
                  onPress={confirmExit}
                >
                  <Text style={styles.modalConfirmText}>退出</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ThemedView>
    );
  }

  // ==================== 复习中页面 ====================
  return (
    <ThemedView style={styles.container}>
      {/* 顶部进度 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.headerBtn}>
          <Ionicons name="close" size={28} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.progressInfo}>
          <ThemedText style={styles.progressText}>
            {session.currentIndex + 1} / {session.totalCards}
          </ThemedText>
        </View>
        <View style={{ width: 28 }} />
      </View>

      {/* 进度条 */}
      <View style={[styles.progressBar, { backgroundColor: theme.border }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${(completedCount / session.totalCards) * 100}%`,
              backgroundColor: theme.primary,
            },
          ]}
        />
      </View>

      {/* 卡片内容 */}
      <ScrollView
        contentContainerStyle={styles.cardContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* 翻转卡片 */}
        <TouchableOpacity activeOpacity={0.9} onPress={flipCard}>
          <View style={styles.cardWrapper}>
            {/* 正面 - 问题 */}
            <Animated.View
              style={[
                styles.card,
                { backgroundColor: theme.cardBackground },
                { transform: [{ rotateY: frontInterpolate }] },
              ]}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.difficultyBadge, getDifficultyStyle(currentCard.difficulty)]}>
                  <Text style={styles.difficultyText}>
                    {getDifficultyLabel(currentCard.difficulty)}
                  </Text>
                </View>
                <ThemedText style={styles.reviewCount}>
                  第 {currentCard.reviewCount + 1} 次复习
                </ThemedText>
              </View>

              <View style={styles.cardContent}>
                <ThemedText style={styles.cardTitle}>{currentCard.title}</ThemedText>
                <ThemedText style={styles.tapHint}>👆 点击显示答案</ThemedText>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.keywords}>
                  {(currentCard.keywords ?? []).map((kw, i) => (
                    <View key={i} style={[styles.keyword, { backgroundColor: theme.primary + '20' }]}>
                      <Text style={[styles.keywordText, { color: theme.primary }]}>{kw}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </Animated.View>

            {/* 背面 - 答案 */}
            <Animated.View
              style={[
                styles.card,
                styles.cardBack,
                { backgroundColor: theme.primary + '10' },
                { transform: [{ rotateY: backInterpolate }] },
              ]}
            >
              <View style={styles.cardContent}>
                <ThemedText style={styles.answerLabel}>📖 答案</ThemedText>
                <ThemedText style={styles.cardContentText}>{currentCard.content}</ThemedText>
              </View>

              <View style={styles.reminder}>
                <Ionicons name="bulb" size={20} color="#FFD93D" />
                <ThemedText style={styles.reminderText}>
                  回忆一下：你能用自己的话解释吗？
                </ThemedText>
              </View>
            </Animated.View>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* 底部操作按钮 */}
      {showAnswer && (
        <View style={[styles.actionsContainer, { backgroundColor: theme.background }]}>
          <ThemedText style={styles.actionPrompt}>你对这道题掌握得如何？</ThemedText>
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.againBtn]}
              onPress={() => handleReviewResult('again')}
            >
              <Ionicons name="refresh" size={24} color="#FF6B6B" />
              <Text style={[styles.actionBtnText, { color: '#FF6B6B' }]}>忘记</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.hardBtn]}
              onPress={() => handleReviewResult('hard')}
            >
              <Ionicons name="hourglass" size={24} color="#FFA94D" />
              <Text style={[styles.actionBtnText, { color: '#FFA94D' }]}>困难</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.goodBtn]}
              onPress={() => handleReviewResult('good')}
            >
              <Ionicons name="checkmark" size={24} color="#69DB7C" />
              <Text style={[styles.actionBtnText, { color: '#69DB7C' }]}>一般</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.easyBtn]}
              onPress={() => handleReviewResult('easy')}
            >
              <Ionicons name="star" size={24} color="#4D96FF" />
              <Text style={[styles.actionBtnText, { color: '#4D96FF' }]}>简单</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 退出确认 Modal */}
      <Modal visible={exitConfirmVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>确定要退出吗？</Text>
            <Text style={styles.modalMessage}>
              你已经复习了 {completedCount} 张卡片，退出后进度不会保存。
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setExitConfirmVisible(false)}
              >
                <Text style={styles.modalCancelText}>继续复习</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={confirmExit}
              >
                <Text style={styles.modalConfirmText}>退出</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

// ==================== 辅助函数 ====================

const getDifficultyStyle = (difficulty: number) => {
  const colors: Record<number, { backgroundColor: string; color: string }> = {
    1: { backgroundColor: '#69DB7C20', color: '#69DB7C' },
    2: { backgroundColor: '#4D96FF20', color: '#4D96FF' },
    3: { backgroundColor: '#FFE66D20', color: '#FFE66D' },
    4: { backgroundColor: '#FFA94D20', color: '#FFA94D' },
    5: { backgroundColor: '#FF6B6B20', color: '#FF6B6B' },
  };
  return colors[difficulty] || colors[3];
};

const getDifficultyLabel = (difficulty: number) => {
  const labels: Record<number, string> = {
    1: '非常简单',
    2: '简单',
    3: '中等',
    4: '困难',
    5: '非常困难',
  };
  return labels[difficulty] || '中等';
};

// ==================== 样式 ====================

const getScreenWidth = (): number => {
  try {
    return Dimensions.get('window').width;
  } catch {
    return 375;
  }
};
const width = getScreenWidth();
const CARD_WIDTH = width - 48;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerBtn: {
    padding: 4,
  },
  progressInfo: {
    alignItems: 'center',
  },
  progressText: {
    fontSize: 16,
    fontWeight: '600',
  },
  progressBar: {
    height: 4,
    marginHorizontal: 16,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  cardContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  cardWrapper: {
    width: CARD_WIDTH,
    height: 400,
  },
  card: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    padding: 24,
    backfaceVisibility: 'hidden' as const,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  cardBack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '600',
  },
  reviewCount: {
    fontSize: 12,
    opacity: 0.6,
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 32,
  },
  tapHint: {
    fontSize: 14,
    opacity: 0.5,
    marginTop: 24,
  },
  answerLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  cardContentText: {
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'center',
  },
  cardFooter: {
    marginTop: 24,
  },
  keywords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  keyword: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  keywordText: {
    fontSize: 12,
    fontWeight: '500',
  },
  reminder: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 217, 61, 0.2)',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  reminderText: {
    flex: 1,
    fontSize: 13,
    opacity: 0.8,
  },
  actionsContainer: {
    padding: 16,
    paddingBottom: 32,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  actionPrompt: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
    opacity: 0.7,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 4,
  },
  againBtn: {
    backgroundColor: '#FF6B6B15',
  },
  hardBtn: {
    backgroundColor: '#FFA94D15',
  },
  goodBtn: {
    backgroundColor: '#69DB7C15',
  },
  easyBtn: {
    backgroundColor: '#4D96FF15',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // ==================== 完成页面样式 ====================
  completeContainer: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 40,
  },
  completeIconArea: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 24,
  },
  completeEmoji: {
    fontSize: 64,
    marginBottom: 12,
  },
  completeTitle: {
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 8,
  },
  completeSubtitle: {
    fontSize: 15,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 22,
  },
  statsCard: {
    backgroundColor: '#F5F3FF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statBox: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
  },
  statDesc: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  statsDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 16,
  },
  miniStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  miniLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  timeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 12,
  },
  timeBoxText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  quoteCard: {
    backgroundColor: '#F8F7FF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#8B5CF6',
  },
  quoteIcon: {
    marginTop: 2,
  },
  quoteText: {
    flex: 1,
    fontSize: 14,
    color: '#4B5563',
    fontStyle: 'italic',
    lineHeight: 22,
  },
  completeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    borderRadius: 16,
    paddingVertical: 16,
    gap: 8,
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
    gap: 6,
  },
  backBtnText: {
    color: '#6B7280',
    fontSize: 15,
    fontWeight: '500',
  },

  // ==================== Modal 样式 ====================
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  modalConfirmBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#EF4444',
  },
  modalConfirmText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
