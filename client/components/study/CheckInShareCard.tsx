/**
 * 复习完成打卡分享卡片组件
 * 生成可分享的打卡图片
 */

import React, { useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

interface CheckInShareCardProps {
  totalCards: number;
  easyCount: number;
  goodCount: number;
  hardCount: number;
  againCount: number;
  timeSpent: number;
  quote: string;
  onClose: () => void;
}

export default function CheckInShareCard({
  totalCards,
  easyCount,
  goodCount,
  hardCount,
  againCount,
  timeSpent,
  quote,
  onClose,
}: CheckInShareCardProps) {
  const minutes = Math.floor(timeSpent / 60);
  const seconds = timeSpent % 60;
  const masteryRate = totalCards > 0
    ? Math.round(((easyCount + goodCount) / totalCards) * 100)
    : 0;
  const today = dayjs().format('YYYY年M月D日');

  const getEncouragementEmoji = () => {
    if (masteryRate >= 90) return '🏆';
    if (masteryRate >= 70) return '🌟';
    if (masteryRate >= 50) return '💪';
    return '📚';
  };

  const getEncouragementMessage = () => {
    if (masteryRate >= 90) return 'Excellent work! You\'re mastering it!';
    if (masteryRate >= 70) return 'Great progress! Keep it up!';
    if (masteryRate >= 50) return 'Good effort! Every review counts!';
    return 'Every review makes you stronger!';
  };

  const handleShare = useCallback(async () => {
    try {
      const message = `📖 学习打卡 - ${today}\n\n${getEncouragementEmoji()} ${getEncouragementMessage()}\n\n📊 今日复习：${totalCards} 张卡片\n✅ 已掌握：${easyCount + goodCount} 张 (${masteryRate}%)\n⏱ 用时：${minutes}分${seconds}秒\n\n💬 "${quote}"\n\n#学习打卡 #每日复习 #知识积累`;
      
      await Share.share({
        message,
        title: '学习打卡分享',
      });
    } catch (error: any) {
      if (error?.message !== 'User did not share') {
        Alert.alert('分享失败', '请稍后重试');
      }
    }
  }, [totalCards, easyCount, goodCount, masteryRate, minutes, seconds, quote]);

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        {/* 顶部装饰 */}
        <View style={styles.topDecor}>
          <Text style={styles.emoji}>{getEncouragementEmoji()}</Text>
          <Text style={styles.title}>今日复习完成！</Text>
          <Text style={styles.subtitle}>{getEncouragementMessage()}</Text>
        </View>

        {/* 日期 */}
        <View style={styles.dateRow}>
          <Ionicons name="calendar" size={16} color="#8B5CF6" />
          <Text style={styles.dateText}>{today}</Text>
        </View>

        {/* 统计信息 */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{totalCards}</Text>
            <Text style={styles.statLabel}>复习卡片</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{easyCount + goodCount}</Text>
            <Text style={styles.statLabel}>已掌握</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{masteryRate}%</Text>
            <Text style={styles.statLabel}>掌握率</Text>
          </View>
        </View>

        {/* 用时 */}
        <View style={styles.timeRow}>
          <Ionicons name="time-outline" size={14} color="#6B7280" />
          <Text style={styles.timeText}>用时 {minutes}分{seconds}秒</Text>
        </View>

        {/* 详细评分分布 */}
        <View style={styles.ratingDist}>
          <View style={styles.ratingItem}>
            <View style={[styles.ratingDot, { backgroundColor: '#4D96FF' }]} />
            <Text style={styles.ratingLabel}>简单 {easyCount}</Text>
          </View>
          <View style={styles.ratingItem}>
            <View style={[styles.ratingDot, { backgroundColor: '#69DB7C' }]} />
            <Text style={styles.ratingLabel}>一般 {goodCount}</Text>
          </View>
          <View style={styles.ratingItem}>
            <View style={[styles.ratingDot, { backgroundColor: '#FFA94D' }]} />
            <Text style={styles.ratingLabel}>困难 {hardCount}</Text>
          </View>
          <View style={styles.ratingItem}>
            <View style={[styles.ratingDot, { backgroundColor: '#FF6B6B' }]} />
            <Text style={styles.ratingLabel}>忘记 {againCount}</Text>
          </View>
        </View>

        {/* 名言 */}
        <View style={styles.quoteContainer}>
          <Ionicons name="chatbubble-ellipses" size={20} color="#8B5CF6" style={styles.quoteIcon} />
          <Text style={styles.quoteText}>{quote}</Text>
        </View>

        {/* 底部按钮 */}
        <View style={styles.bottomButtons}>
          <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
            <Ionicons name="share-social" size={20} color="#fff" />
            <Text style={styles.shareButtonText}>分享打卡</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>返回</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 100,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  topDecor: {
    alignItems: 'center',
    marginBottom: 16,
  },
  emoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  dateText: {
    fontSize: 13,
    color: '#8B5CF6',
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E5E7EB',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: 12,
  },
  timeText: {
    fontSize: 12,
    color: '#6B7280',
  },
  ratingDist: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 16,
  },
  ratingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  ratingLabel: {
    fontSize: 11,
    color: '#6B7280',
  },
  quoteContainer: {
    backgroundColor: '#F5F3FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  quoteIcon: {
    marginTop: 2,
  },
  quoteText: {
    flex: 1,
    fontSize: 13,
    color: '#4B5563',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  bottomButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  shareButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
  },
  shareButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  closeButton: {
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 14,
    backgroundColor: '#F3F4F6',
  },
  closeButtonText: {
    color: '#6B7280',
    fontSize: 15,
    fontWeight: '500',
  },
});
