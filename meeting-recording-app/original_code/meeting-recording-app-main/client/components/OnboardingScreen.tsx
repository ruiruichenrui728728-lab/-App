/**
 * 功能介绍页 (Onboarding)
 * 5页功能介绍卡片轮播
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Animated,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontAwesome6 } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// 功能介绍数据
const ONBOARDING_DATA = [
  {
    id: '1',
    title: '智能录音',
    subtitle: '一键录制会议内容',
    description: '高精度语音识别，实时转文字，再也不担心错过重点',
    icon: 'microphone-lines',
    color: '#6366F1',
    gradient: ['#EEF2FF', '#E0E7FF'],
  },
  {
    id: '2',
    title: '关键词提取',
    subtitle: '自动生成知识点',
    description: 'AI 智能分析录音内容，自动提取关键词汇和核心概念',
    icon: 'lightbulb',
    color: '#F59E0B',
    gradient: ['#FEF3C7', '#FDE68A'],
  },
  {
    id: '3',
    title: '思维导图',
    subtitle: '可视化知识结构',
    description: '自动生成思维导图，帮你理清知识脉络，加深理解记忆',
    icon: 'sitemap',
    color: '#10B981',
    gradient: ['#D1FAE5', '#A7F3D0'],
  },
  {
    id: '4',
    title: '拍照翻译',
    subtitle: '即拍即翻',
    description: '拍下课本、讲义或 PPT，快速识别文字并翻译，支持多语言',
    icon: 'camera',
    color: '#EC4899',
    gradient: ['#FCE7F3', '#FBCFE8'],
  },
  {
    id: '5',
    title: '学习打卡',
    subtitle: '养成好习惯',
    description: '记录每日学习时长，设定学习目标，让自律成为习惯',
    icon: 'calendar-check',
    color: '#8B5CF6',
    gradient: ['#EDE9FE', '#DDD6FE'],
  },
];

// 单个功能卡片
interface OnboardingCardProps {
  data: typeof ONBOARDING_DATA[0];
  index: number;
}

function OnboardingCard({ data, index }: OnboardingCardProps) {
  return (
    <View style={[styles.card, { backgroundColor: data.gradient[0] }]}>
      {/* 装饰圆形 */}
      <View style={[styles.cardDecor, { backgroundColor: data.color + '15' }]} />
      <View style={[styles.cardDecor2, { backgroundColor: data.color + '10' }]} />
      
      {/* 图标区域 */}
      <View style={[styles.iconContainer, { backgroundColor: data.color + '20' }]}>
        <View style={[styles.iconCircle, { backgroundColor: data.color }]}>
          <FontAwesome6 name={data.icon as any} size={32} color="#fff" solid />
        </View>
      </View>

      {/* 文字区域 */}
      <View style={styles.textContainer}>
        <Text style={[styles.cardTitle, { color: data.color }]}>{data.title}</Text>
        <Text style={styles.cardSubtitle}>{data.subtitle}</Text>
        <Text style={styles.cardDescription}>{data.description}</Text>
      </View>

      {/* 底部页码 */}
      <View style={styles.pageIndicator}>
        <Text style={styles.pageText}>
          {index + 1} / {ONBOARDING_DATA.length}
        </Text>
      </View>
    </View>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const scrollX = useRef(new Animated.Value(0)).current;
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  // 处理滚动更新当前索引
  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: false,
      listener: (event: any) => {
        const index = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
        setCurrentIndex(index);
      },
    }
  );

  // 渲染底部指示器
  const renderIndicator = () => {
    return (
      <View style={styles.indicatorContainer}>
        {ONBOARDING_DATA.map((item, index) => {
          const inputRange = [
            (index - 1) * SCREEN_WIDTH,
            index * SCREEN_WIDTH,
            (index + 1) * SCREEN_WIDTH,
          ];

          const dotWidth = scrollX.interpolate({
            inputRange,
            outputRange: [8, 24, 8],
            extrapolate: 'clamp',
          });

          const opacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.4, 1, 0.4],
            extrapolate: 'clamp',
          });

          return (
            <Animated.View
              key={index}
              style={[
                styles.indicator,
                {
                  width: dotWidth,
                  opacity,
                  backgroundColor:
                    index === currentIndex ? item.color : '#D1D5DB',
                },
              ]}
            />
          );
        })}
      </View>
    );
  };

  // 完成引导
  const handleComplete = async () => {
    try {
      await AsyncStorage.setItem('has_seen_onboarding', 'true');
    } catch {}
    router.replace('/auth');
  };

  // 跳过引导
  const handleSkip = () => {
    router.replace('/auth');
  };

  // 下一步
  const handleNext = () => {
    if (currentIndex < ONBOARDING_DATA.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    }
  };

  return (
    <View style={styles.container}>
      {/* 跳过按钮 */}
      <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
        <Text style={styles.skipText}>跳过</Text>
        <FontAwesome6 name="chevron-right" size={14} color="#999" />
      </TouchableOpacity>

      {/* 轮播卡片 */}
      <FlatList
        ref={flatListRef}
        data={ONBOARDING_DATA}
        renderItem={({ item, index }) => (
          <OnboardingCard data={item} index={index} />
        )}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        bounces={false}
        getItemLayout={(data, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
      />

      {/* 底部区域 */}
      <View style={styles.bottomContainer}>
        {/* 指示器 */}
        {renderIndicator()}

        {/* 按钮 */}
        <View style={styles.buttonContainer}>
          {currentIndex === ONBOARDING_DATA.length - 1 ? (
            <TouchableOpacity
              style={[styles.mainButton, { backgroundColor: '#667eea' }]}
              onPress={handleComplete}
            >
              <Text style={styles.mainButtonText}>开始使用</Text>
              <FontAwesome6 name="arrow-right" size={16} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.mainButton, { backgroundColor: '#667eea' }]}
              onPress={handleNext}
            >
              <Text style={styles.mainButtonText}>下一步</Text>
              <FontAwesome6 name="arrow-right" size={16} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  skipButton: {
    position: 'absolute',
    top: 60,
    right: 24,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 20,
  },
  skipText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
  },
  // 卡片样式
  card: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 24,
    paddingTop: 100,
    paddingBottom: 40,
  },
  cardDecor: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    top: 150,
    right: -50,
  },
  cardDecor2: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    top: 300,
    left: -30,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  textContainer: {
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  cardDescription: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  pageIndicator: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pageText: {
    fontSize: 12,
    color: '#999',
  },
  // 底部区域
  bottomContainer: {
    paddingHorizontal: 24,
    paddingBottom: 50,
  },
  indicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    gap: 8,
  },
  indicator: {
    height: 8,
    borderRadius: 4,
  },
  buttonContainer: {
    alignItems: 'center',
  },
  mainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  mainButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
});
