import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Linking,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';

// 帮助分类
const CATEGORIES = [
  { key: 'guide', icon: 'book-open', label: '新手使用指南', color: '#5B8FF9' },
  { key: 'recording', icon: 'microphone', label: '录音功能教程', color: '#10B981' },
  { key: 'ai', icon: 'robot', label: 'AI 设置教程', color: '#8B5CF6' },
  { key: 'errors', icon: 'triangle-exclamation', label: '常见报错', color: '#EF4444' },
];

// 常见问题
const FAQS: Record<string, { q: string; a: string }[]> = {
  guide: [
    { q: '如何开始第一次录音？', a: '打开应用后，点击底部"首页" → 点击"会议/课程录音"按钮 → 点击开始录音即可。录音结束后会自动进行 AI 转写。' },
    { q: '如何注册账号？', a: '点击底部"我的" → 点击"登录/注册" → 输入用户名和密码即可注册。也可以用邮箱或手机号注册。' },
    { q: '如何切换主题？', a: '点击底部"我的" → "我的工具箱" → "主题换肤" → 选择喜欢的预设主题或自定义颜色。' },
  ],
  recording: [
    { q: '录音最长支持多长时间？', a: '单次录音最长支持 2 小时。建议每 30 分钟暂停一次，以确保转写质量。' },
    { q: '录音文件保存在哪里？', a: '录音文件保存在服务器端。Web 端通过浏览器 MediaRecorder 录制，移动端通过设备麦克风录制后上传。' },
    { q: '如何导出录音转写文本？', a: '进入"录音记录" → 点击某条记录 → 点击"导出 Word"按钮即可下载。' },
  ],
  ai: [
    { q: '如何配置 AI API Key？', a: '进入"我的" → "设置" → "AI API Settings" → 输入 DashScope API Key 并保存。' },
    { q: '支持哪些 AI 模型？', a: '支持 Qwen 系列、DeepSeek、GPT-4o、Claude 3.5、Gemini 2.0 等多款模型，可在"AI模型设置"页面切换。' },
    { q: 'AI 转写准确率如何？', a: '使用业界领先的语音识别技术，普通话准确率可达 95% 以上。在安静环境下效果最佳。' },
  ],
  errors: [
    { q: '登录失败怎么办？', a: '1. 检查网络连接\n2. 确认账号密码正确\n3. 确保后端服务已启动\n4. 尝试清除缓存后重新登录' },
    { q: '录音打不开怎么办？', a: '1. 检查是否已登录\n2. 确认录音记录未被删除\n3. 尝试刷新页面\n4. 如持续失败请联系客服' },
    { q: 'AI 转写一直转圈？', a: '1. 检查 API Key 是否配置\n2. 检查网络是否稳定\n3. 录音文件是否过大\n4. 尝试重新录音' },
  ],
};

