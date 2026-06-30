/**
 * AI 自定义板块页面
 * 智能生成专属复习方案：知识图谱、智能出题、错题分析、个性化复习
 */
import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';

interface AIModule {
  id: string;
  title: string;
  desc: string;
  icon: string;
  color: string;
  bgColor: string;
}

const AI_MODULES: AIModule[] = [
  {
    id: 'quiz',
    title: '智能出题',
    desc: '输入知识点，AI 自动生成练习题和解析',
    icon: 'pen-to-square',
    color: '#E74C3C',
    bgColor: '#FFF0F0',
  },
  {
    id: 'mistake',
    title: '错题分析',
    desc: '上传错题，AI 分析薄弱点并推荐巩固练习',
    icon: 'circle-exclamation',
    color: '#E67E22',
    bgColor: '#FFF5EB',
  },
  {
    id: 'knowledge-graph',
    title: '知识图谱',
    desc: '可视化知识体系，发现关联和薄弱环节',
    icon: 'diagram-project',
    color: '#27AE60',
    bgColor: '#EAFAF3',
  },
  {
    id: 'personalized',
    title: '个性化复习',
    desc: '基于学习数据，AI 定制专属复习计划',
    icon: 'wand-magic-sparkles',
    color: '#9B59B6',
    bgColor: '#F9F0FF',
  },
  {
    id: 'summary',
    title: '知识点总结',
    desc: '输入笔记，AI 提炼关键要点和思维导图',
    icon: 'brain',
    color: '#3498DB',
    bgColor: '#F0F6FF',
  },
  {
    id: 'schedule',
    title: '复习排期',
    desc: '根据考试日期，AI 自动规划每日任务',
    icon: 'calendar-check',
    color: '#1ABC9C',
    bgColor: '#E8F8F5',
  },
];

