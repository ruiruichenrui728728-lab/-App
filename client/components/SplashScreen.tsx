/**
 * 开屏页 - 灵动版
 * 添加多种动态效果，更加生动有趣
 */
import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Text, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

// 存储 key
const HAS_SEEN_SPLASH_KEY = 'has_seen_splash_v2';

// 装饰粒子数据
const FLOATING_PARTICLES = [
  { x: 0.1, y: 0.15, size: 6, delay: 0 },
  { x: 0.85, y: 0.1, size: 8, delay: 200 },
  { x: 0.2, y: 0.7, size: 5, delay: 400 },
  { x: 0.9, y: 0.6, size: 7, delay: 600 },
  { x: 0.5, y: 0.85, size: 6, delay: 300 },
  { x: 0.75, y: 0.3, size: 4, delay: 500 },
  { x: 0.15, y: 0.45, size: 5, delay: 700 },
  { x: 0.65, y: 0.8, size: 6, delay: 100 },
];

// 星星数据
const STARS = [
  { x: 0.08, y: 0.25, size: 3, delay: 0 },
  { x: 0.92, y: 0.18, size: 2, delay: 150 },
  { x: 0.3, y: 0.12, size: 2, delay: 300 },
  { x: 0.7, y: 0.08, size: 3, delay: 450 },
  { x: 0.55, y: 0.22, size: 2, delay: 200 },
  { x: 0.12, y: 0.08, size: 2, delay: 600 },
  { x: 0.88, y: 0.42, size: 2, delay: 350 },
  { x: 0.4, y: 0.05, size: 3, delay: 500 },
];

function FloatingParticle({ particle, index }: { particle: typeof FLOATING_PARTICLES[0]; index: number }) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 入场动画
    Animated.sequence([
      Animated.delay(particle.delay),
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 3,
          tension: 40,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // 持续浮动动画
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -15,
          duration: 2000 + Math.random() * 1000,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000 + Math.random() * 1000,
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();

    return () => floatLoop.stop();
  }, []);

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          left: particle.x * width,
          top: particle.y * height,
          width: particle.size,
          height: particle.size,
          opacity: opacityAnim,
          transform: [
            { translateY: floatAnim },
            { scale: scaleAnim },
          ],
        },
      ]}
    />
  );
}

function TwinklingStar({ star }: { star: typeof STARS[0] }) {
  const twinkleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const twinkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkleAnim, {
          toValue: 0.3,
          duration: 800 + star.delay,
          useNativeDriver: true,
        }),
        Animated.timing(twinkleAnim, {
          toValue: 1,
          duration: 800 + star.delay,
          useNativeDriver: true,
        }),
      ])
    );
    
    // 延迟启动
    const timeout = setTimeout(() => twinkleLoop.start(), star.delay);
    
    return () => {
      twinkleLoop.stop();
      clearTimeout(timeout);
    };
  }, []);

  return (
    <Animated.View
      style={[
        styles.star,
        {
          left: star.x * width,
          top: star.y * height,
          width: star.size,
          height: star.size,
          opacity: twinkleAnim,
        },
      ]}
    />
  );
}

