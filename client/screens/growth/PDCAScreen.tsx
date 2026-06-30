/**
 * PDCA 复盘法页面
 * Plan · Do · Check · Act 四步科学复盘
 */
import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';

type PDCAStep = 'plan' | 'do' | 'check' | 'act';

interface PDCAData {
  plan: string;
  doing: string;
  check: string;
  act: string;
}

const STEP_CONFIG: Record<PDCAStep, { label: string; icon: string; color: string; bg: string; hint: string; nextLabel: string }> = {
  plan: {
    label: 'Plan · 计划',
    icon: 'bullseye',
    color: '#D4A574',
    bg: '#FFF8F0',
    hint: '写下你的学习目标：今天要复习什么？预期达成什么效果？',
    nextLabel: '开始执行 →',
  },
  do: {
    label: 'Do · 执行',
    icon: 'person-running',
    color: '#4A90D9',
    bg: '#F0F6FF',
    hint: '记录执行过程：实际用了多长时间？遇到了什么困难？',
    nextLabel: '检查反思 →',
  },
  check: {
    label: 'Check · 检查',
    icon: 'magnifying-glass-chart',
    color: '#27AE60',
    bg: '#EAFAF3',
    hint: '评估效果：哪些掌握了？哪些还需要加强？与原计划有偏差吗？',
    nextLabel: '行动改进 →',
  },
  act: {
    label: 'Act · 行动',
    icon: 'rocket',
    color: '#9B59B6',
    bg: '#F9F0FF',
    hint: '制定改进措施：下一步怎么调整？需要什么资源支持？',
    nextLabel: '完成复盘 ✓',
  },
};

const STEP_ORDER: PDCAStep[] = ['plan', 'do', 'check', 'act'];

