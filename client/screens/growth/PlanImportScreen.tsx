/**
 * 计划导入页面
 * 导入课程表、创建学习计划（J/P 人格模式）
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

export default function PlanImportScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </TouchableOpacity>
        <ThemedText style={styles.title}>计划导入</ThemedText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* J/P 人格选择入口 */}
        <View style={styles.personalityRow}>
          {/* J 人格 - 精确时间计划 */}
          <TouchableOpacity
            style={[styles.personalityCard, { backgroundColor: '#F0F5FF', borderColor: '#B0C8F0' }]}
            onPress={() => router.push('/growth/j-plan')}
            activeOpacity={0.75}
          >
            <View style={[styles.personalityIconWrap, { backgroundColor: '#E0EAFF' }]}>
              <FontAwesome6 name="calendar-check" size={28} color="#5B8DEF" solid />
            </View>
            <ThemedText style={[styles.personalityTitle, { color: '#4A6DB5' }]}>
              J 人格计划
            </ThemedText>
            <ThemedText style={[styles.personalityDesc, { color: '#5B8DEF' }]}>
              精确时间 · 打卡清单 · 时间轴
            </ThemedText>
            <View style={styles.enterBadge}>
              <ThemedText style={[styles.enterBadgeText, { color: '#5B8DEF' }]}>
                进入计划 →
              </ThemedText>
            </View>
          </TouchableOpacity>

          {/* P 人格 - 松弛灵活计划 */}
          <TouchableOpacity
            style={[styles.personalityCard, { backgroundColor: '#FFF0F5', borderColor: '#FFB6C1' }]}
            onPress={() => router.push('/growth/p-plan')}
            activeOpacity={0.75}
          >
            <View style={[styles.personalityIconWrap, { backgroundColor: '#FFE4E9' }]}>
              <FontAwesome6 name="palette" size={28} color="#E8789A" solid />
            </View>
            <ThemedText style={[styles.personalityTitle, { color: '#D4607A' }]}>
              P 人格计划
            </ThemedText>
            <ThemedText style={[styles.personalityDesc, { color: '#E8789A' }]}>
              松弛缓冲 · 创意激励 · 情绪反馈
            </ThemedText>
            <View style={styles.enterBadge}>
              <ThemedText style={[styles.enterBadgeText, { color: '#E8789A' }]}>
                进入计划 →
              </ThemedText>
            </View>
          </TouchableOpacity>
        </View>

        {/* 自定义计划导入 */}
        <View style={styles.importSection}>
          <ThemedText style={styles.sectionTitle}>自定义计划</ThemedText>
          <TouchableOpacity
            style={[styles.importCard, { backgroundColor: theme.cardBackground }]}
            activeOpacity={0.75}
            onPress={() => router.push('/growth/custom-plan')}
          >
            <View style={[styles.importIconWrap, { backgroundColor: '#E0F7FA' }]}>
              <FontAwesome6 name="pen-to-square" size={24} color="#00BCD4" solid />
            </View>
            <View style={styles.importInfo}>
              <ThemedText style={styles.importTitle}>自己导入计划</ThemedText>
              <ThemedText style={styles.importDesc}>
                填写目标 · 任务清单 · 时间 · 打卡追踪
              </ThemedText>
            </View>
            <FontAwesome6 name="chevron-right" size={16} color="#bbb" />
          </TouchableOpacity>
        </View>

        {/* 导入课程表 */}
        <View style={styles.importSection}>
          <ThemedText style={styles.sectionTitle}>导入课程表</ThemedText>
          <TouchableOpacity
            style={[styles.importCard, { backgroundColor: theme.cardBackground }]}
            activeOpacity={0.75}
          >
            <View style={[styles.importIconWrap, { backgroundColor: '#FFF5EB' }]}>
              <FontAwesome6 name="file-csv" size={24} color="#D4A574" solid />
            </View>
            <View style={styles.importInfo}>
              <ThemedText style={styles.importTitle}>从课表导入</ThemedText>
              <ThemedText style={styles.importDesc}>
                支持 CSV / Excel 格式，自动解析课程时间
              </ThemedText>
            </View>
            <FontAwesome6 name="chevron-right" size={16} color="#bbb" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.importCard, { backgroundColor: theme.cardBackground }]}
            activeOpacity={0.75}
          >
            <View style={[styles.importIconWrap, { backgroundColor: '#F9EEFF' }]}>
              <FontAwesome6 name="calendar-plus" size={24} color="#9B59B6" solid />
            </View>
            <View style={styles.importInfo}>
              <ThemedText style={styles.importTitle}>手动创建计划</ThemedText>
              <ThemedText style={styles.importDesc}>
                自定义学习科目 · 时间段 · 优先级
              </ThemedText>
            </View>
            <FontAwesome6 name="chevron-right" size={16} color="#bbb" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },

  // ===== J/P 人格选择 =====
  personalityRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginTop: 8,
    marginBottom: 24,
  },
  personalityCard: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  personalityIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  personalityTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
  personalityDesc: {
    fontSize: 12,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
  },
  enterBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  enterBadgeText: { fontSize: 13, fontWeight: '600' },

  // ===== 导入课程表 =====
  importSection: { paddingHorizontal: 16, marginTop: 4 },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
    paddingLeft: 4,
  },
  importCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    marginBottom: 10,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  importIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  importInfo: { flex: 1 },
  importTitle: { fontSize: 16, fontWeight: '700', marginBottom: 3 },
  importDesc: { fontSize: 12, opacity: 0.5, lineHeight: 18 },
});
