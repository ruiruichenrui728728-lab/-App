/**
 * 学习工具页面
 * 笔记 · 知识卡片 · 错题本 · 打卡记录 · 学习任务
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

interface ToolItem {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  bgColor: string;
  iconBg: string;
  route: string;
}

const TOOLS: ToolItem[] = [
  {
    id: 'tasks',
    title: '学习任务',
    subtitle: '管理每日学习计划 · 跟踪进度',
    icon: 'list-check',
    color: '#D4A574',
    bgColor: '#FFF5EB',
    iconBg: '#F0D9BE',
    route: '/study',
  },
  {
    id: 'notes',
    title: '记笔记',
    subtitle: '课堂笔记 · 思维导图 · 标记重点',
    icon: 'pencil',
    color: '#9B59B6',
    bgColor: '#F9EEFF',
    iconBg: '#E4D1EE',
    route: '/learning-flow/notes',
  },
  {
    id: 'cards',
    title: '知识卡片',
    subtitle: '艾宾浩斯记忆卡片 · 闪卡复习',
    icon: 'albums',
    color: '#3498DB',
    bgColor: '#EFF7FF',
    iconBg: '#CDE2F5',
    route: '/learning-flow/cards',
  },
  {
    id: 'wrong',
    title: '错题本',
    subtitle: '错题整理 · 知识点归类 · 反复练习',
    icon: 'alert-circle',
    color: '#E74C3C',
    bgColor: '#FFEFEF',
    iconBg: '#F5CDCD',
    route: '/learning-flow/wrong-questions',
  },
  {
    id: 'checkin',
    title: '打卡记录',
    subtitle: '查看打卡历史 · 连续天数统计',
    icon: 'calendar',
    color: '#27AE60',
    bgColor: '#EAFAF3',
    iconBg: '#B8EED4',
    route: '/learning-flow/check-in',
  },
  {
    id: 'plans',
    title: '复习计划',
    subtitle: '艾宾浩斯复习 · 今日任务清单',
    icon: 'clipboard-list',
    color: '#F5A623',
    bgColor: '#FFF9EB',
    iconBg: '#FDEBB3',
    route: '/learning-flow/plans',
  },
];

export default function ToolsScreen() {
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
          <ThemedText style={styles.title}>学习工具</ThemedText>
        </View>
        <ThemedText style={styles.subtitle}>你的学习工具箱</ThemedText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {TOOLS.map((tool) => (
          <TouchableOpacity
            key={tool.id}
            style={[styles.toolCard, { backgroundColor: tool.bgColor }]}
            onPress={() => router.push(tool.route)}
            activeOpacity={0.75}
          >
            <View style={[styles.toolIconWrap, { backgroundColor: tool.iconBg }]}>
              <FontAwesome6
                name={tool.icon as any}
                size={28}
                color={tool.color}
                solid
              />
            </View>
            <View style={styles.toolInfo}>
              <ThemedText style={[styles.toolTitle, { color: tool.color }]}>
                {tool.title}
              </ThemedText>
              <ThemedText style={[styles.toolSubtitle, { color: tool.color }]}>
                {tool.subtitle}
              </ThemedText>
            </View>
            <FontAwesome6
              name="chevron-right"
              size={18}
              color={tool.color}
              style={{ opacity: 0.4 }}
            />
          </TouchableOpacity>
        ))}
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

  toolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 18,
    borderRadius: 20,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  toolIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolInfo: { flex: 1 },
  toolTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  toolSubtitle: {
    fontSize: 13,
    opacity: 0.6,
  },
});