export default function HelpScreen() {
  const router = useSafeRouter();
  const { palette } = useSkin();
  const { scale } = useFontSize();
  const [activeCategory, setActiveCategory] = useState('guide');
  const [searchQuery, setSearchQuery] = useState('');

  const s = useMemo(() => makeStyles(scale), [scale]);

  const faqs = FAQS[activeCategory] || [];

  const filteredFaqs = useMemo(() => {
    if (!searchQuery.trim()) return faqs;
    const q = searchQuery.toLowerCase();
    return faqs.filter(f => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));
  }, [faqs, searchQuery]);

  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <FontAwesome6 name="arrow-left" size={18} color="#333" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>帮助中心</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== 搜索框 ===== */}
        <View style={s.searchBox}>
          <FontAwesome6 name="magnifying-glass" size={16} color="#999" style={{ marginRight: 8 }} />
          <TextInput
            style={s.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="搜索问题关键词..."
            placeholderTextColor="#BBB"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <FontAwesome6 name="circle-xmark" size={16} color="#CCC" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* ===== 侧边分类 ===== */}
        <View style={s.categoryRow}>
          {CATEGORIES.map(cat => (
            <TouchableOpacity
              key={cat.key}
              style={[s.categoryItem, activeCategory === cat.key && { backgroundColor: `${cat.color}18`, borderColor: cat.color }]}
              onPress={() => { setActiveCategory(cat.key); setExpandedIndex(null); }}
            >
              <FontAwesome6 name={cat.icon as any} size={18} color={activeCategory === cat.key ? cat.color : '#999'} />
              <Text style={[s.categoryLabel, activeCategory === cat.key && { color: cat.color, fontWeight: '600' }]}>{cat.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ===== 图文教程区 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>📖 快速入门</Text>
          <View style={s.tutorialCards}>
            <View style={s.tutorialCard}>
              <FontAwesome6 name="circle-play" size={28} color="#5B8FF9" />
              <Text style={s.tutorialTitle}>视频教程</Text>
              <Text style={s.tutorialDesc}>观看 3 分钟入门视频</Text>
            </View>
            <View style={s.tutorialCard}>
              <FontAwesome6 name="file-lines" size={28} color="#10B981" />
              <Text style={s.tutorialTitle}>图文指南</Text>
              <Text style={s.tutorialDesc}>逐步学习核心功能</Text>
            </View>
            <View style={s.tutorialCard}>
              <FontAwesome6 name="users" size={28} color="#F59E0B" />
              <Text style={s.tutorialTitle}>社区问答</Text>
              <Text style={s.tutorialDesc}>查看其他用户经验</Text>
            </View>
          </View>
        </View>

        {/* ===== 常见问题 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>❓ 常见问题</Text>
          {filteredFaqs.length === 0 ? (
            <View style={s.emptyBox}>
              <Text style={s.emptyText}>未找到相关问题</Text>
              <Text style={s.emptyHint}>试试其他关键词</Text>
            </View>
          ) : (
            filteredFaqs.map((faq, i) => (
              <View key={i} style={s.faqItem}>
                <TouchableOpacity
                  style={s.faqHeader}
                  onPress={() => setExpandedIndex(expandedIndex === i ? null : i)}
                >
                  <Text style={s.faqQ}>Q: {faq.q}</Text>
                  <FontAwesome6 name={expandedIndex === i ? 'chevron-up' : 'chevron-down'} size={12} color="#999" />
                </TouchableOpacity>
                {expandedIndex === i && (
                  <View style={s.faqBody}>
                    <Text style={s.faqA}>{faq.a}</Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        {/* ===== 故障自查清单 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>🔍 故障自查清单</Text>
          {[
            { icon: '🔐', title: '登录失效', fix: '清除缓存 → 重新登录 → 如仍失败，重置密码' },
            { icon: '🎙️', title: '录音打不开', fix: '检查网络 → 确认文件未损坏 → 重新录音' },
            { icon: '🤖', title: 'AI 无响应', fix: '检查 API Key → 确认网络 → 切换模型重试' },
            { icon: '📱', title: '页面卡顿', fix: '关闭后台应用 → 清除缓存 → 更新到最新版本' },
          ].map((item, i) => (
            <View key={i} style={s.checkItem}>
              <Text style={s.checkIcon}>{item.icon}</Text>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.checkTitle}>{item.title}</Text>
                <Text style={s.checkFix}>{item.fix}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* ===== 客服入口 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>💬 需要更多帮助？</Text>
          <TouchableOpacity style={[s.contactBtn, { backgroundColor: palette.primary }]}>
            <FontAwesome6 name="headset" size={16} color="#fff" />
            <Text style={s.contactBtnText}>联系在线客服</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.feedbackBtn}>
            <FontAwesome6 name="comment-dots" size={16} color="#666" />
            <Text style={s.feedbackBtnText}>提交反馈问题</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(scale: number) {
  const s = (base: number) => Math.round(base * scale);
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: s(18), fontWeight: 'bold', color: '#333' },
  scroll: { flex: 1 },

  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 16, marginTop: 16,
    backgroundColor: '#FFF', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  searchInput: { flex: 1, fontSize: s(15), paddingVertical: 10, color: '#333' },

  categoryRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    marginHorizontal: 16, marginTop: 14,
  },
  categoryItem: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 10, paddingHorizontal: 14,
    borderRadius: 10, backgroundColor: '#FFF',
    borderWidth: 1, borderColor: '#EEE',
  },
  categoryLabel: { fontSize: s(13), color: '#666' },

  section: {
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16,
    borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  sectionTitle: { fontSize: s(16), fontWeight: '700', color: '#1F2937', marginBottom: 14 },

  tutorialCards: { flexDirection: 'row', gap: 10 },
  tutorialCard: {
    flex: 1, alignItems: 'center',
    backgroundColor: '#F8F9FA', borderRadius: 12, padding: 14,
  },
  tutorialTitle: { fontSize: s(13), fontWeight: '600', color: '#333', marginTop: 8 },
  tutorialDesc: { fontSize: s(11), color: '#999', marginTop: 3 },

  faqItem: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  faqHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14,
  },
  faqQ: { fontSize: s(14), fontWeight: '500', color: '#333', flex: 1, marginRight: 8 },
  faqBody: { paddingBottom: 14, paddingLeft: 4 },
  faqA: { fontSize: s(13), color: '#666', lineHeight: s(20) },

  emptyBox: { alignItems: 'center', paddingVertical: 24 },
  emptyText: { fontSize: s(14), color: '#BBB' },
  emptyHint: { fontSize: s(12), color: '#DDD', marginTop: 4 },

  checkItem: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  checkIcon: { fontSize: s(20), marginTop: 2 },
  checkTitle: { fontSize: s(14), fontWeight: '500', color: '#333' },
  checkFix: { fontSize: s(12), color: '#999', marginTop: 3 },

  contactBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 12, marginBottom: 10,
  },
  contactBtnText: { fontSize: s(15), color: '#fff', fontWeight: '600' },
  feedbackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E0E0E0',
  },
  feedbackBtnText: { fontSize: s(14), color: '#666' },
  });
}
