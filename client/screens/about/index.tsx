import React, { useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';

const GITEE_URL = 'https://gitee.com/Emily_0410/meeting-recording-app';

const UPDATES = [
  { version: 'v1.0.0', date: '2026-06-30', changes: ['初始版本发布', '录音转写核心功能', 'AI 模型设置', '主题换肤系统', '数据备份恢复', '帮助中心'] },
];

export default function AboutScreen() {
  const router = useSafeRouter();
  const { palette } = useSkin();
  const { scale } = useFontSize();

  const s = useMemo(() => makeStyles(scale), [scale]);

  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <FontAwesome6 name="arrow-left" size={18} color="#333" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>关于我们</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== Logo & 产品介绍 ===== */}
        <View style={s.heroSection}>
          <View style={s.logoBox}>
            <Text style={s.logoEmoji}>🧸</Text>
          </View>
          <Text style={s.appName}>StudyMate</Text>
          <Text style={s.appTagline}>智能会议录音助手</Text>
          <Text style={s.appDesc}>
            StudyMate 是一款专为学习和会议场景设计的智能录音转写工具。
            支持实时录音转文字、AI 智能总结、关键词提取、思维导图生成和多语言翻译，
            让每一次会议和学习都高效有序。
          </Text>
        </View>

        {/* ===== 核心功能 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>✨ 核心功能</Text>
          <View style={s.featureGrid}>
            {[
              { icon: 'microphone', label: '实时录音', color: '#EF4444' },
              { icon: 'file-lines', label: 'AI 转写', color: '#5B8FF9' },
              { icon: 'wand-magic-sparkles', label: '智能总结', color: '#F59E0B' },
              { icon: 'language', label: '多语翻译', color: '#10B981' },
              { icon: 'diagram-project', label: '思维导图', color: '#8B5CF6' },
              { icon: 'robot', label: 'AI 对话', color: '#EC4899' },
            ].map((f, i) => (
              <View key={i} style={s.featureItem}>
                <View style={[s.featureIcon, { backgroundColor: `${f.color}18` }]}>
                  <FontAwesome6 name={f.icon as any} size={20} color={f.color} />
                </View>
                <Text style={s.featureLabel}>{f.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ===== 开发团队 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>👩‍💻 开发团队</Text>
          <View style={s.teamCard}>
            <View style={s.teamAvatar}>
              <Text style={s.teamAvatarText}>E</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.teamName}>Emily_0410</Text>
              <Text style={s.teamRole}>全栈开发 · 产品设计</Text>
            </View>
          </View>
        </View>

        {/* ===== 版本信息 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>📦 版本信息</Text>
          <View style={s.versionRow}>
            <Text style={s.versionLabel}>当前版本</Text>
            <Text style={s.versionValue}>v1.0.0</Text>
          </View>
          <View style={s.versionRow}>
            <Text style={s.versionLabel}>发布日期</Text>
            <Text style={s.versionValue}>2026-06-30</Text>
          </View>
          <View style={s.versionRow}>
            <Text style={s.versionLabel}>技术栈</Text>
            <Text style={s.versionValue}>React Native · Expo · Python FastAPI</Text>
          </View>
        </View>

        {/* ===== 更新日志 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>📝 更新日志</Text>
          {UPDATES.map((update, i) => (
            <View key={i} style={s.updateItem}>
              <View style={s.updateHeader}>
                <Text style={[s.updateVersion, { color: palette.primary }]}>{update.version}</Text>
                <Text style={s.updateDate}>{update.date}</Text>
              </View>
              {update.changes.map((change, j) => (
                <Text key={j} style={s.updateChange}>• {change}</Text>
              ))}
            </View>
          ))}
        </View>

        {/* ===== 开源仓库 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>🔗 开源仓库</Text>
          <TouchableOpacity style={s.linkCard} onPress={() => openLink(GITEE_URL)}>
            <FontAwesome6 name="code-branch" size={20} color="#C71D23" />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.linkTitle}>Gitee 仓库</Text>
              <Text style={s.linkUrl} numberOfLines={1}>{GITEE_URL}</Text>
            </View>
            <FontAwesome6 name="arrow-up-right-from-square" size={14} color="#999" />
          </TouchableOpacity>
        </View>

        {/* ===== 协议入口 ===== */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>📄 法律信息</Text>
          <TouchableOpacity style={s.legalItem}>
            <FontAwesome6 name="shield-halved" size={16} color="#666" />
            <Text style={s.legalText}>用户服务协议</Text>
            <FontAwesome6 name="chevron-right" size={12} color="#CCC" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
          <TouchableOpacity style={[s.legalItem, { borderBottomWidth: 0 }]}>
            <FontAwesome6 name="lock" size={16} color="#666" />
            <Text style={s.legalText}>隐私政策</Text>
            <FontAwesome6 name="chevron-right" size={12} color="#CCC" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>

        <View style={s.footer}>
          <Text style={s.footerText}>Made with ❤️ by StudyMate Team</Text>
          <Text style={s.footerCopy}>© 2026 StudyMate. All rights reserved.</Text>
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

  heroSection: {
    alignItems: 'center', paddingVertical: 24, paddingHorizontal: 24,
    marginHorizontal: 16, marginTop: 16,
    backgroundColor: '#FFF', borderRadius: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  logoBox: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#FFF5E6', alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  logoEmoji: { fontSize: s(40) },
  appName: { fontSize: s(24), fontWeight: 'bold', color: '#333' },
  appTagline: { fontSize: s(14), color: '#999', marginTop: 4 },
  appDesc: { fontSize: s(13), color: '#666', textAlign: 'center', lineHeight: s(20), marginTop: 12 },

  section: {
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16,
    borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  sectionTitle: { fontSize: s(16), fontWeight: '700', color: '#1F2937', marginBottom: 14 },

  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featureItem: { alignItems: 'center', width: '30%', flexGrow: 1, maxWidth: '31%' },
  featureIcon: {
    width: 48, height: 48, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  featureLabel: { fontSize: s(12), color: '#666' },

  teamCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8F9FA', borderRadius: 12, padding: 14,
  },
  teamAvatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#6366F1',
    alignItems: 'center', justifyContent: 'center',
  },
  teamAvatarText: { fontSize: s(22), fontWeight: 'bold', color: '#fff' },
  teamName: { fontSize: s(15), fontWeight: '600', color: '#333' },
  teamRole: { fontSize: s(12), color: '#999', marginTop: 2 },

  versionRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  versionLabel: { fontSize: s(14), color: '#666' },
  versionValue: { fontSize: s(14), color: '#333', fontWeight: '500' },

  updateItem: { marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  updateHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  updateVersion: { fontSize: s(15), fontWeight: '700' },
  updateDate: { fontSize: s(12), color: '#999' },
  updateChange: { fontSize: s(13), color: '#666', lineHeight: s(22), paddingLeft: 4 },

  linkCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8F9FA', borderRadius: 12, padding: 14,
  },
  linkTitle: { fontSize: s(14), fontWeight: '600', color: '#333' },
  linkUrl: { fontSize: s(12), color: '#999', marginTop: 3 },

  legalItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  legalText: { fontSize: s(14), color: '#333' },

  footer: { alignItems: 'center', paddingVertical: 20 },
  footerText: { fontSize: s(13), color: '#999' },
  footerCopy: { fontSize: s(11), color: '#CCC', marginTop: 4 },
});}