export default function SplashScreen() {
  const router = useRouter();

  // 动画值
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoFloat = useRef(new Animated.Value(0)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(30)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  
  // 背景层动画
  const bg1Float = useRef(new Animated.Value(0)).current;
  const bg2Float = useRef(new Animated.Value(0)).current;
  const bg3Float = useRef(new Animated.Value(0)).current;
  
  // 光晕脉冲动画
  const glowPulse = useRef(new Animated.Value(0.5)).current;
  
  // 波纹动画
  const ripple1Scale = useRef(new Animated.Value(1)).current;
  const ripple1Opacity = useRef(new Animated.Value(0.6)).current;
  const ripple2Scale = useRef(new Animated.Value(1)).current;
  const ripple2Opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    // Logo 入场动画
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

    // Logo 持续浮动动画
    const logoFloatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoFloat, {
          toValue: -10,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(logoFloat, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    );

    // Logo 轻微旋转
    const logoRotateLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoRotate, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(logoRotate, {
          toValue: -1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(logoRotate, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    );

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

    // 背景浮动动画
    const bgFloatLoop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(bg1Float, { toValue: -20, duration: 4000, useNativeDriver: true }),
        Animated.timing(bg1Float, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    );
    const bgFloatLoop2 = Animated.loop(
      Animated.sequence([
        Animated.timing(bg2Float, { toValue: 15, duration: 3500, useNativeDriver: true }),
        Animated.timing(bg2Float, { toValue: 0, duration: 3500, useNativeDriver: true }),
      ])
    );
    const bgFloatLoop3 = Animated.loop(
      Animated.sequence([
        Animated.timing(bg3Float, { toValue: -12, duration: 3000, useNativeDriver: true }),
        Animated.timing(bg3Float, { toValue: 0, duration: 3000, useNativeDriver: true }),
      ])
    );

    // 光晕脉冲
    const glowPulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(glowPulse, { toValue: 0.5, duration: 1500, useNativeDriver: true }),
      ])
    );

    // 波纹扩散动画
    const rippleLoop1 = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ripple1Scale, { toValue: 1.3, duration: 2000, useNativeDriver: true }),
          Animated.timing(ripple1Opacity, { toValue: 0, duration: 2000, useNativeDriver: true }),
        ]),
        Animated.timing(ripple1Scale, { toValue: 1, duration: 0, useNativeDriver: true }),
        Animated.timing(ripple1Opacity, { toValue: 0.6, duration: 0, useNativeDriver: true }),
      ])
    );
    const rippleLoop2 = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ripple2Scale, { toValue: 1.4, duration: 2500, useNativeDriver: true }),
          Animated.timing(ripple2Opacity, { toValue: 0, duration: 2500, useNativeDriver: true }),
        ]),
        Animated.timing(ripple2Scale, { toValue: 1, duration: 0, useNativeDriver: true }),
        Animated.timing(ripple2Opacity, { toValue: 0.4, duration: 0, useNativeDriver: true }),
      ])
    );

    // 启动所有动画
    Animated.parallel([
      logoAnimation,
      textAnimation,
      progressAnimation,
      glowPulseLoop,
      rippleLoop1,
      rippleLoop2,
    ]).start();
    
    logoFloatLoop.start();
    logoRotateLoop.start();
    bgFloatLoop1.start();
    bgFloatLoop2.start();
    bgFloatLoop3.start();

    // 2.5秒后跳转
    const timer = setTimeout(async () => {
      try {
        await AsyncStorage.getItem(HAS_SEEN_SPLASH_KEY);
        router.replace('/welcome');
      } catch {
        router.replace('/welcome');
      }
    }, 2800);

    return () => {
      logoFloatLoop.stop();
      logoRotateLoop.stop();
      bgFloatLoop1.stop();
      bgFloatLoop2.stop();
      bgFloatLoop3.stop();
      glowPulseLoop.stop();
      rippleLoop1.stop();
      rippleLoop2.stop();
      clearTimeout(timer);
    };
  }, []);

  // 进度条宽度
  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '70%'],
  });

  // Logo 旋转插值
  const rotate = logoRotate.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-5deg', '0deg', '5deg'],
  });

  return (
    <View style={styles.container}>
      {/* 背景层 */}
      <View style={styles.bgContainer}>
        <Animated.View
          style={[
            styles.bgLayer, styles.bgLayer1,
            { transform: [{ translateY: bg1Float }] }
          ]}
        />
        <Animated.View
          style={[
            styles.bgLayer, styles.bgLayer2,
            { transform: [{ translateY: bg2Float }] }
          ]}
        />
        <Animated.View
          style={[
            styles.bgLayer, styles.bgLayer3,
            { transform: [{ translateY: bg3Float }] }
          ]}
        />
      </View>

      {/* 星星装饰 */}
      {STARS.map((star, index) => (
        <TwinklingStar key={`star-${index}`} star={star} />
      ))}

      {/* 浮动粒子 */}
      {FLOATING_PARTICLES.map((particle, index) => (
        <FloatingParticle key={`particle-${index}`} particle={particle} index={index} />
      ))}

      {/* 脉冲光晕 */}
      <Animated.View style={[styles.pulseGlow, { opacity: glowPulse }]} />
      <View style={styles.softGlow} />

      {/* 中央 Logo 区域 */}
      <View style={styles.centerContainer}>
        {/* 扩散波纹 */}
        <View style={styles.rippleContainer}>
          <Animated.View
            style={[
              styles.rippleRing,
              {
                transform: [{ scale: ripple1Scale }],
                opacity: ripple1Opacity,
              }
            ]}
          />
          <Animated.View
            style={[
              styles.rippleRing, styles.rippleRing2,
              {
                transform: [{ scale: ripple2Scale }],
                opacity: ripple2Opacity,
              }
            ]}
          />
        </View>

        {/* Logo */}
        <Animated.View
          style={[
            styles.logoOuter,
            {
              transform: [
                { scale: logoScale },
                { translateY: logoFloat },
                { rotate },
              ],
              opacity: logoOpacity,
            },
          ]}
        >
          {/* 内圈 */}
          <View style={styles.innerGlow} />
          
          {/* Logo 主容器 */}
          <View style={styles.logoMain}>
            <MaterialCommunityIcons
              name="book-open-variant"
              size={52}
              color="#D4A574"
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
          <Text style={styles.titleText}>StudyMate</Text>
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

      {/* 底部装饰 */}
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
    backgroundColor: '#FFF5F7',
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
    backgroundColor: '#FFE4B5', // 淡黄色
    top: -width * 0.7,
    left: -width * 0.3,
    opacity: 0.35,
  },
  bgLayer2: {
    width: width * 1.2,
    height: width * 1.2,
    backgroundColor: '#FFDAB9', // 桃色
    bottom: -width * 0.5,
    right: -width * 0.2,
    opacity: 0.3,
  },
  bgLayer3: {
    width: width * 1,
    height: width * 1,
    backgroundColor: '#FFF8DC', // 玉米丝色
    top: '20%',
    right: -width * 0.3,
    opacity: 0.4,
  },
  // 星星
  star: {
    position: 'absolute',
    backgroundColor: '#D4A5B0',
    borderRadius: 10,
  },
  // 粒子
  particle: {
    position: 'absolute',
    backgroundColor: '#E8B4C0',
    borderRadius: 10,
  },
  // 光晕
  pulseGlow: {
    position: 'absolute',
    top: height * 0.25,
    left: width / 2 - 100,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 200, 210, 0.4)',
  },
  softGlow: {
    position: 'absolute',
    top: height * 0.3,
    left: width / 2 - 60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 220, 230, 0.25)',
  },
  // 中央容器
  centerContainer: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: height * 0.18,
  },
  // 波纹容器
  rippleContainer: {
    position: 'absolute',
    width: 180,
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rippleRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: 'rgba(200, 120, 140, 0.4)',
  },
  rippleRing2: {
    borderColor: 'rgba(200, 120, 140, 0.3)',
  },
  // Logo
  logoOuter: {
    width: 180,
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerGlow: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 200, 210, 0.5)',
  },
  logoMain: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 249, 240, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(212, 165, 116, 0.5)',
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  // 标题
  titleContainer: {
    marginTop: 40,
    alignItems: 'center',
  },
  titleText: {
    fontSize: 36,
    fontWeight: '700',
    color: '#8B5A3C',
    letterSpacing: 4,
  },
  titleUnderline: {
    width: 60,
    height: 4,
    backgroundColor: '#D4A574',
    borderRadius: 2,
    marginTop: 12,
  },
  // 副标题
  taglineText: {
    marginTop: 16,
    fontSize: 16,
    color: '#A08060',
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
    height: 6,
    backgroundColor: 'rgba(212, 165, 116, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#D4A574',
    borderRadius: 3,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    color: '#A06070',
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
    backgroundColor: 'rgba(200, 150, 165, 0.3)',
  },
  versionText: {
    fontSize: 12,
    color: '#A06070',
    marginHorizontal: 16,
  },
});
