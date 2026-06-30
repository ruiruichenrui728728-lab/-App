/**
 * AI 助手页面
 * AI 建构 · 智能问答 · AI 生成计划
 */
import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';

export default function AIAssistantScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>AI 助手</ThemedText>
        </View>
        <ThemedText style={styles.subtitle}>智能学习伙伴，随时为你服务</ThemedText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* AI 建构 */}
        <TouchableOpacity
          style={[styles.mainCard, { backgroundColor: '#F3F0FF' }]}
          onPress={() => router.push('/ai-builder')}
          activeOpacity={0.75}
        >
          <View style={[styles.mainIconWrap, { backgroundColor: '#D5D0F5' }]}>
            <FontAwesome6 name="brain" size={36} color="#6C5CE7" solid />
          </View>
          <View style={styles.mainInfo}>
            <ThemedText style={[styles.mainTitle, { color: '#4A3DB5' }]}>
              AI 建构
            </ThemedText>
            <ThemedText style={[styles.mainDesc, { color: '#6C5CE7' }]}>
              基于学习内容自动生成知识图谱 · 思维导图 · 概念关联
            </ThemedText>
          </View>
          <View style={styles.mainArrow}>
            <FontAwesome6 name="arrow-right" size={18} color="#6C5CE7" />
          </View>
        </TouchableOpacity>

        {/* AI 问答 */}
        <TouchableOpacity
          style={[styles.mainCard, { backgroundColor: '#FFF0F5' }]}
          onPress={() => router.push('/study')}
          activeOpacity={0.75}
        >
          <View style={[styles.mainIconWrap, { backgroundColor: '#FFD6E3' }]}>
            <FontAwesome6 name="robot" size={36} color="#E8789A" solid />
          </View>
          <View style={styles.mainInfo}>
            <ThemedText style={[styles.mainTitle, { color: '#C44A6A' }]}>
              AI 问答
            </ThemedText>
            <ThemedText style={[styles.mainDesc, { color: '#E8789A' }]}>
              智能答疑 · 知识点讲解 · 错题分析 · 学习建议
            </ThemedText>
          </View>
          <View style={styles.mainArrow}>
            <FontAwesome6 name="arrow-right" size={18} color="#E8789A" />
          </View>
        </TouchableOpacity>

        {/* AI 生成计划 */}
        <TouchableOpacity
          style={[styles.mainCard, { backgroundColor: '#F0F5FF' }]}
          onPress={() => router.push('/growth/p-plan')}
          activeOpacity={0.75}
        >
          <View style={[styles.mainIconWrap, { backgroundColor: '#E0EAFF' }]}>
            <FontAwesome6 name="wand-magic-sparkles" size={36} color="#5B8DEF" solid />
          </View>
          <View style={styles.mainInfo}>
            <ThemedText style={[styles.mainTitle, { color: '#3A5DB5' }]}>
              AI 生成计划
            </ThemedText>
            <ThemedText style={[styles.mainDesc, { color: '#5B8DEF' }]}>
              根据学习目标自动生成个性化学习计划 · J/P 人格适配
            </ThemedText>
          </View>
          <View style={styles.mainArrow}>
            <FontAwesome6 name="arrow-right" size={18} color="#5B8DEF" />
          </View>
        </TouchableOpacity>

        {/* AI 错题分析 */}
        <TouchableOpacity
          style={[styles.mainCard, { backgroundColor: '#EAFAF3' }]}
          onPress={() => router.push('/wrong-summary')}
          activeOpacity={0.75}
        >
          <View style={[styles.mainIconWrap, { backgroundColor: '#B8EED4' }]}>
            <FontAwesome6 name="chart-simple" size={36} color="#27AE60" solid />
          </View>
          <View style={styles.mainInfo}>
            <ThemedText style={[styles.mainTitle, { color: '#1E7A42' }]}>
              错题总结
            </ThemedText>
            <ThemedText style={[styles.mainDesc, { color: '#27AE60' }]}>
              AI 分析错题模式 · 薄弱知识点定位 · 针对性练习推荐
            </ThemedText>
          </View>
          <View style={styles.mainArrow}>
            <FontAwesome6 name="arrow-right" size={18} color="#27AE60" />
          </View>
        </TouchableOpacity>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 14, opacity: 0.5, marginTop: 4, paddingLeft: 38 },

  mainCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 14,
    padding: 20,
    borderRadius: 22,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
  },
  mainIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainInfo: { flex: 1 },
  mainTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  mainDesc: {
    fontSize: 13,
    opacity: 0.7,
    lineHeight: 20,
  },
  mainArrow: { marginLeft: 4 },
});
