/**
 * 全链路学习流 - 知识卡片复习页面
 * 基于艾宾浩斯遗忘曲线的智能复习
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '../../../components/ThemedView';
import { ThemedText } from '../../../components/ThemedText';
import { useTheme } from '../../../contexts/ThemeContext';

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
  const [session, setSession] = useState<ReviewSession>({
    currentIndex: 0,
    totalCards: mockCards.length,
    results: new Map(),
    startTime: Date.now(),
  });
  const [showAnswer, setShowAnswer] = useState(false);
  const [flipAnim] = useState(new Animated.Value(0));
  const [cards, setCards] = useState<KnowledgeCard[]>(mockCards);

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

  // ==================== 复习结果处理 ====================

  const handleReviewResult = async (result: ReviewResult) => {
    const currentCard = cards?.[session.currentIndex];
    // 防护：如果卡片不存在（越界），直接返回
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
      setSession({
        ...session,
        currentIndex: session.currentIndex + 1,
        results: newResults,
        startTime: Date.now(),
      });
      setShowAnswer(false);
      flipAnim.setValue(0);
    } else {
      // 复习完成
      Alert.alert(
        '🎉 复习完成！',
        `已完成 ${session.totalCards} 张卡片的复习\n用时 ${Math.floor(timeSpent / 60)} 分 ${timeSpent % 60} 秒`,
        [{ text: '返回', onPress: () => {} }]
      );
    }
  };

  // ==================== 渲染 ====================

  const currentCard = cards?.[session.currentIndex];
  const completedCount = session.results.size;

  // 防护：如果卡片不存在，显示空状态
  if (!currentCard) {
    return (
      <ThemedView style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ThemedText>暂无复习卡片</ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {/* 顶部进度 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => {}}>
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
                <ThemedText style={styles.tapHint}>点击显示答案</ThemedText>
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
    </ThemedView>
  );
}

// ==================== 辅助函数 ====================

const getDifficultyStyle = (difficulty: number) => {
  const colors = {
    1: { backgroundColor: '#69DB7C20', color: '#69DB7C' },
    2: { backgroundColor: '#4D96FF20', color: '#4D96FF' },
    3: { backgroundColor: '#FFE66D20', color: '#FFE66D' },
    4: { backgroundColor: '#FFA94D20', color: '#FFA94D' },
    5: { backgroundColor: '#FF6B6B20', color: '#FF6B6B' },
  };
  return colors[difficulty as keyof typeof colors] || colors[3];
};

const getDifficultyLabel = (difficulty: number) => {
  const labels = {
    1: '非常简单',
    2: '简单',
    3: '中等',
    4: '困难',
    5: '非常困难',
  };
  return labels[difficulty as keyof typeof labels] || '中等';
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
    backfaceVisibility: 'hidden',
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
});