export default function AICustomScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);

  const currentModule = activeModule
    ? AI_MODULES.find((m) => m.id === activeModule)
    : null;

  const handleSelectModule = (module: AIModule) => {
    setActiveModule(module.id);
    setInputText('');
    setGeneratedContent(null);
  };

  const handleGenerate = async () => {
    if (!inputText.trim()) {
      Alert.alert('提示', '请输入相关的内容');
      return;
    }

    setIsGenerating(true);
    setGeneratedContent(null);

    // 模拟 AI 生成（实际项目替换为真实 API）
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1500));

    const moduleConfig = currentModule!;
    const topic = inputText.trim();

    const mockResults: Record<string, string> = {
      quiz: `📝 关于「${topic}」的智能练习\n\n1. 【选择题】以下关于${topic}的说法，正确的是？\nA. ...  B. ...  C. ...  D. ...\n\n2. 【简答题】请简要说明${topic}的核心原理。\n\n3. 【应用题】在实际场景中，如何运用${topic}解决问题？\n\n💡 提示：AI 已根据你的薄弱点调整了题目难度。`,
      mistake: `🔍 「${topic}」错题分析报告\n\n📊 薄弱点识别：\n• 概念理解：60% (需加强)\n• 公式运用：75% (一般)\n• 综合应用：45% (重点关注)\n\n📋 推荐巩固练习：\n1. 重新梳理基础概念\n2. 完成 3 道同类变式题\n3. 制作知识卡片加强记忆`,
      'knowledge-graph': `🗺️ 「${topic}」知识图谱\n\n📌 前置知识：\n• [概念A] → [概念B] → [${topic}]\n\n📌 关联知识：\n• [${topic}] ↔ [相关领域1]\n• [${topic}] ↔ [相关领域2]\n\n📌 进阶方向：\n• [高级主题1] ← [${topic}] → [高级主题2]\n\n⚠️ 你的薄弱连接：[${topic}] → [相关领域1]`,
      personalized: `🎯 专属复习计划\n\n📚 目标：掌握「${topic}」\n\n📅 第1天：概念梳理 (30min)\n📅 第2天：基础练习 (45min)\n📅 第3天：综合应用 (40min)\n📅 第4天：错题回顾 (30min)\n📅 第5天：费曼讲解 + 自测 (35min)\n\n📊 预计总时长：180分钟\n🎯 目标掌握度：85%+`,
      summary: `🧠 「${topic}」知识总结\n\n🔑 核心要点：\n1. [关键概念1] - 一句话概括\n2. [关键概念2] - 核心公式/定理\n3. [关键概念3] - 应用场景\n\n💡 记忆口诀：\n（AI 为你生成的记忆技巧）\n\n📝 思维导图大纲：\n├── 概念层\n│   ├── 定义\n│   └── 特征\n├── 原理层\n│   ├── 公式推导\n│   └── 逻辑链\n└── 应用层\n    ├── 例题\n    └── 变式\n\n⚠️ 常见误区：[列出3个易错点]`,
      schedule: `📅 「${topic}」复习排期\n\n📆 倒计时：30天\n\nWeek 1: 基础阶段\n• Mon-Wed: 核心概念\n• Thu-Fri: 配套练习\n• Sat-Sun: 总结 + 查漏\n\nWeek 2: 强化阶段\n• Mon-Thu: 专题突破\n• Fri-Sun: 模拟测试\n\nWeek 3: 冲刺阶段\n• 每天：错题重做 + 知识卡片\n\nWeek 4: 考前冲刺\n• 重点回顾 + 心态调整\n\n📊 每日建议时长：60-90分钟`,
    };

    setGeneratedContent(mockResults[moduleConfig.id] || 'AI 生成内容中...');
    setIsGenerating(false);
  };

  const handleBack = () => {
    if (activeModule) {
      setActiveModule(null);
      setGeneratedContent(null);
      setInputText('');
    } else {
      router.back();
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>
            {activeModule ? currentModule?.title : 'AI 自定义板块'}
          </ThemedText>
        </View>
        {!activeModule && (
          <ThemedText style={styles.subtitle}>
            选择模块，让 AI 为你量身打造复习内容
          </ThemedText>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {!activeModule ? (
          /* 模块选择 */
          <>
            <View style={styles.modulesGrid}>
              {AI_MODULES.map((mod) => (
                <TouchableOpacity
                  key={mod.id}
                  style={[styles.moduleCard, { backgroundColor: mod.bgColor }]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectModule(mod)}
                >
                  <View style={[styles.moduleIconWrap, { backgroundColor: mod.color + '20' }]}>
                    <FontAwesome6 name={mod.icon as any} size={24} color={mod.color} solid />
                  </View>
                  <ThemedText style={[styles.moduleTitle, { color: mod.color }]}>
                    {mod.title}
                  </ThemedText>
                  <ThemedText style={[styles.moduleDesc, { color: mod.color + '99' }]}>
                    {mod.desc}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>

            {/* 使用提示 */}
            <View style={[styles.hintCard, { backgroundColor: theme.cardBackground }]}>
              <ThemedText style={styles.hintTitle}>✨ 使用技巧</ThemedText>
              <ThemedText style={styles.hintText}>
                1. 选择一个功能模块{'\n'}
                2. 输入你想要复习的知识点或主题{'\n'}
                3. AI 会基于你的学习数据生成个性化内容{'\n'}
                4. 生成的内容可以保存到知识库中
              </ThemedText>
            </View>
          </>
        ) : (
          /* 具体模块界面 */
          <>
            {/* 模块信息 */}
            <View style={[styles.activeModuleBanner, { backgroundColor: currentModule!.bgColor }]}>
              <FontAwesome6
                name={currentModule!.icon as any}
                size={32}
                color={currentModule!.color}
                solid
              />
              <ThemedText style={[styles.activeModuleTitle, { color: currentModule!.color }]}>
                {currentModule!.title}
              </ThemedText>
              <ThemedText style={[styles.activeModuleDesc, { color: currentModule!.color + 'AA' }]}>
                {currentModule!.desc}
              </ThemedText>
            </View>

            {/* 输入区域 */}
            <View style={[styles.inputCard, { backgroundColor: theme.cardBackground }]}>
              <ThemedText style={styles.inputLabel}>
                {currentModule!.id === 'mistake'
                  ? '输入或粘贴错题内容'
                  : currentModule!.id === 'schedule'
                  ? '输入考试/目标日期和科目'
                  : '输入知识点或主题'}
              </ThemedText>
              <TextInput
                style={[styles.textInput, { color: theme.text }]}
                placeholder={
                  currentModule!.id === 'mistake'
                    ? '粘贴错题题目和你的解答...'
                    : currentModule!.id === 'schedule'
                    ? '例如：2026年7月15日 高等数学期末考试'
                    : '例如：牛顿第二定律的应用...'
                }
                placeholderTextColor={theme.text + '40'}
                multiline
                textAlignVertical="top"
                value={inputText}
                onChangeText={setInputText}
              />
            </View>

            {/* 生成按钮 */}
            <TouchableOpacity
              style={[
                styles.generateBtn,
                {
                  backgroundColor: currentModule!.color,
                  opacity: isGenerating ? 0.7 : 1,
                },
              ]}
              onPress={handleGenerate}
              disabled={isGenerating}
              activeOpacity={0.85}
            >
              {isGenerating ? (
                <>
                  <ActivityIndicator size="small" color="#fff" />
                  <ThemedText style={styles.generateBtnText}>AI 生成中...</ThemedText>
                </>
              ) : (
                <>
                  <FontAwesome6 name="wand-magic-sparkles" size={16} color="#fff" solid />
                  <ThemedText style={styles.generateBtnText}>
                    {generatedContent ? '重新生成' : '开始生成'}
                  </ThemedText>
                </>
              )}
            </TouchableOpacity>

            {/* 生成结果 */}
            {generatedContent && (
              <View style={[styles.resultCard, { backgroundColor: theme.cardBackground }]}>
                <View style={styles.resultHeader}>
                  <FontAwesome6 name="robot" size={16} color={currentModule!.color} solid />
                  <ThemedText style={[styles.resultTitle, { color: currentModule!.color }]}>
                    AI 生成结果
                  </ThemedText>
                </View>
                <ThemedText style={styles.resultContent}>{generatedContent}</ThemedText>

                <View style={styles.resultActions}>
                  <TouchableOpacity style={styles.resultActionBtn}>
                    <FontAwesome6 name="copy" size={14} color="#999" solid />
                    <ThemedText style={styles.resultActionText}>复制</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.resultActionBtn}>
                    <FontAwesome6 name="bookmark" size={14} color="#999" solid />
                    <ThemedText style={styles.resultActionText}>保存</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.resultActionBtn}>
                    <FontAwesome6 name="share" size={14} color="#999" solid />
                    <ThemedText style={styles.resultActionText}>分享</ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 切换模块 */}
            <TouchableOpacity
              style={[styles.switchModuleBtn, { borderColor: theme.text + '20' }]}
              onPress={() => {
                setActiveModule(null);
                setGeneratedContent(null);
                setInputText('');
              }}
            >
              <FontAwesome6 name="grid-2" size={14} color={theme.text + '80'} />
              <ThemedText style={styles.switchModuleText}>切换其他模块</ThemedText>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800', flex: 1 },
  subtitle: { fontSize: 14, opacity: 0.45, marginTop: 4, paddingLeft: 38 },

  // 模块网格
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 8,
  },
  moduleCard: {
    width: '47%',
    flexGrow: 1,
    padding: 16,
    borderRadius: 20,
    gap: 8,
  },
  moduleIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moduleTitle: { fontSize: 16, fontWeight: '700' },
  moduleDesc: { fontSize: 12, lineHeight: 18 },

  // 提示卡片
  hintCard: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
  },
  hintTitle: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  hintText: { fontSize: 13, opacity: 0.5, lineHeight: 22 },

  // 当前模块
  activeModuleBanner: {
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    padding: 24,
    borderRadius: 24,
    gap: 8,
  },
  activeModuleTitle: { fontSize: 20, fontWeight: '800' },
  activeModuleDesc: { fontSize: 13, textAlign: 'center' },

  // 输入
  inputCard: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
  },
  inputLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  textInput: {
    fontSize: 15,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    minHeight: 120,
    lineHeight: 22,
  },

  // 生成按钮
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
    marginBottom: 16,
  },
  generateBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },

  // 结果
  resultCard: {
    marginHorizontal: 16,
    padding: 18,
    borderRadius: 20,
    marginBottom: 16,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  resultTitle: { fontSize: 15, fontWeight: '700' },
  resultContent: { fontSize: 14, lineHeight: 24, opacity: 0.8 },
  resultActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  resultActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resultActionText: { fontSize: 13, opacity: 0.4 },

  // 切换
  switchModuleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  switchModuleText: { fontSize: 14, opacity: 0.5 },
});