export default function PDCAScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [currentStep, setCurrentStep] = useState<PDCAStep>('plan');
  const [data, setData] = useState<PDCAData>({
    plan: '',
    doing: '',
    check: '',
    act: '',
  });
  const [completedSteps, setCompletedSteps] = useState<Set<PDCAStep>>(new Set());

  const config = STEP_CONFIG[currentStep];
  const currentIndex = STEP_ORDER.indexOf(currentStep);

  const handleNext = () => {
    // 验证当前步骤有内容
    const currentValue = data[currentStep === 'do' ? 'doing' : currentStep].trim();
    if (!currentValue) {
      Alert.alert('提示', '请先填写当前步骤的内容再继续');
      return;
    }

    const newCompleted = new Set(completedSteps);
    newCompleted.add(currentStep);
    setCompletedSteps(newCompleted);

    // 下一步或完成
    if (currentIndex < STEP_ORDER.length - 1) {
      setCurrentStep(STEP_ORDER[currentIndex + 1]);
    } else {
      // 全部完成
      Alert.alert('🎉 复盘完成！', 'PDCA 复盘已完成，你的学习策略将持续优化！', [
        { text: '查看总结', onPress: () => {} },
        { text: '返回', onPress: () => router.back() },
      ]);
    }
  };

  const updateField = (field: keyof PDCAData, value: string) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const fieldKey = currentStep === 'do' ? 'doing' : currentStep;

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>PDCA 复盘法</ThemedText>
        </View>
      </View>

      {/* 进度指示器 */}
      <View style={styles.stepIndicator}>
        {STEP_ORDER.map((step, i) => {
          const isActive = step === currentStep;
          const isDone = completedSteps.has(step);
          const stepCfg = STEP_CONFIG[step];

          return (
            <React.Fragment key={step}>
              {i > 0 && (
                <View
                  style={[
                    styles.stepLine,
                    { backgroundColor: isDone ? stepCfg.color : '#ddd' },
                  ]}
                />
              )}
              <View style={styles.stepDotWrap}>
                <View
                  style={[
                    styles.stepDot,
                    {
                      backgroundColor: isActive || isDone ? stepCfg.color : '#eee',
                      borderColor: isActive ? stepCfg.color : 'transparent',
                      borderWidth: 2,
                    },
                  ]}
                >
                  {isDone ? (
                    <FontAwesome6 name="check" size={10} color="#fff" solid />
                  ) : (
                    <ThemedText style={[styles.stepDotText, { color: isActive ? '#fff' : '#999' }]}>
                      {i + 1}
                    </ThemedText>
                  )}
                </View>
                <ThemedText
                  style={[
                    styles.stepDotLabel,
                    { color: isActive ? stepCfg.color : '#999', fontWeight: isActive ? '700' : '400' },
                  ]}
                >
                  {['计划', '执行', '检查', '行动'][i]}
                </ThemedText>
              </View>
            </React.Fragment>
          );
        })}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* 当前步骤卡片 */}
          <View style={[styles.stepCard, { backgroundColor: config.bg }]}>
            <View style={styles.stepCardHeader}>
              <FontAwesome6 name={config.icon as any} size={28} color={config.color} solid />
              <ThemedText style={[styles.stepCardTitle, { color: config.color }]}>
                {config.label}
              </ThemedText>
            </View>
            <ThemedText style={[styles.stepHint, { color: config.color + 'AA' }]}>
              {config.hint}
            </ThemedText>
          </View>

          {/* 输入区域 */}
          <View style={[styles.inputCard, { backgroundColor: theme.cardBackground }]}>
            <TextInput
              style={[styles.textInput, { color: theme.text }]}
              placeholder="在此输入你的复盘内容..."
              placeholderTextColor={theme.text + '40'}
              multiline
              textAlignVertical="top"
              value={data[fieldKey]}
              onChangeText={(v) => updateField(fieldKey, v)}
            />
          </View>

          {/* 操作按钮 */}
          <View style={styles.actionRow}>
            {currentIndex > 0 && (
              <TouchableOpacity
                style={[styles.prevBtn, { borderColor: config.color }]}
                onPress={() => setCurrentStep(STEP_ORDER[currentIndex - 1])}
              >
                <Ionicons name="arrow-back" size={18} color={config.color} />
                <ThemedText style={[styles.prevBtnText, { color: config.color }]}>
                  上一步
                </ThemedText>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: config.color, flex: currentIndex > 0 ? 1 : undefined }]}
              onPress={handleNext}
            >
              <ThemedText style={styles.nextBtnText}>
                {config.nextLabel}
              </ThemedText>
              <FontAwesome6 name="arrow-right" size={14} color="#fff" solid />
            </TouchableOpacity>
          </View>

          {/* 已完成的步骤摘要 */}
          {completedSteps.size > 0 && (
            <View style={styles.summarySection}>
              <ThemedText style={styles.summaryTitle}>已完成步骤</ThemedText>
              {Array.from(completedSteps).map((step) => {
                const sCfg = STEP_CONFIG[step];
                const val = data[step === 'do' ? 'doing' : step];
                return (
                  <View key={step} style={[styles.summaryItem, { backgroundColor: theme.cardBackground }]}>
                    <View style={styles.summaryItemHeader}>
                      <FontAwesome6 name={sCfg.icon as any} size={14} color={sCfg.color} solid />
                      <ThemedText style={[styles.summaryItemTitle, { color: sCfg.color }]}>
                        {sCfg.label}
                      </ThemedText>
                    </View>
                    <ThemedText style={styles.summaryItemContent} numberOfLines={3}>
                      {val}
                    </ThemedText>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },

  // 步骤指示器
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 0,
  },
  stepLine: {
    flex: 1,
    height: 3,
    borderRadius: 1.5,
    maxWidth: 40,
  },
  stepDotWrap: {
    alignItems: 'center',
    gap: 4,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotText: { fontSize: 12, fontWeight: '700' },
  stepDotLabel: { fontSize: 11 },

  // 步骤卡片
  stepCard: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
  },
  stepCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  stepCardTitle: { fontSize: 20, fontWeight: '800' },
  stepHint: { fontSize: 14, lineHeight: 22 },

  // 输入区域
  inputCard: {
    marginHorizontal: 16,
    padding: 4,
    borderRadius: 16,
    minHeight: 180,
    marginBottom: 16,
  },
  textInput: {
    flex: 1,
    padding: 16,
    fontSize: 15,
    lineHeight: 24,
    minHeight: 160,
  },

  // 按钮
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
  },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  prevBtnText: { fontSize: 15, fontWeight: '600' },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
  },
  nextBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  // 已完成摘要
  summarySection: { paddingHorizontal: 16, marginTop: 8 },
  summaryTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  summaryItem: {
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
  },
  summaryItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  summaryItemTitle: { fontSize: 13, fontWeight: '700' },
  summaryItemContent: { fontSize: 13, opacity: 0.6, lineHeight: 20 },
});
