/**
 * StudyMate 精简引导收尾页 (Onboarding)
 * 仅1页功能介绍 + 选择进入方式，仅在游客/新用户第一次进入主页时展示1次。
 * 退出登录后不再触发任何引导页。
 */
import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontAwesome6 } from '@expo/vector-icons';

const getScreenSize = (): { width: number; height: number } => {
  try {
    const { width, height } = Dimensions.get('window');
    return { width, height };
  } catch {
    return { width: 375, height: 667 };
  }
};
const { width: SCREEN_WIDTH } = getScreenSize();

/** 游客引导标记 key（与 SplashScreen 共享） */
export const HAS_SEEN_GUEST_GUIDE_KEY = 'has_seen_guest_guide';

export default function OnboardingScreen() {
  const router = useRouter();
  const [showEntryModal, setShowEntryModal] = useState(false);

  // 入场动画
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const iconScale = useRef(new Animated.Value(0.5)).current;
  const btnFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(iconScale, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
      Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
      Animated.timing(btnFade, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, []);

  // 立即开启 - 游客模式进入APP主页
  const handleGuestStart = async () => {
    try {
      await AsyncStorage.setItem(HAS_SEEN_GUEST_GUIDE_KEY, 'true');
    } catch {}
    router.replace('/(tabs)');
  };

  // 注册/登录 → 弹出选择进入方式弹窗
  const handleLoginEntry = () => {
    setShowEntryModal(true);
  };

  // 弹窗内：游客模式
  const handleModalGuest = async () => {
    setShowEntryModal(false);
    try {
      await AsyncStorage.setItem(HAS_SEEN_GUEST_GUIDE_KEY, 'true');
    } catch {}
    router.replace('/(tabs)');
  };

  // 弹窗内：登录/注册
  const handleModalLogin = () => {
    setShowEntryModal(false);
    router.replace('/auth');
  };

  return (
    <View style={styles.container}>
      {/* 装饰圆 */}
      <View style={styles.decorCircle1} />
      <View style={styles.decorCircle2} />

      {/* 内容区 */}
      <View style={styles.content}>
        {/* 图标 */}
        <Animated.View
          style={[
            styles.iconContainer,
            { opacity: fadeAnim, transform: [{ scale: iconScale }] },
          ]}
        >
          <View style={styles.iconCircle}>
            <FontAwesome6 name="rocket" size={40} color="#fff" />
          </View>
        </Animated.View>

        {/* 标题 */}
        <Animated.Text
          style={[
            styles.title,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          StudyMate
        </Animated.Text>
        <Animated.Text
          style={[
            styles.subtitle,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          选择开启方式，开始你的智慧学习之旅
        </Animated.Text>

        {/* 功能列表 */}
        <Animated.View
          style={[
            styles.featureList,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.featureItem}>
            <FontAwesome6 name="microphone-lines" size={18} color="#D4A574" />
            <Text style={styles.featureText}>课堂录音转写 · AI 智能笔记</Text>
          </View>
          <View style={styles.featureItem}>
            <FontAwesome6 name="brain" size={18} color="#10B981" />
            <Text style={styles.featureText}>艾宾浩斯科学复习 · 错题管理</Text>
          </View>
          <View style={styles.featureItem}>
            <FontAwesome6 name="camera" size={18} color="#8B5CF6" />
            <Text style={styles.featureText}>拍照搜题 · 智能解答</Text>
          </View>
          <View style={styles.featureItem}>
            <FontAwesome6 name="heart-pulse" size={18} color="#F59E0B" />
            <Text style={styles.featureText}>温情陪伴 · 成长守护</Text>
          </View>
        </Animated.View>

        {/* 按钮区 */}
        <Animated.View style={{ opacity: btnFade, width: '100%', gap: 14 }}>
          {/* 主按钮 - 立即开启 → 游客模式进入 */}
          <TouchableOpacity
            style={styles.startButton}
            onPress={handleGuestStart}
            activeOpacity={0.85}
          >
            <Text style={styles.startButtonText}>立即开启</Text>
            <FontAwesome6 name="arrow-right" size={16} color="#fff" />
          </TouchableOpacity>

          {/* 副按钮 - 注册/登录账号 → 弹出选择弹窗 */}
          <TouchableOpacity
            style={styles.loginEntryButton}
            onPress={handleLoginEntry}
            activeOpacity={0.85}
          >
            <FontAwesome6 name="sign-in-alt" size={15} color="#D4A574" />
            <Text style={styles.loginEntryButtonText}>注册/登录账号</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* 选择进入方式弹窗 */}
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
              <FontAwesome6 name="rocket" size={32} color="#D4A574" />
            </View>

            <Text style={styles.modalTitle}>选择进入方式</Text>
            <Text style={styles.modalDesc}>选择适合你的方式开始使用</Text>

            {/* 登录/注册按钮 */}
            <TouchableOpacity
              style={styles.modalLoginBtn}
              onPress={handleModalLogin}
              activeOpacity={0.85}
            >
              <FontAwesome6 name="user-plus" size={16} color="#fff" />
              <Text style={styles.modalLoginText}>登录 / 注册账号</Text>
            </TouchableOpacity>

            {/* 游客模式按钮 */}
            <TouchableOpacity
              style={styles.modalGuestBtn}
              onPress={handleModalGuest}
              activeOpacity={0.85}
            >
              <FontAwesome6 name="ghost" size={15} color="#D4A574" />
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
    backgroundColor: '#FFFDF8',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  decorCircle1: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: '#D4A57415',
    top: -80,
    right: -80,
  },
  decorCircle2: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: '#10B98110',
    bottom: -40,
    left: -60,
  },
  content: {
    alignItems: 'center',
    width: '100%',
  },
  iconContainer: {
    marginBottom: 24,
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#D4A574',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1C1917',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#78716c',
    marginBottom: 36,
  },
  featureList: {
    width: '100%',
    marginBottom: 40,
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#fff',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  featureText: {
    fontSize: 15,
    color: '#444',
    flex: 1,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 16,
    backgroundColor: '#D4A574',
    borderRadius: 16,
    gap: 8,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  loginEntryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 15,
    borderWidth: 1.5,
    borderColor: '#D4A57450',
  },
  loginEntryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#D4A574',
  },
  // 弹窗样式
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContainer: {
    width: '82%',
    maxWidth: 320,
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
    backgroundColor: '#FFF5E6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1917',
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 13,
    color: '#78716c',
    marginBottom: 22,
  },
  modalLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    backgroundColor: '#D4A574',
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
    backgroundColor: '#FFF5E6',
    borderRadius: 14,
    paddingVertical: 13,
    borderWidth: 1.5,
    borderColor: '#D4A57440',
    borderStyle: 'dashed',
    marginBottom: 14,
  },
  modalGuestText: {
    color: '#D4A574',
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
