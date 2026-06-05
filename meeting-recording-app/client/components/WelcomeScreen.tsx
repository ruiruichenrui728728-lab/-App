/**
 * 欢迎页面 - 简洁版
 * 品牌标识 + 功能介绍 + 登录/注册按钮
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 配色方案 - 淡黄色柔和风格
const COLORS = {
  primary: '#D4A574',      // 柔和黄棕色（主色调）
  primaryDark: '#B8956A',   // 深一度黄棕色
  secondary: '#FAF0E6',    // 米白色
  accent: '#FFF5E6',       // 淡黄色
  text: '#333333',         // 正文色
  textLight: '#666666',    // 浅文字
  white: '#FFFFFF',
  border: '#F5E6D3',
};

// 功能介绍数据
const FEATURES = [
  {
    id: '1',
    title: '智能录音',
    description: '一键录制会议内容',
    icon: 'microphone-lines',
    color: '#6366F1',
  },
  {
    id: '2',
    title: '关键词提取',
    description: '自动生成知识点',
    icon: 'lightbulb',
    color: '#F59E0B',
  },
  {
    id: '3',
    title: '思维导图',
    description: '可视化知识结构',
    icon: 'sitemap',
    color: '#10B981',
  },
  {
    id: '4',
    title: '拍照翻译',
    description: '即拍即翻多语言',
    icon: 'camera',
    color: '#D4A574',
  },
  {
    id: '5',
    title: '学习打卡',
    description: '养成好习惯',
    icon: 'calendar-check',
    color: '#8B5CF6',
  },
  {
    id: '6',
    title: '复习提醒',
    description: '艾宾浩斯记忆法',
    icon: 'brain',
    color: '#06B6D4',
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const { logout, isAuthenticated } = useAuth();
  const [showGuestModal, setShowGuestModal] = useState(false);

  const handleGuestEntry = async () => {
    // 如果之前登录过，先退出登录，确保以纯游客身份进入
    if (isAuthenticated) {
      await logout();
    }
    setShowGuestModal(false);
    router.replace('/(tabs)');
  };

  return (
    <View style={styles.container}>
      {/* 品牌标识 */}
      <View style={styles.brandContainer}>
        <View style={styles.logoContainer}>
          <FontAwesome6 name="graduation-cap" size={32} color={COLORS.primary} solid />
        </View>
        <Text style={styles.brandName}>StudyMate</Text>
      </View>

      {/* 欢迎语 */}
      <View style={styles.welcomeSection}>
        <Text style={styles.welcomeTitle}>欢迎来到{'\n'}StudyMate</Text>
        <Text style={styles.welcomeSubtitle}>
          让学习更有趣，{'\n'}让记录更简单
        </Text>
      </View>

      {/* 功能介绍网格 */}
      <View style={styles.featuresGrid}>
        {FEATURES.map((feature) => (
          <View key={feature.id} style={styles.featureCard}>
            <View style={[styles.featureIconContainer, { backgroundColor: feature.color + '20' }]}>
              <FontAwesome6 name={feature.icon as any} size={18} color={feature.color} />
            </View>
            <Text style={styles.featureTitle}>{feature.title}</Text>
            <Text style={styles.featureDesc}>{feature.description}</Text>
          </View>
        ))}
      </View>

      {/* 底部按钮区域 */}
      <View style={styles.buttonArea}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setShowGuestModal(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryButtonText}>开始体验！</Text>
        </TouchableOpacity>
      </View>

      {/* 游客模式确认弹窗 */}
      <Modal
        visible={showGuestModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGuestModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* 图标 */}
            <View style={styles.modalIcon}>
              <FontAwesome6 name="user-group" size={36} color="#D4A574" />
            </View>

            {/* 标题 */}
            <Text style={styles.modalTitle}>选择使用方式</Text>

            {/* 游客模式标签 */}
            <Text style={styles.guestTag}>游客模式</Text>

            {/* 按钮组 */}
            <TouchableOpacity
              style={styles.modalLoginBtn}
              onPress={() => {
                setShowGuestModal(false);
                router.push('/auth');
              }}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="sign-in-alt" size={16} color="#fff" />
              <Text style={styles.modalLoginText}>登录 / 注册</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalGuestBtn}
              onPress={handleGuestEntry}
              activeOpacity={0.8}
            >
              <Text style={styles.modalGuestText}>先体验再说</Text>
            </TouchableOpacity>

            {/* 关闭 */}
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowGuestModal(false)}
            >
              <Text style={styles.modalCloseText}>取消</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 24,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  brandName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
  },
  welcomeSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  welcomeTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: COLORS.white,
    textAlign: 'center',
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  welcomeSubtitle: {
    fontSize: 15,
    color: COLORS.white,
    textAlign: 'center',
    opacity: 0.9,
    lineHeight: 22,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    flex: 1,
  },
  featureCard: {
    width: '50%',
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  featureIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 12,
    color: COLORS.textLight,
    lineHeight: 18,
  },
  buttonArea: {
    gap: 12,
    paddingBottom: 30,
    paddingTop: 16,
  },
  guestButton: {
    backgroundColor: '#E8F5E9',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#66BB6A',
    borderStyle: 'dashed',
  },
  guestButtonText: {
    color: '#2E7D32',
    fontSize: 17,
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primaryDark,
  },
  secondaryButtonText: {
    color: COLORS.primaryDark,
    fontSize: 17,
    fontWeight: '600',
  },
  // 游客模式弹窗样式
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContainer: {
    width: 300,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
  },
  modalIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF9F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  guestTag: {
    fontSize: 13,
    color: '#999',
    marginBottom: 20,
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
  },
  modalLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    backgroundColor: COLORS.primaryDark,
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 10,
    gap: 8,
  },
  modalLoginText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalGuestBtn: {
    width: '100%',
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#66BB6A',
    borderStyle: 'dashed',
    marginBottom: 12,
  },
  modalGuestText: {
    color: '#2E7D32',
    fontSize: 15,
    fontWeight: '600',
  },
  modalCloseBtn: {
    paddingVertical: 6,
  },
  modalCloseText: {
    color: '#bbb',
    fontSize: 14,
  },
});
