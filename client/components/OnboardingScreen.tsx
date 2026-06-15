/**
 * StudyMate 启动引导页 (Onboarding)
 * 4页平滑轮播 · 分层渐入动画 · 物理回弹 · 指示器点击跳转
 */
import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Animated,
  TouchableOpacity,
  Dimensions,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontAwesome6 } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const BOTTOM_AREA_HEIGHT = 150;

// ==================== 引导页数据 ====================
const ONBOARDING_DATA = [
  {
    id: '1',
    mainTitle: '学海漫漫，不必独行',
    subtitle: 'StudyMate —— 你的全流程智慧学习伴侣',
    description:
      '告别碎片化的工具堆砌。我们不只是记录笔记，更是你从课堂到复习、从迷茫到精通的全周期智能管家。懂你的节奏，更懂你的需求。',
    icon: 'hand-holding-heart',
    color: '#D4A574',
    accentColor: '#C4956A',
    bgColor: '#FFFDF8',
    bgColorAlt: '#FFF9F0',
  },
  {
    id: '2',
    mainTitle: '拒绝割裂，打通学习全链路',
    subtitle: '真正的全流程化体验',
    description:
      '从课堂实时录音转写，到AI智能生成笔记，再到艾宾浩斯科学复习。我们打破了场景壁垒，让每一个知识点都有始有终，构建无断点的知识闭环。',
    icon: 'link',
    color: '#10B981',
    accentColor: '#059669',
    bgColor: '#F0FDF4',
    bgColorAlt: '#DCFCE7',
  },
  {
    id: '3',
    mainTitle: '不仅是工具，更是懂你的同行者',
    subtitle: '温情陪伴式成长守护',
    description:
      '在你需要规划时提供策略，在你困惑时给予解答。StudyMate 像一位耐心的导师，在每一个关键节点给你支持，让高效学习不再孤单。',
    icon: 'user-graduate',
    color: '#8B5CF6',
    accentColor: '#7C3AED',
    bgColor: '#F5F3FF',
    bgColorAlt: '#EDE9FE',
  },
  {
    id: '4',
    mainTitle: '多模态融合，智胜未来',
    subtitle: '准备好轻松上岸了吗？',
    description:
      '轻量化设计，一体化解决方案。现在就开始，让 StudyMate 陪你把每一个"不可能"变成"已掌握"。',
    icon: 'rocket',
    color: '#D4A574',
    accentColor: '#C4956A',
    bgColor: '#FFFDF8',
    bgColorAlt: '#FFF9F0',
    isLast: true,
  },
];

// ==================== 带入场动画的卡片组件 ====================
interface OnboardingCardProps {
  data: typeof ONBOARDING_DATA[0];
  index: number;
  isActive: boolean;
}

