import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin } from '@/contexts/SkinContext';

const GITEE_URL = 'https://gitee.com/Emily_0410/meeting-recording-app';

const UPDATES = [
  { version: 'v1.0.0', date: '2026-06-30', changes: ['初始版本发布', '录音转写核心功能', 'AI 模型设置', '主题换肤系统', '数据备份恢复', '帮助中心'] },
];

export default function AboutScreen() {
  const router = useSafeRouter();
  const { palette } = useSkin();

  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <FontAwesome6 name="arrow-left" size={18} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>关于我们</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* ===== Logo & 产品介绍 ===== */}
        <View style={styles.heroSection}>
          <View style={styles.logoBox}>
            <Text style={styles.logoEmoji}>🧸</Text>
          </View>
          <Text style={styles.appName}>StudyMate</Text>
          <Text style={styles.appTagline}>智能会议录音助手</Text>
          <Text style={styles.appDesc}>
            StudyMate 是一款专为学习和会议场景设计的智能录音转写工具。
            支持实时录音转文字、AI 智能总结、关键词提取、思维导图生成和多语言翻译，
            让每一次会议和学习都高效有序。
          </Text>
        </View>

        {/* ===== 核心功能 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>✨ 核心功能</Text>
          <View style={styles.featureGrid}>
            {[
              { icon: 'microphone', label: '实时录音', color: '#EF4444' },
              { icon: 'file-lines', label: 'AI 转写', color: '#5B8FF9' },
              { icon: 'wand-magic-sparkles', label: '智能总结', color: '#F59E0B' },
              { icon: 'language', label: '多语翻译', color: '#10B981' },
              { icon: 'diagram-project', label: '思维导图', color: '#8B5CF6' },
              { icon: 'robot', label: 'AI 对话', color: '#EC4899' },
            ].map((f, i) => (
              <View key={i} style={styles.featureItem}>
                <View style={[styles.featureIcon, { backgroundColor: `${f.color}18` }]}>
                  <FontAwesome6 name={f.icon as any} size={20} color={f.color} />
                </View>
                <Text style={styles.featureLabel}>{f.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ===== 开发团队 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👩‍💻 开发团队</Text>
          <View style={styles.teamCard}>
            <View style={styles.teamAvatar}>
              <Text style={styles.teamAvatarText}>E</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.teamName}>Emily_0410</Text>
              <Text style={styles.teamRole}>全栈开发 · 产品设计</Text>
            </View>
          </View>
        </View>

        {/* ===== 版本信息 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📦 版本信息</Text>
          <View style={styles.versionRow}>
            <Text style={styles.versionLabel}>当前版本</Text>
            <Text style={styles.versionValue}>v1.0.0</Text>
          </View>
          <View style={styles.versionRow}>
            <Text style={styles.versionLabel}>发布日期</Text>
            <Text style={styles.versionValue}>2026-06-30</Text>
          </View>
          <View style={styles.versionRow}>
            <Text style={styles.versionLabel}>技术栈</Text>
            <Text style={styles.versionValue}>React Native · Expo · Python FastAPI</Text>
          </View>
        </View>

        {/* ===== 更新日志 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📝 更新日志</Text>
          {UPDATES.map((update, i) => (
            <View key={i} style={styles.updateItem}>
              <View style={styles.updateHeader}>
                <Text style={[styles.updateVersion, { color: palette.primary }]}>{update.version}</Text>
                <Text style={styles.updateDate}>{update.date}</Text>
              </View>
              {update.changes.map((change, j) => (
                <Text key={j} style={styles.updateChange}>• {change}</Text>
              ))}
            </View>
          ))}
        </View>

        {/* ===== 开源仓库 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔗 开源仓库</Text>
          <TouchableOpacity style={styles.linkCard} onPress={() => openLink(GITEE_URL)}>
            <FontAwesome6 name="code-branch" size={20} color="#C71D23" />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.linkTitle}>Gitee 仓库</Text>
              <Text style={styles.linkUrl} numberOfLines={1}>{GITEE_URL}</Text>
            </View>
            <FontAwesome6 name="arrow-up-right-from-square" size={14} color="#999" />
          </TouchableOpacity>
        </View>

        {/* ===== 协议入口 ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📄 法律信息</Text>
          <TouchableOpacity style={styles.legalItem}>
            <FontAwesome6 name="shield-halved" size={16} color="#666" />
            <Text style={styles.legalText}>用户服务协议</Text>
            <FontAwesome6 name="chevron-right" size={12} color="#CCC" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.legalItem, { borderBottomWidth: 0 }]}>
            <FontAwesome6 name="lock" size={16} color="#666" />
            <Text style={styles.legalText}>隐私政策</Text>
            <FontAwesome6 name="chevron-right" size={12} color="#CCC" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Made with ❤️ by StudyMate Team</Text>
          <Text style={styles.footerCopy}>© 2026 StudyMate. All rights reserved.</Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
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
  logoEmoji: { fontSize: 40 },
  appName: { fontSize: 24, fontWeight: 'bold', color: '#333' },
  appTagline: { fontSize: 14, color: '#999', marginTop: 4 },
  appDesc: { fontSize: 13, color: '#666', textAlign: 'center', lineHeight: 20, marginTop: 12 },

  section: {
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16,
    borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 14 },

  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featureItem: { alignItems: 'center', width: '30%', flexGrow: 1, maxWidth: '31%' },
  featureIcon: {
    width: 48, height: 48, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  featureLabel: { fontSize: 12, color: '#666' },

  teamCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8F9FA', borderRadius: 12, padding: 14,
  },
  teamAvatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#6366F1',
    alignItems: 'center', justifyContent: 'center',
  },
  teamAvatarText: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  teamName: { fontSize: 15, fontWeight: '600', color: '#333' },
  teamRole: { fontSize: 12, color: '#999', marginTop: 2 },

  versionRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  versionLabel: { fontSize: 14, color: '#666' },
  versionValue: { fontSize: 14, color: '#333', fontWeight: '500' },

  updateItem: { marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  updateHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  updateVersion: { fontSize: 15, fontWeight: '700' },
  updateDate: { fontSize: 12, color: '#999' },
  updateChange: { fontSize: 13, color: '#666', lineHeight: 22, paddingLeft: 4 },

  linkCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8F9FA', borderRadius: 12, padding: 14,
  },
  linkTitle: { fontSize: 14, fontWeight: '600', color: '#333' },
  linkUrl: { fontSize: 12, color: '#999', marginTop: 3 },

  legalItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  legalText: { fontSize: 14, color: '#333' },

  footer: { alignItems: 'center', paddingVertical: 20 },
  footerText: { fontSize: 13, color: '#999' },
  footerCopy: { fontSize: 11, color: '#CCC', marginTop: 4 },
});
