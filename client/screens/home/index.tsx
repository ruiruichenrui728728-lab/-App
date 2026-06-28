import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';

// ==================== 首页主组件 ====================
export default function HomeScreen() {
  const { palette } = useSkin();
  const router = useSafeRouter();

  const features = [
    {
      icon: 'microphone-lines',
      title: '会议记录',
      subtitle: '语音转文字 · 关键词提取',
      color: palette.primary,
      bgColor: palette.accentLight,
      route: '/meeting-record',
    },
    {
      icon: 'folder-open',
      title: '录音记录',
      subtitle: '查看已保存的录音纪要',
      color: palette.primaryDark,
      bgColor: palette.primaryLight,
      route: '/recording-records',
    },
    {
      icon: 'camera',
      title: '智能搜题',
      subtitle: '拍照识别 · 智能解答',
      color: palette.primaryDark,
      bgColor: palette.primaryLight,
      route: '/photo',
    },
    {
      icon: 'book-open',
      title: '自习室',
      subtitle: '番茄专注 · 班级同桌 · 复习计划',
      color: '#E74C3C',
      bgColor: '#E74C3C15',
      route: '/study-room',
    },

  ];

  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Logo 区域 */}
        <View style={styles.logoSection}>
          <ThemedText style={[styles.logoText, { color: palette.primary }]}>StudyMate</ThemedText>
          <ThemedText style={[styles.logoSubtitle, { color: palette.textSecondary }]}>你的一站式学习服务</ThemedText>
        </View>

        {/* 功能卡片 */}
        <View style={styles.cardsSection}>
          {features.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.card, { backgroundColor: item.bgColor }]}
              onPress={() => router.push(item.route)}
            >
              <View style={[styles.iconContainer, { backgroundColor: item.color + '20' }]}>
                <FontAwesome6 name={item.icon} size={28} color={item.color} />
              </View>
              <View style={styles.cardContent}>
                <ThemedText style={[styles.cardTitle, { color: palette.textPrimary }]}>{item.title}</ThemedText>
                <ThemedText style={[styles.cardSubtitle, { color: palette.textSecondary }]}>{item.subtitle}</ThemedText>
              </View>
              <FontAwesome6 name="arrow-right" size={20} color={item.color} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </ThemedView>
  );
}

// ==================== 样式 ====================
const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 36,
  },
  logoText: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 1,
  },
  logoSubtitle: {
    fontSize: 14,
    marginTop: 8,
  },
  cardsSection: {
    gap: 16,
    marginBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
    marginLeft: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 3,
  },
});
