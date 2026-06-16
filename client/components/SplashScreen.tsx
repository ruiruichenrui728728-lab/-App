/**
 * 开屏页 - 统一路由入口
 * 
 * 核心流程（合规唯一流程）：
 *   已登录 → 直接进主应用(Tabs)
 *   未登录 → Welcome（选择进入方式弹窗）
 *     - 点「登录/注册账号」→ 跳转 /auth 登录页
 *     - 点「游客模式体验」→ 直接进入 APP 主页（首次游客展示1页精简引导）
 *     - 点「稍后再说」→ 关闭弹窗，停留在空白首页
 *
 * 注意：退出登录后永远直接到 Welcome，不经过 Onboarding。
 *       游客引导只在首次进入主页时展示 1 次。
 */
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';

/** 标记：是否已看过精简引导（游客首次进主页用） */
export const HAS_SEEN_GUEST_GUIDE_KEY = 'has_seen_guest_guide';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [redirected, setRedirected] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleRedirect = useCallback(async () => {
    if (redirected || !isMountedRef.current) return;
    setRedirected(true);

    if (!isMountedRef.current) return;

    // 1. 已登录 → 直接进主应用
    if (isAuthenticated) {
      router.replace('/(tabs)');
      return;
    }

    // 2. 未登录 → 永远到 Welcome（选择进入方式弹窗）
    //    退出登录后不清除 has_seen_guest_guide，所以游客引导不会再触发
    router.replace('/welcome');
  }, [redirected, isAuthenticated, router]);

  useEffect(() => {
    if (isLoading || redirected) return;

    // 延迟确保认证状态已加载
    const timer = setTimeout(() => {
      handleRedirect();
    }, 1000);

    return () => clearTimeout(timer);
  }, [isLoading, redirected, handleRedirect]);

  // 跳过按钮 → 直接去 Welcome
  const handleSkip = useCallback(() => {
    if (redirected || !isMountedRef.current) return;
    setRedirected(true);
    router.replace('/welcome');
  }, [redirected, router]);

  return (
    <View style={styles.container}>
      {/* Logo 区域 */}
      <View style={styles.logoContainer}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>📚</Text>
        </View>
        <Text style={styles.appName}>StudyMate</Text>
        <Text style={styles.slogan}>智慧学习，成就未来</Text>
      </View>

      {/* 跳过按钮 */}
      <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
        <Text style={styles.skipText}>跳过</Text>
      </TouchableOpacity>

      {/* 底部版本信息 */}
      <View style={styles.footer}>
        <Text style={styles.version}>v1.0.0</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  logoIcon: {
    fontSize: 48,
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  slogan: {
    fontSize: 14,
    color: '#999',
  },
  skipButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 16,
  },
  skipText: {
    fontSize: 14,
    color: '#666',
  },
  footer: {
    position: 'absolute',
    bottom: 40,
  },
  version: {
    fontSize: 12,
    color: '#ccc',
  },
});
