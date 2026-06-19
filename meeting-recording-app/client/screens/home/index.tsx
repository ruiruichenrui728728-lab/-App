import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';

// 淡黄色系主题配色
const COLORS = {
  primary: '#D4A574',
  primaryDark: '#C4956A',
  primaryLight: '#F5E6D3',
  bg: '#FFF9F0',
  white: '#FFFFFF',
  text: '#333333',
  textLight: '#666666',
  textMuted: '#999999',
  border: '#F5E6D3',

  // 卡片专属色
  meetingColor: '#D4A574',
  meetingBg: '#FFF5EB',
  meetingIconBg: '#F0D9BE',
  photoColor: '#7B8FD4',
  photoBg: '#EEF1FC',
  photoIconBg: '#D4DAEF',
};

export default function HomeScreen() {
  const router = useSafeRouter();

  const features = [
    {
      icon: 'microphone-lines',
      title: '会议记录',
      subtitle: '语音转文字 · 关键词提取',
      color: COLORS.meetingColor,
      bgColor: COLORS.meetingBg,
      iconBg: COLORS.meetingIconBg,
      route: '/meeting-record',
    },
    {
      icon: 'camera',
      title: '智能搜题',
      subtitle: '拍照识别 · 智能解答',
      color: COLORS.photoColor,
      bgColor: COLORS.photoBg,
      iconBg: COLORS.photoIconBg,
      route: '/photo',
    },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 顶部装饰背景 */}
        <View style={styles.headerDecor}>
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />
        </View>

        {/* 头部区域 */}
        <View style={styles.header}>
          {/* Logo 圆形图标 */}
          <View style={styles.logoCircle}>
            <FontAwesome6 name="microphone-lines" size={32} color="#fff" solid />
          </View>
          <Text style={styles.logoText}>StudyMate</Text>
          <Text style={styles.logoSubtitle}>你的一站式学习服务</Text>
        </View>

        {/* 功能卡片区域 */}
        <View style={styles.cardsSection}>
          {/* 快捷入口标题 */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>快捷功能</Text>
            <View style={styles.sectionLine} />
          </View>

          {features.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.card, { backgroundColor: item.bgColor }]}
              onPress={() => router.push(item.route)}
              activeOpacity={0.75}
            >
              <View style={[styles.iconContainer, { backgroundColor: item.iconBg }]}>
                <FontAwesome6 name={item.icon as any} size={24} color={item.color} solid />
              </View>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
              </View>
              <View style={styles.arrowContainer}>
                <FontAwesome6 name="chevron-right" size={16} color={COLORS.textMuted} />
              </View>
            </TouchableOpacity>
          ))}

          {/* 底部提示卡片 */}
          <View style={styles.tipCard}>
            <View style={styles.tipIconWrap}>
              <FontAwesome6 name="lightbulb" size={18} color="#E6B422" solid />
            </View>
            <View style={styles.tipContent}>
              <Text style={styles.tipText}>点击功能卡片即可开始使用</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 40,
  },

  // 顶部装饰
  headerDecor: {
    position: 'absolute',
    top: -80,
    left: -20,
    right: -20,
    height: 260,
    overflow: 'hidden',
  },
  decorCircle1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: COLORS.primaryLight,
    top: 20,
    right: -30,
    opacity: 0.6,
  },
  decorCircle2: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: COLORS.primaryLight,
    top: 120,
    left: -20,
    opacity: 0.35,
  },

  // 头部 Logo
  header: {
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 36,
    zIndex: 1,
  },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  logoText: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: 2,
    marginBottom: 8,
  },
  logoSubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    letterSpacing: 1.5,
  },

  // 功能卡片区
  cardsSection: {
    gap: 14,
    zIndex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
    paddingLeft: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },

  // 功能卡片
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  iconContainer: {
    width: 54,
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
    marginLeft: 15,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  arrowContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 提示卡片
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#FFFBF0',
    borderWidth: 1,
    borderColor: '#F5E6C8',
  },
  tipIconWrap: {
    marginRight: 12,
  },
  tipContent: {
    flex: 1,
  },
  tipText: {
    fontSize: 13,
    color: '#B8923E',
    fontWeight: '500',
  },
});
