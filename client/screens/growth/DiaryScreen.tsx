/**
 * 日记导入页面
 * 记录每日心情 · 碎碎念 · 照片记忆
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { DiaryStorage, DiaryEntry } from '@/utils/diaryStorage';
import dayjs from 'dayjs';

const MOODS = [
  { emoji: '😄', label: '开心', color: '#FFD93D' },
  { emoji: '😊', label: '愉快', color: '#6BCB77' },
  { emoji: '😐', label: '平静', color: '#A0A4A8' },
  { emoji: '😢', label: '难过', color: '#4D96FF' },
  { emoji: '😤', label: '烦躁', color: '#FF6B6B' },
];

export default function DiaryScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const today = dayjs().format('YYYY-MM-DD');
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [selectedMood, setSelectedMood] = useState('');

  useEffect(() => {
    loadEntries();
  }, []);

  const loadEntries = async () => {
    try {
      const all = await DiaryStorage.getAll();
      // 按日期倒序
      all.sort(
        (a, b) =>
          new Date(b.createdAt || b.date).getTime() -
          new Date(a.createdAt || a.date).getTime()
      );
      setEntries(all.slice(0, 30)); // 最近30条
    } catch {
      setEntries([]);
    }
  };

  const handleSave = async () => {
    if (!newContent.trim()) {
      Alert.alert('提示', '请输入日记内容');
      return;
    }
    try {
      await DiaryStorage.save({
        date: today,
        content: newContent.trim(),
        mood: selectedMood,
        createdAt: new Date().toISOString(),
      } as any);
      setNewContent('');
      setSelectedMood('');
      setShowEditor(false);
      await loadEntries();
      Alert.alert('保存成功', '日记已记录 ✨');
    } catch {
      Alert.alert('错误', '保存失败，请重试');
    }
  };

  const handleDelete = async (entry: DiaryEntry) => {
    Alert.alert('删除确认', '确定要删除这条日记吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          if (entry.id) {
            await DiaryStorage.deleteById(entry.id);
          }
          await loadEntries();
        },
      },
    ]);
  };

  const todayEntry = entries.find((e) => e.date === today);

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>日记</ThemedText>
          <TouchableOpacity
            style={styles.writeBtn}
            onPress={() => setShowEditor(!showEditor)}
          >
            <FontAwesome6
              name={showEditor ? 'xmark' : 'pen'}
              size={18}
              color={theme.primary}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 今日日记快捷入口 */}
        <View style={[styles.todayCard, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.todayHeader}>
            <ThemedText style={styles.todayDate}>
              {dayjs().format('YYYY年MM月DD日')}
            </ThemedText>
            <ThemedText style={styles.todayWeekday}>
              {dayjs().format('dddd')}
            </ThemedText>
          </View>

          {todayEntry ? (
            <View style={styles.todayEntry}>
              {todayEntry.mood && (
                <View style={styles.moodTag}>
                  <ThemedText style={styles.moodEmoji}>
                    {MOODS.find((m) => m.label === todayEntry.mood)?.emoji || '📝'}
                  </ThemedText>
                  <ThemedText style={styles.moodLabel}>{todayEntry.mood}</ThemedText>
                </View>
              )}
              <ThemedText style={styles.todayContent} numberOfLines={3}>
                {todayEntry.content}
              </ThemedText>
              <TouchableOpacity
                style={styles.deleteTodayBtn}
                onPress={() => handleDelete(todayEntry)}
              >
                <ThemedText style={styles.deleteTodayText}>删除</ThemedText>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addTodayBtn}
              onPress={() => setShowEditor(true)}
            >
              <FontAwesome6 name="plus-circle" size={20} color="#D4A574" />
              <ThemedText style={styles.addTodayText}>
                记录今天的心情和想法...
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>

        {/* 编辑器 */}
        {showEditor && (
          <View style={[styles.editorCard, { backgroundColor: theme.cardBackground }]}>
            {/* 心情选择 */}
            <View style={styles.moodSelector}>
              <ThemedText style={styles.editorLabel}>今天心情如何？</ThemedText>
              <View style={styles.moodRow}>
                {MOODS.map((mood) => (
                  <TouchableOpacity
                    key={mood.label}
                    style={[
                      styles.moodOption,
                      selectedMood === mood.label && {
                        backgroundColor: mood.color + '25',
                        borderColor: mood.color,
                      },
                    ]}
                    onPress={() =>
                      setSelectedMood(
                        selectedMood === mood.label ? '' : mood.label
                      )
                    }
                  >
                    <ThemedText style={styles.moodEmoji}>{mood.emoji}</ThemedText>
                    <ThemedText style={styles.moodLabel}>{mood.label}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 内容输入 */}
            <TextInput
              style={[
                styles.editorInput,
                { color: theme.text, backgroundColor: theme.background },
              ]}
              placeholder="写下今天的想法..."
              placeholderTextColor="#aaa"
              multiline
              numberOfLines={5}
              value={newContent}
              onChangeText={setNewContent}
              textAlignVertical="top"
            />

            <View style={styles.editorActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setShowEditor(false);
                  setNewContent('');
                  setSelectedMood('');
                }}
              >
                <ThemedText style={styles.cancelText}>取消</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <ThemedText style={styles.saveText}>保存日记</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 历史日记列表 */}
        <View style={styles.historySection}>
          <ThemedText style={styles.sectionTitle}>历史日记</ThemedText>

          {entries.length === 0 ? (
            <View style={styles.emptyState}>
              <FontAwesome6 name="book" size={40} color="#ddd" />
              <ThemedText style={styles.emptyText}>还没有日记记录</ThemedText>
              <ThemedText style={styles.emptyHint}>
                开始记录你的第一个日记吧
              </ThemedText>
            </View>
          ) : (
            entries.map((entry, index) => {
              if (entry.date === today && todayEntry) return null; // 今日已显示
              return (
                <View
                  key={entry.id || index}
                  style={[styles.historyItem, { backgroundColor: theme.cardBackground }]}
                >
                  <View style={styles.historyHeader}>
                    <View style={styles.historyDateRow}>
                      <View style={styles.historyDot} />
                      <ThemedText style={styles.historyDate}>
                        {dayjs(entry.date).format('MM月DD日')}
                      </ThemedText>
                      {entry.mood && (
                        <ThemedText style={styles.historyMood}>
                          {MOODS.find((m) => m.label === entry.mood)?.emoji}
                        </ThemedText>
                      )}
                    </View>
                    <TouchableOpacity onPress={() => handleDelete(entry)}>
                      <FontAwesome6 name="trash-can" size={12} color="#ccc" />
                    </TouchableOpacity>
                  </View>
                  <ThemedText style={styles.historyContent} numberOfLines={2}>
                    {entry.content}
                  </ThemedText>
                </View>
              );
            })
          )}
        </View>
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
    justifyContent: 'space-between',
  },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  writeBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.04)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ===== 今日卡片 =====
  todayCard: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 20,
    marginTop: 8,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  todayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 14,
  },
  todayDate: { fontSize: 18, fontWeight: '700' },
  todayWeekday: { fontSize: 13, opacity: 0.4 },
  todayEntry: {},
  moodTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    alignSelf: 'flex-start',
  },
  moodEmoji: { fontSize: 18 },
  moodLabel: { fontSize: 13, fontWeight: '600' },
  todayContent: { fontSize: 15, lineHeight: 24, opacity: 0.8, marginBottom: 10 },
  deleteTodayBtn: { alignSelf: 'flex-end' },
  deleteTodayText: { fontSize: 12, color: '#E74C3C', opacity: 0.6 },
  addTodayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#FFF8F0',
    borderWidth: 1,
    borderColor: '#F0D9BE',
    borderStyle: 'dashed',
  },
  addTodayText: { fontSize: 14, color: '#C4A078' },

  // ===== 编辑器 =====
  editorCard: {
    marginHorizontal: 16,
    padding: 18,
    borderRadius: 20,
    marginBottom: 16,
  },
  editorLabel: { fontSize: 14, fontWeight: '600', marginBottom: 10 },
  moodSelector: { marginBottom: 14 },
  moodRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  moodOption: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 4,
  },
  editorInput: {
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    lineHeight: 24,
    minHeight: 120,
    marginBottom: 14,
  },
  editorActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  cancelText: { fontSize: 14, fontWeight: '600', opacity: 0.5 },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#D4A574',
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  // ===== 历史 =====
  historySection: { paddingHorizontal: 16, marginTop: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: { fontSize: 15, fontWeight: '600', opacity: 0.4 },
  emptyHint: { fontSize: 13, opacity: 0.3 },

  historyItem: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyDateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D4A574',
  },
  historyDate: { fontSize: 14, fontWeight: '600' },
  historyMood: { fontSize: 16 },
  historyContent: { fontSize: 14, lineHeight: 22, opacity: 0.7 },
});
