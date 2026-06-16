/**
 * 欢迎页面 - 统一入口（引导页后 / 退出登录后 均到达此页）
 * 品牌 + 选择弹窗（登录/注册 / 游客模式）
 * 
 * 流程：
 *   首次用户：Onboarding → Welcome → [选择] → Auth登录/Tabs游客
 *   退出登录：Splash → Welcome → [选择] → Auth登录/Tabs游客
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Dimensions,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontAwesome6 } from '@expo/vector-icons';

/** 游客引导标记 key */
const HAS_SEEN_GUEST_GUIDE_KEY = 'has_seen_guest_guide';

const getScreenWidth = (): number => {
  try {
    return Dimensions.get('window').width;
  } catch {
    return 375; // 默认宽度
  }
};
const SCREEN_WIDTH = getScreenWidth();

// 配色方案 - 暖黄棕风格
const COLORS = {
  primary: '#D4A574',
  primaryDark: '#B8956A',
  accent: '#FFF5E6',
  text: '#1C1917',
  textMuted: '#78716c',
  white: '#FFFFFF',
  bgLight: '#FFF9F0',
};

export default function WelcomeScreen() {
  const router = useRouter();
  const [showEntryModal, setShowEntryModal] = useState(false);

  // 入场动画
  const fadeAnim = new Animated.Value(0);
  const slideAnim = new Animated.Value(30);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // 游客模式 - 检查是否首次进入
  const handleGuestEntry = async () => {
    setShowEntryModal(false);
    const hasSeenGuide = await AsyncStorage.getItem(HAS_SEEN_GUEST_GUIDE_KEY);
    if (hasSeenGuide) {
      // 老游客/退出后重新进入 → 直接进主页，不展示引导
      router.replace('/(tabs)');
    } else {
      // 首次游客 → 展示精简引导页，引导结束后进入主页
      router.replace('/onboarding');
    }
  };

  // 去登录页
  const handleGoLogin = () => {
    setShowEntryModal(false);
    router.replace('/auth');
  };

  return (
    <View style={styles.container}>
      {/* 背景装饰圆 */}
      <View style={styles.bgCircleTop} />
      <View style={styles.bgCircleRight} />

      {/* 主内容区 */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* 品牌标识 */}
        <View style={styles.brandSection}>
          <View style={styles.logoContainer}>
            <FontAwesome6 name="graduation-cap" size={36} color={COLORS.primary} solid />
          </View>
          <Text style={styles.brandName}>StudyMate</Text>
        </View>

        {/* 欢迎语 */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>准备好了吗？</Text>
          <Text style={styles.welcomeSubtitle}>
            选择开启方式，{'\n'}开始你的智慧学习之旅 ✨
          </Text>
        </View>

        {/* 底部按钮区域 */}
        <View style={styles.buttonArea}>
          {/* 主按钮 - 立即开始（弹出选择） */}
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setShowEntryModal(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>立即开启</Text>
          </TouchableOpacity>

          {/* 副按钮 - 已有账号登录 */}
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.replace('/auth')}
            activeOpacity={0.85}
          >
            <FontAwesome6 name="sign-in-alt" size={15} color={COLORS.primaryDark} />
            <Text style={styles.secondaryButtonText}>已有账号？去登录</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* 选择使用方式弹窗 */}
      <Modal
        visible={showEntryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEntryModal(false)}
        statusBarTranslucent
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* 图标 */}
            <View style={styles.modalIcon}>
              <FontAwesome6 name="rocket" size={32} color={COLORS.primary} />
            </View>

            <Text style={styles.modalTitle}>选择进入方式</Text>
            <Text style={styles.modalDesc}>选择适合你的方式开始使用</Text>

            {/* 登录/注册按钮 */}
            <TouchableOpacity
              style={styles.modalLoginBtn}
              onPress={handleGoLogin}
              activeOpacity={0.85}
            >
              <FontAwesome6 name="user-plus" size={16} color="#fff" />
              <Text style={styles.modalLoginText}>登录 / 注册账号</Text>
            </TouchableOpacity>

            {/* 游客模式按钮 */}
            <TouchableOpacity
              style={styles.modalGuestBtn}
              onPress={handleGuestEntry}
              activeOpacity={0.85}
            >
              <FontAwesome6 name="ghost" size={15} color="#2E7D32" />
              <Text style={styles.modalGuestText}>游客模式体验</Text>
            </TouchableOpacity>

            {/* 取消 */}
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowEntryModal(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.modalCloseText}>稍后再说</Text>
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
    backgroundColor: COLORS.bgLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgCircleTop: {
    position: 'absolute',
    width: SCREEN_WIDTH * 0.8,
    height: SCREEN_WIDTH * 0.8,
    borderRadius: SCREEN_WIDTH * 0.4,
    backgroundColor: COLORS.primary + '12',
    top: -SCREEN_WIDTH * 0.3,
    left: -SCREEN_WIDTH * 0.2,
  },
  bgCircleRight: {
    position: 'absolute',
    width: SCREEN_WIDTH * 0.5,
    height: SCREEN_WIDTH * 0.5,
    borderRadius: SCREEN_WIDTH * 0.25,
    backgroundColor: '#10B981' + '08',
    bottom: -SCREEN_WIDTH * 0.1,
    right: -SCREEN_WIDTH * 0.15,
  },

  content: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },

  brandSection: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logoContainer: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  brandName: {
    fontSize: 30,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    letterSpacing: 1,
  },

  welcomeSection: {
    alignItems: 'center',
    marginBottom: 56,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 14,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 26,
  },

  buttonArea: {
    width: '100%',
    gap: 14,
    paddingHorizontal: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 16,
    paddingVertical: 17,
    alignItems: 'center',
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingVertical: 15,
    borderWidth: 1.5,
    borderColor: COLORS.primary + '50',
  },
  secondaryButtonText: {
    color: COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '600',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContainer: {
    width: Math.min(SCREEN_WIDTH * 0.82, 320),
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginBottom: 22,
  },
  modalLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    backgroundColor: COLORS.primaryDark,
    borderRadius: 14,
    paddingVertical: 15,
    marginBottom: 11,
  },
  modalLoginText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalGuestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    width: '100%',
    backgroundColor: '#E8F5E9',
    borderRadius: 14,
    paddingVertical: 13,
    borderWidth: 1.5,
    borderColor: '#66BB6A',
    borderStyle: 'dashed',
    marginBottom: 14,
  },
  modalGuestText: {
    color: '#2E7D32',
    fontSize: 15,
    fontWeight: '600',
  },
  modalCloseBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  modalCloseText: {
    color: '#bbb',
    fontSize: 14,
  },
});
