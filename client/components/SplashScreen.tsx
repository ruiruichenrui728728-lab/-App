/**
 * 开屏页 - 快速跳过版
 * 简洁启动，1秒后自动跳转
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
      handleSkip();
    }, 1000);

    return () => clearTimeout(timer);
  }, [isLoading, redirected]);

  const handleSkip = async () => {
    if (redirected) return;
    setRedirected(true);
    
    await AsyncStorage.setItem(HAS_SEEN_SPLASH_KEY, 'true');
    
    // 新逻辑：跳过登录页，直接进入主应用
    // 已登录用户进入主页，未登录用户也直接进入（游客模式）
    const hasSeenWelcome = await AsyncStorage.getItem('has_seen_welcome_v2');
    if (hasSeenWelcome) {
      router.replace('/(tabs)');
    } else {
      router.replace('/welcome');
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
