/**
 * 开屏页 - Logo 展示 (V2)
 * 更现代、更有吸引力的启动页设计
 */
import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Text, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

// 存储 key
const HAS_SEEN_SPLASH_KEY = 'has_seen_splash_v2';

export default function SplashScreen() {
  const router = useRouter();

  // 动画值
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(30)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Logo 动画
    const logoAnimation = Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 4,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
    ]);

    // 文字动画
    const textAnimation = Animated.parallel([
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: 500,
        delay: 400,
        useNativeDriver: true,
      }),
      Animated.spring(titleTranslateY, {
        toValue: 0,
        friction: 8,
        tension: 40,
        delay: 400,
        useNativeDriver: true,
      }),
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 500,
        delay: 700,
        useNativeDriver: true,
      }),
    ]);

    // 进度条动画
    const progressAnimation = Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2000,
      useNativeDriver: false,
    });

    // 组合所有动画
    Animated.parallel([logoAnimation, textAnimation, progressAnimation]).start();

    // 2.5秒后跳转
    const timer = setTimeout(async () => {
      try {
        await AsyncStorage.getItem(HAS_SEEN_SPLASH_KEY);
        router.replace('/welcome');
      } catch {
        router.replace('/welcome');
      }
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  // 进度条宽度
  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '60%'],
  });

  return (
    <View style={styles.container}>
      {/* 背景渐变 */}
      <View style={styles.bgContainer}>
        <View style={[styles.bgLayer, styles.bgLayer1]} />
        <View style={[styles.bgLayer, styles.bgLayer2]} />
        <View style={[styles.bgLayer, styles.bgLayer3]} />
      </View>

      {/* 顶部光晕 */}
      <View style={styles.topGlow} />
      <View style={styles.topGlow2} />

      {/* 中央 Logo 区域 */}
      <View style={styles.centerContainer}>
        {/* Logo 外圈 */}
        <Animated.View
          style={[
            styles.logoOuter,
            {
              transform: [{ scale: logoScale }],
              opacity: logoOpacity,
            },
          ]}
        >
          {/* 波纹 */}
          <View style={styles.ripple} />
          <View style={[styles.ripple, styles.ripple2]} />
          
          {/* Logo 主容器 */}
          <View style={styles.logoMain}>
            <MaterialCommunityIcons
              name="microphone-outline"
              size={56}
              color="#fff"
            />
          </View>
        </Animated.View>

        {/* 标题 */}
        <Animated.View
          style={[
            styles.titleContainer,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          <Text style={styles.titleText}>会议录音助手</Text>
          <View style={styles.titleUnderline} />
        </Animated.View>

        {/* 副标题 */}
        <Animated.Text style={[styles.taglineText, { opacity: taglineOpacity }]}>
          智能学习 · 高效记录
        </Animated.Text>
      </View>

      {/* 底部进度条 */}
      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressBar, { width: progressWidth }]} />
        </View>
        <Text style={styles.loadingText}>正在启动...</Text>
      </View>

      {/* 底部版本 */}
      <View style={styles.bottomDecor}>
        <View style={styles.decorLine} />
        <Text style={styles.versionText}>v1.0.0</Text>
        <View style={styles.decorLine} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0c29',
  },
  // 背景
  bgContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bgLayer: {
    position: 'absolute',
    borderRadius: 999,
  },
  bgLayer1: {
    width: width * 1.5,
    height: width * 1.5,
    backgroundColor: '#667eea',
    top: -width * 0.7,
    left: -width * 0.3,
    opacity: 0.8,
  },
  bgLayer2: {
    width: width * 1.2,
    height: width * 1.2,
    backgroundColor: '#764ba2',
    bottom: -width * 0.5,
    right: -width * 0.2,
    opacity: 0.7,
  },
  bgLayer3: {
    width: width * 1,
    height: width * 1,
    backgroundColor: '#f093fb',
    top: '20%',
    right: -width * 0.3,
    opacity: 0.4,
  },
  // 顶部光晕
  topGlow: {
    position: 'absolute',
    top: -100,
    left: width / 2 - 150,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  topGlow2: {
    position: 'absolute',
    top: -50,
    left: width / 2 - 100,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  // 中央容器
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Logo
  logoOuter: {
    width: 180,
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ripple: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  ripple2: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  logoMain: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  // 标题
  titleContainer: {
    marginTop: 40,
    alignItems: 'center',
  },
  titleText: {
    fontSize: 36,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  titleUnderline: {
    width: 60,
    height: 4,
    backgroundColor: '#fff',
    borderRadius: 2,
    marginTop: 12,
  },
  // 副标题
  taglineText: {
    marginTop: 16,
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.7)',
    letterSpacing: 2,
  },
  // 进度条
  progressContainer: {
    position: 'absolute',
    bottom: 120,
    left: 40,
    right: 40,
    alignItems: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  // 底部
  bottomDecor: {
    position: 'absolute',
    bottom: 40,
    left: 40,
    right: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  decorLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  versionText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
    marginHorizontal: 16,
  },
});
