/**
 * 开屏页 - 统一路由入口
 * 根据用户状态自动分发到正确页面：
 *   已登录 → 直接进主应用(Tabs)
 *   未登录 + 已看过引导 → Welcome(选择登录/游客)
 *   未登录 + 首次使用 → Onboarding(引导) → Welcome
 *   退出登录后 → Welcome(不清除引导标记，不再重复展示)
 */
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';

const HAS_SEEN_SPLASH_KEY = 'has_seen_splash';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [redirected, setRedirected] = useState(false);

  useEffect(() => {
    if (isLoading || redirected) return;
    
    // 延迟确保认证状态已加载
    const timer = setTimeout(() => {
      handleRedirect();
    }, 1000);

    return () => clearTimeout(timer);
  }, [isLoading, redirected]);

  const handleRedirect = async () => {
    if (redirected) return;
    setRedirected(true);
    
    await AsyncStorage.setItem(HAS_SEEN_SPLASH_KEY, 'true');
    
    // 1. 已登录用户 → 直接进主应用
    if (isAuthenticated) {
      router.replace('/(tabs)');
      return;
    }
    
    // 2. 未登录：判断是否首次使用
    const hasSeenOnboarding = await AsyncStorage.getItem('has_seen_onboarding');
    
    if (hasSeenOnboarding) {
      // 老用户/退出登录后 → Welcome（选择登录或游客模式）
      router.replace('/welcome');
    } else {
      // 首次新用户 → Onboarding 引导 → Welcome
      router.replace('/onboarding');
    }
  };

  return (
    <View style={styles.container}>
      {/* Logo 区域 */}
      <View style={styles.logoContainer}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>📚</Text>
        </View>
        <Text style={styles.appName}>学习计划</Text>
        <Text style={styles.slogan}>高效学习，成就未来</Text>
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