function OnboardingCard({ data, isActive }: OnboardingCardProps) {
  // 分层动画值
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.6)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(20)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleTranslateY = useRef(new Animated.Value(16)).current;
  const descOpacity = useRef(new Animated.Value(0)).current;
  const descTranslateY = useRef(new Animated.Value(14)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaScale = useRef(new Animated.Value(0.9)).current;

  // CTA 按钮按下动画
  const ctaPressScale = useRef(new Animated.Value(1)).current;

  const isLast = data.isLast;

  useEffect(() => {
    if (isActive) {
      // 重置
      iconOpacity.setValue(0);
      iconScale.setValue(0.6);
      titleOpacity.setValue(0);
      titleTranslateY.setValue(20);
      subtitleOpacity.setValue(0);
      subtitleTranslateY.setValue(16);
      descOpacity.setValue(0);
      descTranslateY.setValue(14);
      ctaOpacity.setValue(0);
      ctaScale.setValue(0.9);

      // 层级入场序列
      Animated.sequence([
        // 1. 图标淡入+放大
        Animated.parallel([
          Animated.timing(iconOpacity, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.spring(iconScale, {
            toValue: 1,
            friction: 6,
            tension: 60,
            useNativeDriver: true,
          }),
        ]),
        // 2. 标题淡入+上移
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 350,
            useNativeDriver: true,
          }),
          Animated.timing(titleTranslateY, {
            toValue: 0,
            duration: 350,
            useNativeDriver: true,
          }),
        ]),
        // 3. 副标题淡入
        Animated.parallel([
          Animated.timing(subtitleOpacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(subtitleTranslateY, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
        // 4. 描述文字淡入
        Animated.parallel([
          Animated.timing(descOpacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(descTranslateY, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
        // 5. CTA 按钮淡入+弹簧
        isLast &&
          Animated.parallel([
            Animated.timing(ctaOpacity, {
              toValue: 1,
              duration: 350,
              useNativeDriver: true,
            }),
            Animated.spring(ctaScale, {
              toValue: 1,
              friction: 5,
              tension: 50,
              useNativeDriver: true,
            }),
          ]),
      ]).start();
    } else {
      // 失活时重置
      iconOpacity.setValue(0);
      iconScale.setValue(0.6);
      titleOpacity.setValue(0);
      titleTranslateY.setValue(20);
      subtitleOpacity.setValue(0);
      subtitleTranslateY.setValue(16);
      descOpacity.setValue(0);
      descTranslateY.setValue(14);
      ctaOpacity.setValue(0);
      ctaScale.setValue(0.9);
    }
  }, [isActive, isLast]);

  const onCtaPressIn = () => {
    Animated.spring(ctaPressScale, {
      toValue: 0.95,
      friction: 5,
      tension: 80,
      useNativeDriver: true,
    }).start();
  };
  const onCtaPressOut = () => {
    Animated.spring(ctaPressScale, {
      toValue: 1,
      friction: 4,
      tension: 60,
      useNativeDriver: true,
    }).start();
  };

  return (
    <View style={[styles.card, { backgroundColor: data.bgColor }]}>
      {/* 装饰圆形 */}
      <View style={[styles.decorCircle1, { backgroundColor: data.color + '10' }]} />
      <View style={[styles.decorCircle2, { backgroundColor: data.color + '08' }]} />

      {/* 图标 */}
      <Animated.View
        style={[
          styles.iconContainer,
          { opacity: iconOpacity, transform: [{ scale: iconScale }] },
        ]}
      >
        <View style={[styles.iconGlow, { backgroundColor: data.color + '18' }]}>
          <View style={[styles.iconCircle, { backgroundColor: data.color }]}>
            <FontAwesome6 name={data.icon as any} size={30} color="#fff" solid />
          </View>
        </View>
      </Animated.View>

      {/* 文字区域 */}
      <View style={styles.textContainer}>
        <Animated.Text
          style={[
            styles.mainTitle,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          {data.mainTitle}
        </Animated.Text>

        <Animated.Text
          style={[
            styles.subtitle,
            { color: data.color },
            {
              opacity: subtitleOpacity,
              transform: [{ translateY: subtitleTranslateY }],
            },
          ]}
        >
          {data.subtitle}
        </Animated.Text>

        <Animated.Text
          style={[
            styles.description,
            {
              opacity: descOpacity,
              transform: [{ translateY: descTranslateY }],
            },
          ]}
        >
          {data.description}
        </Animated.Text>

        {/* CTA 按钮 */}
        {isLast && (
          <Animated.View
            style={{
              opacity: ctaOpacity,
              transform: [{ scale: Animated.multiply(ctaScale, ctaPressScale) }],
            }}
          >
            <Pressable
              onPressIn={onCtaPressIn}
              onPressOut={onCtaPressOut}
              style={({ pressed }) => [
                styles.ctaButton,
                pressed && { backgroundColor: '#C4956A' },
              ]}
            >
              <Text style={styles.ctaButtonText}>立即开启我的智慧学习之旅</Text>
              <FontAwesome6 name="sparkles" size={16} color="#fff" />
            </Pressable>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

// ==================== 主组件 ====================
export default function OnboardingScreen() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  // 背景色动画插值
  const bgColorAnim = useRef(new Animated.Value(0)).current;

  const isLastPage = currentIndex === ONBOARDING_DATA.length - 1;
  const isFirstPage = currentIndex === 0;

  // 背景色随页面过渡
  useEffect(() => {
    Animated.timing(bgColorAnim, {
      toValue: currentIndex,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [currentIndex]);

  const containerBg = bgColorAnim.interpolate({
    inputRange: ONBOARDING_DATA.map((_, i) => i),
    outputRange: ONBOARDING_DATA.map((d) => d.bgColor),
  });

  // 滚动事件
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: false,
      listener: (event: any) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / SCREEN_WIDTH);
        if (index !== currentIndex && index >= 0 && index < ONBOARDING_DATA.length) {
          setCurrentIndex(index);
        }
      },
    }
  );

  // 滚动到指定页
  const scrollToPage = useCallback(
    (index: number) => {
      flatListRef.current?.scrollToIndex({ index, animated: true });
    },
    []
  );

  // 点击指示器跳转
  const handleIndicatorPress = useCallback(
    (index: number) => {
      scrollToPage(index);
    },
    [scrollToPage]
  );

  // 下一步
  const handleNext = useCallback(() => {
    if (currentIndex < ONBOARDING_DATA.length - 1) {
      scrollToPage(currentIndex + 1);
    }
  }, [currentIndex, scrollToPage]);

  // 上一步
  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      scrollToPage(currentIndex - 1);
    }
  }, [currentIndex, scrollToPage]);

  // 完成引导
  const handleComplete = async () => {
    try {
      await AsyncStorage.setItem('has_seen_onboarding', 'true');
    } catch {}
    router.replace('/welcome');
  };

  // 跳过
  const handleSkip = () => {
    router.replace('/welcome');
  };

  // ==================== 渲染指示器 ====================
  const renderIndicators = () => (
    <View style={styles.indicatorContainer}>
      {ONBOARDING_DATA.map((item, idx) => {
        const isCurrent = idx === currentIndex;

        const dotWidth = scrollX.interpolate({
          inputRange: [
            (idx - 1) * SCREEN_WIDTH,
            idx * SCREEN_WIDTH,
            (idx + 1) * SCREEN_WIDTH,
          ],
          outputRange: [8, 24, 8],
          extrapolate: 'clamp',
        });

        const dotOpacity = scrollX.interpolate({
          inputRange: [
            (idx - 1) * SCREEN_WIDTH,
            idx * SCREEN_WIDTH,
            (idx + 1) * SCREEN_WIDTH,
          ],
          outputRange: [0.3, 1, 0.3],
          extrapolate: 'clamp',
        });

        const dotBgColor = scrollX.interpolate({
          inputRange: ONBOARDING_DATA.map((_, i) => i * SCREEN_WIDTH),
          outputRange: ONBOARDING_DATA.map((d) => d.color),
          extrapolate: 'clamp',
        });

        return (
          <TouchableOpacity
            key={idx}
            activeOpacity={0.7}
            onPress={() => handleIndicatorPress(idx)}
            style={styles.indicatorTouchArea}
          >
            <Animated.View
              style={[
                styles.indicatorDot,
                {
                  width: dotWidth,
                  opacity: dotOpacity,
                  backgroundColor: isCurrent ? item.color : dotBgColor,
                },
              ]}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  // ==================== FlatList props ====================
  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setCurrentIndex(viewableItems[0].index);
      }
    }
  ).current;

  return (
    <Animated.View style={[styles.container, { backgroundColor: containerBg }]}>
      {/* 顶部跳过按钮 — 最后一页隐藏 */}
      {!isLastPage && (
        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
          activeOpacity={0.7}
        >
          <Text style={styles.skipText}>跳过</Text>
          <FontAwesome6 name="chevron-right" size={11} color="#A8A29E" />
        </TouchableOpacity>
      )}

      {/* 轮播 */}
      <FlatList
        ref={flatListRef}
        data={ONBOARDING_DATA}
        renderItem={({ item, index }) => (
          <OnboardingCard
            data={item}
            index={index}
            isActive={index === currentIndex}
          />
        )}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        bounces={false}
        decelerationRate="fast"
        snapToInterval={SCREEN_WIDTH}
        snapToAlignment="center"
        disableIntervalMomentum
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        getItemLayout={(_data, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        scrollEnabled={true}
        alwaysBounceHorizontal={false}
      />

      {/* 底部操作区 */}
      <View style={styles.bottomArea}>
        {/* 指示器 */}
        {renderIndicators()}

        {/* 按钮行 */}
        <View style={styles.buttonRow}>
          {isLastPage ? (
            // 最后一页：仅显示「开始使用」主按钮
            <TouchableOpacity
              style={styles.startButton}
              onPress={handleComplete}
              activeOpacity={0.85}
            >
              <Text style={styles.startButtonText}>开始使用</Text>
              <FontAwesome6 name="arrow-right" size={14} color="#fff" />
            </TouchableOpacity>
          ) : (
            <View style={styles.navButtonsRow}>
              {/* 上一步 — 首页隐藏 */}
              {!isFirstPage && (
                <TouchableOpacity
                  style={styles.prevButton}
                  onPress={handlePrev}
                  activeOpacity={0.7}
                >
                  <FontAwesome6 name="arrow-left" size={14} color="#78716c" />
                  <Text style={styles.prevButtonText}>上一步</Text>
                </TouchableOpacity>
              )}

              {/* 下一步 */}
              <TouchableOpacity
                style={[styles.nextButton, isFirstPage && styles.nextButtonFull]}
                onPress={handleNext}
                activeOpacity={0.85}
              >
                <Text style={styles.nextButtonText}>下一步</Text>
                <FontAwesome6 name="arrow-right" size={14} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

// ==================== 样式 ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // 跳过按钮
  skipButton: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(120, 113, 108, 0.08)',
    borderRadius: 20,
    gap: 4,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#78716c',
  },

  // ====== 卡片 ======
  card: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 32,
    paddingTop: 100,
    flex: 1,
  },
  decorCircle1: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: 50,
    right: -60,
  },
  decorCircle2: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    top: 220,
    left: -50,
  },

  // 图标
  iconContainer: {
    alignItems: 'center',
    marginBottom: 28,
    marginTop: 20,
  },
  iconGlow: {
    padding: 22,
    borderRadius: 100,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },

  // 文字
  textContainer: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  mainTitle: {
    fontSize: 27,
    fontWeight: '700',
    color: '#1C1917',
    textAlign: 'center',
    lineHeight: 38,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 18,
    letterSpacing: 0.3,
  },
  description: {
    fontSize: 15,
    color: '#78716c',
    textAlign: 'center',
    lineHeight: 25,
    paddingHorizontal: 8,
  },

  // CTA 按钮（卡片内）
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 36,
    paddingVertical: 15,
    paddingHorizontal: 28,
    backgroundColor: '#D4A574',
    borderRadius: 28,
    gap: 8,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  ctaButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // ====== 底部区域 ======
  bottomArea: {
    paddingBottom: 44,
    paddingTop: 16,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(255, 253, 248, 0.94)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F0E8DA',
  },

  // 指示器
  indicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 18,
  },
  indicatorTouchArea: {
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  indicatorDot: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D4A574',
  },

  // 按钮行
  buttonRow: {
    alignItems: 'center',
  },
  navButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 12,
  },

  // 上一步
  prevButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 22,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E5DDD2',
    gap: 6,
    flex: 0.4,
  },
  prevButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#78716c',
  },

  // 下一步
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 0.6,
    paddingVertical: 15,
    backgroundColor: '#D4A574',
    borderRadius: 14,
    gap: 8,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  nextButtonFull: {
    flex: 1,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // 开始使用
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 15,
    backgroundColor: '#D4A574',
    borderRadius: 14,
    gap: 8,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  startButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
