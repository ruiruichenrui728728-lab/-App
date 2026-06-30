/**
 * 习惯追踪页面 - 全新改造版
 * 流程：统一导入目标+习惯 → 每日打卡记录（含文字描述）→ 选择周期 → AI分析
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { HabitGoal, HabitRecord, HabitEvaluation, CYCLE_OPTIONS, HabitCheckInNote } from '@/types/studyTask';
import { GoalStorage, RecordStorage, EvaluationStorage } from '@/utils/habitGoalStorage';
import dayjs from 'dayjs';

const { width: SW } = Dimensions.get('window');
const API_BASE = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

const CATEGORY_OPTIONS = [
  { key: 'study', label: '学习', icon: 'book', color: '#D4A574' },
  { key: 'health', label: '健康', icon: 'heart-pulse', color: '#27AE60' },
  { key: 'life', label: '生活', icon: 'house', color: '#6C5CE7' },
  { key: 'work', label: '工作', icon: 'briefcase', color: '#E67E22' },
  { key: 'hobby', label: '爱好', icon: 'palette', color: '#E8789A' },
  { key: 'social', label: '社交', icon: 'users', color: '#3498DB' },
];

const GOAL_COLORS = ['#D4A574', '#4A90D9', '#9B59B6', '#27AE60', '#E8789A', '#E67E22', '#6C5CE7', '#3498DB'];

const HABIT_ICONS: Record<string, string> = {
  '阅读': 'book-open', '背单词': 'language', '运动': 'person-running',
  '早起': 'sun', '早睡': 'moon', '日记': 'pen', '冥想': 'spa',
  '复习': 'brain', '做题': 'square-check', '跑步': 'person-running',
  '健身': 'dumbbell', '喝水': 'glass-water', '吃早餐': 'utensils',
  '读书': 'book-open', '锻炼': 'dumbbell', '写作': 'pen-fancy',
  '瑜伽': 'person-walking', '编程': 'code', '画画': 'palette',
  '练琴': 'music', '游泳': 'person-swimming',
};

const MOOD_OPTIONS = [
  { key: 'great' as const, emoji: '😄', label: '很棒' },
  { key: 'good' as const, emoji: '🙂', label: '不错' },
  { key: 'ok' as const, emoji: '😐', label: '一般' },
  { key: 'bad' as const, emoji: '😞', label: '不佳' },
];

function getIconForName(name: string): string {
  for (const [k, v] of Object.entries(HABIT_ICONS)) {
    if (name.includes(k)) return v;
  }
  return 'circle-check';
}

export default function HabitTrackerScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // 目标
  const [goals, setGoals] = useState<HabitGoal[]>([]);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);

  // 习惯记录
  const [records, setRecords] = useState<HabitRecord[]>([]);

  // AI 评判
  const [evaluation, setEvaluation] = useState<HabitEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // 视图模式
  const [viewMode, setViewMode] = useState<'goals' | 'habits' | 'eval'>('goals');

  // ===== 统一导入弹窗 =====
  const [showImportModal, setShowImportModal] = useState(false);
  const [importGoalTitle, setImportGoalTitle] = useState('');
  const [importGoalDesc, setImportGoalDesc] = useState('');
  const [importGoalCategory, setImportGoalCategory] = useState('study');
  const [importHabits, setImportHabits] = useState<Array<{ name: string; targetDays: string }>>([
    { name: '', targetDays: '21' },
  ]);
  const [importStep, setImportStep] = useState<'goal' | 'habits'>('goal');

  // ===== 打卡备注弹窗 =====
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkInRecordId, setCheckInRecordId] = useState<string | null>(null);
  const [checkInNote, setCheckInNote] = useState('');
  const [checkInMood, setCheckInMood] = useState<HabitCheckInNote['mood']>('ok');

  // ===== 查看备注弹窗 =====
  const [showNoteHistory, setShowNoteHistory] = useState(false);
  const [noteHistoryRecordId, setNoteHistoryRecordId] = useState<string | null>(null);
  const [noteHistoryList, setNoteHistoryList] = useState<HabitCheckInNote[]>([]);

  const selectedGoal = goals.find((g) => g.id === selectedGoalId);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const allGoals = await GoalStorage.getAll();
    setGoals(allGoals);
    if (allGoals.length > 0 && !selectedGoalId) {
      setSelectedGoalId(allGoals[0].id);
    }
    const allRecords = await RecordStorage.getAll();
    setRecords(allRecords);
  };

  const filteredRecords = selectedGoalId
    ? records.filter((r) => r.goalId === selectedGoalId)
    : records;

  // ==================== 统一导入 ====================
  const handleStartImport = () => {
    setImportGoalTitle('');
    setImportGoalDesc('');
    setImportGoalCategory('study');
    setImportHabits([{ name: '', targetDays: '21' }]);
    setImportStep('goal');
    setShowImportModal(true);
  };

  const handleImportAddHabitRow = () => {
    setImportHabits((prev) => [...prev, { name: '', targetDays: '21' }]);
  };

  const handleImportRemoveHabitRow = (index: number) => {
    setImportHabits((prev) => prev.filter((_, i) => i !== index));
  };

  const handleImportHabitChange = (index: number, field: 'name' | 'targetDays', value: string) => {
    setImportHabits((prev) =>
      prev.map((h, i) => (i === index ? { ...h, [field]: value } : h))
    );
  };

  const handleImportSubmit = async () => {
    if (importStep === 'goal') {
      if (!importGoalTitle.trim()) {
        Alert.alert('提示', '请输入目标名称');
        return;
      }
      setImportStep('habits');
      return;
    }

    // 创建目标
    const goal = await GoalStorage.addGoal({
      title: importGoalTitle.trim(),
      description: importGoalDesc.trim(),
      category: importGoalCategory,
      color: GOAL_COLORS[Math.floor(Math.random() * GOAL_COLORS.length)],
    });

    // 批量创建习惯
    const validHabits = importHabits.filter((h) => h.name.trim());
    const newRecords: HabitRecord[] = [];
    for (const h of validHabits) {
      const record = await RecordStorage.addRecord({
        goalId: goal.id,
        name: h.name.trim(),
        icon: getIconForName(h.name.trim()),
        color: goal.color,
        category: goal.category,
        targetDays: parseInt(h.targetDays) || 21,
        cycleType: h.targetDays as HabitRecord['cycleType'],
      });
      newRecords.push(record);
    }

    setGoals((prev) => [...prev, goal]);
    setRecords((prev) => [...prev, ...newRecords]);
    setSelectedGoalId(goal.id);
    setShowImportModal(false);
    setViewMode('habits');
  };

  // ==================== 习惯打卡（含备注） ====================
  const handleToggleHabit = async (id: string) => {
    const record = records.find((r) => r.id === id);
    const today = dayjs().format('YYYY-MM-DD');
    const isCheckedToday = record?.completedDates.includes(today);

    if (isCheckedToday) {
      // 取消打卡
      await RecordStorage.toggleCheckIn(id);
      setRecords((prev) =>
        prev.map((r) => (r.id === id ? {
          ...r,
          completedDates: r.completedDates.filter((d) => d !== today),
        } : r))
      );
    } else {
      // 打开打卡备注弹窗
      setCheckInRecordId(id);
      setCheckInNote('');
      setCheckInMood('ok');
      // 尝试加载已有备注
      const existing = await RecordStorage.getCheckInNote(id, today);
      if (existing) {
        setCheckInNote(existing.note);
        setCheckInMood(existing.mood || 'ok');
      }
      setShowCheckInModal(true);
    }
  };

  const handleCheckInSubmit = async () => {
    if (!checkInRecordId) return;
    const today = dayjs().format('YYYY-MM-DD');

    // 先打卡
    await RecordStorage.toggleCheckIn(checkInRecordId);

    // 保存备注
    if (checkInNote.trim()) {
      await RecordStorage.saveCheckInNote(checkInRecordId, today, checkInNote.trim(), checkInMood);
    }

    // 更新状态
    setRecords((prev) =>
      prev.map((r) => (r.id === checkInRecordId ? {
        ...r,
        completedDates: r.completedDates.includes(today)
          ? r.completedDates
          : [...r.completedDates, today],
        checkInNotes: r.checkInNotes.some((n) => n.date === today)
          ? r.checkInNotes.map((n) => n.date === today
            ? { date: today, note: checkInNote.trim(), mood: checkInMood, updatedAt: new Date().toISOString() }
            : n)
          : checkInNote.trim()
            ? [...r.checkInNotes, { date: today, note: checkInNote.trim(), mood: checkInMood, updatedAt: new Date().toISOString() }]
            : r.checkInNotes,
      } : r))
    );

    setShowCheckInModal(false);
    setCheckInRecordId(null);
  };

  const handleCancelCheckIn = () => {
    setShowCheckInModal(false);
    setCheckInRecordId(null);
  };

  // 查看历史备注
  const handleViewNotes = async (recordId: string) => {
    const notes = await RecordStorage.getAllCheckInNotes(recordId);
    setNoteHistoryList(notes);
    setNoteHistoryRecordId(recordId);
    setShowNoteHistory(true);
  };

  // ==================== 习惯删除 ====================
  const handleDeleteHabit = (id: string) => {
    Alert.alert('删除习惯', '确定要删除这个习惯吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          await RecordStorage.deleteRecord(id);
          setRecords((prev) => prev.filter((r) => r.id !== id));
        },
      },
    ]);
  };

  // ==================== 目标操作 ====================
  const handleDeleteGoal = (id: string) => {
    Alert.alert('删除目标', '确定要删除这个目标及其所有习惯记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          await GoalStorage.deleteGoal(id);
          const newGoals = goals.filter((g) => g.id !== id);
          setGoals(newGoals);
          if (selectedGoalId === id) {
            setSelectedGoalId(newGoals[0]?.id || null);
            setViewMode('goals');
          }
          await loadData();
        },
      },
    ]);
  };

  // ==================== AI 评判 ====================
  const handleEvaluate = async () => {
    if (!selectedGoalId) {
      Alert.alert('提示', '请先选择一个目标');
      return;
    }
    setEvaluating(true);
    setViewMode('eval');

    try {
      const goal = goals.find((g) => g.id === selectedGoalId);
      const habitRecords = records.filter((r) => r.goalId === selectedGoalId);

      const habitData = await Promise.all(
        habitRecords.map(async (r) => ({
          name: r.name,
          targetDays: r.targetDays,
          completedDays: r.completedDates.length,
          completedDates: r.completedDates,
          consecutiveDays: await RecordStorage.getConsecutiveDays(r.id),
          cycleType: r.cycleType,
          notes: r.checkInNotes.slice(-14).map((n) => ({
            date: n.date,
            note: n.note,
            mood: n.mood,
          })),
        }))
      );

      const response = await fetch(`${API_BASE}/api/v1/habit/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: {
            title: goal?.title || '',
            description: goal?.description || '',
            category: goal?.category || '',
          },
          habits: habitData,
        }),
      });

      if (response.ok) {
        const result: HabitEvaluation = await response.json();
        setEvaluation(result);
        if (selectedGoalId) {
          await EvaluationStorage.save(selectedGoalId, result);
        }
      } else {
        const mock = generateMockEvaluation(goal, habitData);
        setEvaluation(mock);
        if (selectedGoalId) {
          await EvaluationStorage.save(selectedGoalId, mock);
        }
      }
    } catch {
      const goal = goals.find((g) => g.id === selectedGoalId);
      const habitData = await Promise.all(
        filteredRecords.map(async (r) => ({
          name: r.name,
          targetDays: r.targetDays,
          completedDays: r.completedDates.length,
          completedDates: r.completedDates,
          consecutiveDays: await RecordStorage.getConsecutiveDays(r.id),
          cycleType: r.cycleType,
          notes: r.checkInNotes.slice(-14).map((n) => ({
            date: n.date,
            note: n.note,
            mood: n.mood,
          })),
        }))
      );
      const mock = generateMockEvaluation(goal, habitData);
      setEvaluation(mock);
      if (selectedGoalId) {
        await EvaluationStorage.save(selectedGoalId, mock);
      }
    } finally {
      setEvaluating(false);
    }
  };

  // ==================== 计算 ====================
  const totalDoneToday = filteredRecords.filter((r) =>
    r.completedDates.includes(dayjs().format('YYYY-MM-DD'))
  ).length;
  const totalHabits = filteredRecords.length;
  const todayPercent = totalHabits > 0 ? Math.round((totalDoneToday / totalHabits) * 100) : 0;

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* ===== 头部 ===== */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </TouchableOpacity>
          <ThemedText style={styles.title}>习惯追踪</ThemedText>
        </View>
        <ThemedText style={styles.subtitle}>
          统一导入 → 每日记录 → AI分析
        </ThemedText>
      </View>

      {/* ===== 视图切换 Tab ===== */}
      <View style={[styles.tabRow, { backgroundColor: theme.cardBackground }]}>
        {(['goals', 'habits', 'eval'] as const).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.tab, viewMode === m && styles.tabActive]}
            onPress={() => setViewMode(m)}
          >
            <FontAwesome6
              name={m === 'goals' ? 'bullseye' : m === 'habits' ? 'list-check' : 'robot'}
              size={13}
              color={viewMode === m ? '#fff' : theme.text + '88'}
              solid
            />
            <ThemedText style={[styles.tabText, viewMode === m && styles.tabTextActive]}>
              {m === 'goals' ? '目标' : m === 'habits' ? '打卡记录' : 'AI分析'}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ========== 目标视图 ========== */}
        {viewMode === 'goals' && (
          <>
            {/* 统一导入按钮 */}
            <TouchableOpacity
              style={[styles.importBtn, { backgroundColor: '#6C5CE7' }]}
              onPress={handleStartImport}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="file-import" size={18} color="#fff" solid />
              <ThemedText style={styles.importBtnText}>全部一起导入</ThemedText>
            </TouchableOpacity>
            <ThemedText style={styles.importHint}>
              一次性设定目标 + 多个习惯，选择周期，开始追踪
            </ThemedText>

            {goals.length === 0 ? (
              <View style={styles.emptyState}>
                <FontAwesome6 name="bullseye" size={48} color="#ccc" />
                <ThemedText style={styles.emptyTitle}>还没有目标</ThemedText>
                <ThemedText style={styles.emptyHint}>
                  点击「全部一起导入」按钮，一次性设定你的目标和想养成的习惯
                </ThemedText>
              </View>
            ) : (
              goals.map((goal) => {
                const goalRecords = records.filter((r) => r.goalId === goal.id);
                const doneToday = goalRecords.filter((r) =>
                  r.completedDates.includes(dayjs().format('YYYY-MM-DD'))
                ).length;
                const totalNotes = goalRecords.reduce((sum, r) => sum + r.checkInNotes.length, 0);
                return (
                  <TouchableOpacity
                    key={goal.id}
                    style={[
                      styles.goalCard,
                      { backgroundColor: theme.cardBackground },
                      selectedGoalId === goal.id && styles.goalCardSelected,
                    ]}
                    onPress={() => {
                      setSelectedGoalId(goal.id);
                      setViewMode('habits');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.goalCardTop}>
                      <View style={[styles.goalCatBadge, { backgroundColor: goal.color + '20' }]}>
                        <FontAwesome6
                          name={(CATEGORY_OPTIONS.find((c) => c.key === goal.category)?.icon || 'circle') as any}
                          size={12}
                          color={goal.color}
                          solid
                        />
                        <ThemedText style={[styles.goalCatText, { color: goal.color }]}>
                          {CATEGORY_OPTIONS.find((c) => c.key === goal.category)?.label}
                        </ThemedText>
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteGoal(goal.id)}>
                        <FontAwesome6 name="trash-can" size={14} color="#ccc" />
                      </TouchableOpacity>
                    </View>

                    <ThemedText style={styles.goalTitle}>{goal.title}</ThemedText>
                    {goal.description ? (
                      <ThemedText style={styles.goalDesc} numberOfLines={2}>
                        {goal.description}
                      </ThemedText>
                    ) : null}

                    <View style={styles.goalStats}>
                      <View style={styles.goalStat}>
                        <ThemedText style={[styles.goalStatNum, { color: goal.color }]}>
                          {goalRecords.length}
                        </ThemedText>
                        <ThemedText style={styles.goalStatLabel}>习惯</ThemedText>
                      </View>
                      <View style={styles.goalStat}>
                        <ThemedText style={[styles.goalStatNum, { color: '#27AE60' }]}>
                          {doneToday}/{goalRecords.length}
                        </ThemedText>
                        <ThemedText style={styles.goalStatLabel}>今日</ThemedText>
                      </View>
                      <View style={styles.goalStat}>
                        <ThemedText style={[styles.goalStatNum, { color: '#6C5CE7' }]}>
                          {totalNotes}
                        </ThemedText>
                        <ThemedText style={styles.goalStatLabel}>记录</ThemedText>
                      </View>
                      <View style={styles.goalStat}>
                        <ThemedText style={[styles.goalStatNum, { color: '#E67E22' }]}>
                          {goal.status === 'active' ? '进行中' : goal.status === 'completed' ? '✓' : '已放弃'}
                        </ThemedText>
                        <ThemedText style={styles.goalStatLabel}>状态</ThemedText>
                      </View>
                    </View>

                    {goalRecords.length > 0 && (
                      <View style={styles.goalMiniBars}>
                        {goalRecords.map((r) => (
                          <View key={r.id} style={styles.goalMiniBarWrap}>
                            <View style={[styles.goalMiniDot, {
                              backgroundColor: r.completedDates.includes(dayjs().format('YYYY-MM-DD'))
                                ? goal.color : '#eee',
                            }]} />
                          </View>
                        ))}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}

        {/* ========== 打卡记录视图 ========== */}
        {viewMode === 'habits' && (
          <>
            {/* 目标信息条 */}
            {selectedGoal && (
              <View style={[styles.goalInfoBar, { backgroundColor: selectedGoal.color + '15', borderLeftColor: selectedGoal.color }]}>
                <View style={{ flex: 1 }}>
                  <ThemedText style={[styles.goalInfoTitle, { color: selectedGoal.color }]}>
                    🎯 {selectedGoal.title}
                  </ThemedText>
                  <ThemedText style={styles.goalInfoDesc}>
                    {filteredRecords.length} 个习惯 · 今日完成 {totalDoneToday}/{totalHabits}
                  </ThemedText>
                </View>
                <TouchableOpacity onPress={() => setViewMode('goals')}>
                  <ThemedText style={[styles.switchGoalText, { color: selectedGoal.color }]}>
                    切换目标
                  </ThemedText>
                </TouchableOpacity>
              </View>
            )}

            {/* 今日进度概览 */}
            <View style={[styles.todayCard, { backgroundColor: theme.cardBackground }]}>
              <View style={styles.todayRow}>
                <View style={styles.todayCircle}>
                  <ThemedText style={[styles.todayPercent, { color: selectedGoal?.color || '#D4A574' }]}>
                    {todayPercent}%
                  </ThemedText>
                  <ThemedText style={styles.todaySub}>今日完成</ThemedText>
                </View>
                <View style={styles.todayRight}>
                  <ThemedText style={styles.todayTitle}>今日习惯进度</ThemedText>
                  <ThemedText style={styles.todayHint}>
                    {todayPercent >= 80 ? '太棒了！继续保持 🔥'
                      : todayPercent >= 50 ? '加油！已经过半了 💪'
                        : '新的一天，从习惯开始 ✨'}
                  </ThemedText>
                  <View style={styles.todayBarBg}>
                    <View style={[styles.todayBarFill, {
                      width: `${todayPercent}%`,
                      backgroundColor: selectedGoal?.color || '#D4A574',
                    }]} />
                  </View>
                </View>
              </View>
            </View>

            {/* 添加习惯按钮 */}
            <TouchableOpacity
              style={[styles.addHabitBtn, { backgroundColor: theme.cardBackground }]}
              onPress={handleStartImport}
            >
              <FontAwesome6 name="plus-circle" size={18} color={selectedGoal?.color || theme.primary} />
              <ThemedText style={[styles.addHabitText, { color: selectedGoal?.color || theme.primary }]}>
                导入更多习惯到当前目标
              </ThemedText>
            </TouchableOpacity>

            {/* 习惯列表 */}
            {filteredRecords.length === 0 ? (
              <View style={styles.emptyState}>
                <FontAwesome6 name="list-check" size={40} color="#ccc" />
                <ThemedText style={styles.emptyTitle}>还没有习惯记录</ThemedText>
                <ThemedText style={styles.emptyHint}>
                  点击「全部一起导入」来为目标添加每日习惯
                </ThemedText>
              </View>
            ) : (
              filteredRecords.map((record) => {
                const checkedToday = record.completedDates.includes(dayjs().format('YYYY-MM-DD'));
                const progressPercent = Math.min(100, Math.round(
                  (record.completedDates.length / record.targetDays) * 100
                ));
                const todayNote = record.checkInNotes.find(
                  (n) => n.date === dayjs().format('YYYY-MM-DD')
                );
                const cycleLabel = CYCLE_OPTIONS.find((c) => c.value === record.cycleType)?.label || '21天';
                return (
                  <View
                    key={record.id}
                    style={[styles.habitItem, { backgroundColor: theme.cardBackground }, checkedToday && styles.habitDone]}
                  >
                    {/* 打卡按钮 */}
                    <TouchableOpacity
                      style={[styles.habitCheck, { borderColor: record.color }, checkedToday && { backgroundColor: record.color }]}
                      onPress={() => handleToggleHabit(record.id)}
                    >
                      {checkedToday && <FontAwesome6 name="check" size={12} color="#fff" solid />}
                    </TouchableOpacity>

                    <View style={[styles.habitIcon, { backgroundColor: record.color + '15' }]}>
                      <FontAwesome6 name={record.icon as any} size={18} color={record.color} solid />
                    </View>

                    <View style={styles.habitInfo}>
                      <View style={styles.habitNameRow}>
                        <ThemedText style={styles.habitName}>{record.name}</ThemedText>
                        <View style={[styles.cycleBadge, { backgroundColor: record.color + '20' }]}>
                          <ThemedText style={[styles.cycleBadgeText, { color: record.color }]}>
                            {cycleLabel}
                          </ThemedText>
                        </View>
                      </View>
                      <View style={styles.habitMeta}>
                        <ThemedText style={styles.habitDays}>
                          {record.completedDates.length}/{record.targetDays} 天
                        </ThemedText>
                        {todayNote && (
                          <View style={styles.noteIndicator}>
                            <FontAwesome6 name="note-sticky" size={10} color={record.color} solid />
                            <ThemedText style={[styles.noteIndicatorText, { color: record.color }]}>
                              已记录
                            </ThemedText>
                          </View>
                        )}
                      </View>
                      <View style={styles.habitBarBg}>
                        <View style={[styles.habitBarFill, {
                          width: `${progressPercent}%`,
                          backgroundColor: record.color,
                        }]} />
                      </View>
                      {/* 今日备注预览 */}
                      {todayNote && (
                        <ThemedText style={styles.todayNotePreview} numberOfLines={1}>
                          💬 {todayNote.note}
                        </ThemedText>
                      )}
                    </View>

                    {/* 操作按钮 */}
                    <View style={styles.habitActions}>
                      <TouchableOpacity
                        onPress={() => handleViewNotes(record.id)}
                        style={styles.habitActionBtn}
                      >
                        <FontAwesome6
                          name="clock-rotate-left"
                          size={14}
                          color={record.checkInNotes.length > 0 ? record.color : '#ccc'}
                          solid
                        />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteHabit(record.id)} style={styles.habitActionBtn}>
                        <FontAwesome6 name="xmark" size={14} color="#ccc" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {/* AI 评判按钮 */}
            {filteredRecords.length > 0 && (
              <TouchableOpacity
                style={[styles.evalBtn, { backgroundColor: '#6C5CE7' }]}
                onPress={handleEvaluate}
                activeOpacity={0.8}
              >
                <FontAwesome6 name="robot" size={18} color="#fff" solid />
                <ThemedText style={styles.evalBtnText}>AI 分析习惯成效</ThemedText>
              </TouchableOpacity>
            )}
          </>
        )}

        {/* ========== AI 分析视图 ========== */}
        {viewMode === 'eval' && (
          <>
            {evaluating ? (
              <View style={styles.evalLoading}>
                <ActivityIndicator size="large" color="#6C5CE7" />
                <ThemedText style={styles.evalLoadingText}>AI 正在分析你的习惯数据...</ThemedText>
                <ThemedText style={styles.evalLoadingHint}>
                  正在评估习惯一致性、趋势、每日记录和与目标的匹配度
                </ThemedText>
              </View>
            ) : evaluation ? (
              <View style={styles.evalContainer}>
                {/* 总评卡片 */}
                <View style={[styles.evalSummaryCard, { backgroundColor: '#6C5CE7' }]}>
                  <View style={styles.evalScoreRow}>
                    <View style={styles.evalScoreCircle}>
                      <ThemedText style={styles.evalScoreNum}>{evaluation.score}</ThemedText>
                      <ThemedText style={styles.evalScoreUnit}>分</ThemedText>
                    </View>
                    <View style={styles.evalSummaryRight}>
                      <ThemedText style={styles.evalGoalTitle}>{selectedGoal?.title}</ThemedText>
                      <ThemedText style={styles.evalSummaryText}>{evaluation.summary}</ThemedText>
                    </View>
                  </View>
                  <View style={styles.evalProgressRow}>
                    <ThemedText style={styles.evalProgressLabel}>目标达成度</ThemedText>
                    <View style={styles.evalProgressBarBg}>
                      <View style={[styles.evalProgressBarFill, { width: `${evaluation.goalProgress}%` }]} />
                    </View>
                    <ThemedText style={styles.evalProgressNum}>{evaluation.goalProgress}%</ThemedText>
                  </View>
                </View>

                {/* 各项习惯分析 */}
                <ThemedText style={styles.evalSectionTitle}>📊 习惯分析</ThemedText>
                {evaluation.habitAnalysis.map((ha, i) => (
                  <View key={i} style={[styles.habitAnalysisCard, { backgroundColor: theme.cardBackground }]}>
                    <View style={styles.habitAnalysisTop}>
                      <ThemedText style={styles.habitAnalysisName}>{ha.habitName}</ThemedText>
                      <View style={[styles.trendBadge, {
                        backgroundColor: ha.trend === 'up' ? '#27AE6020' : ha.trend === 'down' ? '#E74C3C20' : '#F5A62320',
                      }]}>
                        <FontAwesome6
                          name={ha.trend === 'up' ? 'arrow-up' : ha.trend === 'down' ? 'arrow-down' : 'minus'}
                          size={10}
                          color={ha.trend === 'up' ? '#27AE60' : ha.trend === 'down' ? '#E74C3C' : '#F5A623'}
                          solid
                        />
                        <ThemedText style={[styles.trendText, {
                          color: ha.trend === 'up' ? '#27AE60' : ha.trend === 'down' ? '#E74C3C' : '#F5A623',
                        }]}>
                          {ha.trend === 'up' ? '上升' : ha.trend === 'down' ? '下降' : '稳定'}
                        </ThemedText>
                      </View>
                    </View>
                    <ThemedText style={styles.habitAnalysisComment}>{ha.comment}</ThemedText>
                    <View style={styles.habitAnalysisBarBg}>
                      <View style={[styles.habitAnalysisBarFill, {
                        width: `${ha.consistency}%`,
                        backgroundColor: ha.consistency >= 70 ? '#27AE60' : ha.consistency >= 40 ? '#F5A623' : '#E74C3C',
                      }]} />
                    </View>
                    <ThemedText style={styles.consistencyLabel}>一致性 {ha.consistency}%</ThemedText>
                  </View>
                ))}

                {/* 优势与待改进 */}
                <View style={styles.evalTwoCol}>
                  <View style={[styles.evalColCard, { backgroundColor: '#27AE6015', borderColor: '#27AE6030' }]}>
                    <ThemedText style={[styles.evalColTitle, { color: '#27AE60' }]}>
                      ✅ 做得好的
                    </ThemedText>
                    {evaluation.strengths.map((s, i) => (
                      <ThemedText key={i} style={styles.evalColItem}>• {s}</ThemedText>
                    ))}
                  </View>
                  <View style={[styles.evalColCard, { backgroundColor: '#E74C3C15', borderColor: '#E74C3C30' }]}>
                    <ThemedText style={[styles.evalColTitle, { color: '#E74C3C' }]}>
                      ⚠️ 待改进
                    </ThemedText>
                    {evaluation.weaknesses.map((w, i) => (
                      <ThemedText key={i} style={styles.evalColItem}>• {w}</ThemedText>
                    ))}
                  </View>
                </View>

                {/* 改进建议 */}
                <ThemedText style={styles.evalSectionTitle}>💡 改进建议</ThemedText>
                {evaluation.suggestions.map((s, i) => (
                  <View key={i} style={[styles.suggestionCard, { backgroundColor: theme.cardBackground }]}>
                    <View style={styles.suggestionNum}>
                      <ThemedText style={styles.suggestionNumText}>{i + 1}</ThemedText>
                    </View>
                    <ThemedText style={styles.suggestionText}>{s}</ThemedText>
                  </View>
                ))}

                {/* 下一步行动 */}
                <ThemedText style={styles.evalSectionTitle}>🚀 下一步行动</ThemedText>
                {evaluation.nextSteps.map((ns, i) => (
                  <View key={i} style={[styles.nextStepCard, { backgroundColor: '#6C5CE710', borderColor: '#6C5CE730' }]}>
                    <FontAwesome6 name="circle-check" size={14} color="#6C5CE7" solid />
                    <ThemedText style={styles.nextStepText}>{ns}</ThemedText>
                  </View>
                ))}

                {/* 重新评判 */}
                <TouchableOpacity
                  style={[styles.reevalBtn, { borderColor: '#6C5CE7' }]}
                  onPress={handleEvaluate}
                >
                  <FontAwesome6 name="arrows-rotate" size={14} color="#6C5CE7" />
                  <ThemedText style={[styles.reevalText, { color: '#6C5CE7' }]}>重新分析</ThemedText>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emptyState}>
                <FontAwesome6 name="robot" size={48} color="#ccc" />
                <ThemedText style={styles.emptyTitle}>还没有分析结果</ThemedText>
                <ThemedText style={styles.emptyHint}>
                  切换到「打卡记录」视图，点击「AI 分析习惯成效」按钮获取分析报告
                </ThemedText>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ===== 统一导入弹窗 ===== */}
      <Modal visible={showImportModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>
                {importStep === 'goal' ? '🎯 设定目标' : '📋 导入习惯'}
              </ThemedText>
              <TouchableOpacity onPress={() => setShowImportModal(false)}>
                <FontAwesome6 name="xmark" size={20} color={theme.text + '88'} />
              </TouchableOpacity>
            </View>

            {/* 步骤指示器 */}
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, importStep === 'goal' && styles.stepDotActive]}>
                <ThemedText style={[styles.stepDotText, importStep === 'goal' && styles.stepDotTextActive]}>1</ThemedText>
              </View>
              <View style={[styles.stepLine, importStep === 'habits' && styles.stepLineActive]} />
              <View style={[styles.stepDot, importStep === 'habits' && styles.stepDotActive]}>
                <ThemedText style={[styles.stepDotText, importStep === 'habits' && styles.stepDotTextActive]}>2</ThemedText>
              </View>
            </View>

            {importStep === 'goal' ? (
              <>
                <ThemedText style={styles.modalLabel}>目标名称</ThemedText>
                <TextInput
                  style={[styles.modalInput, { color: theme.text, borderColor: theme.text + '20' }]}
                  value={importGoalTitle}
                  onChangeText={setImportGoalTitle}
                  placeholder="例如：一个月内雅思听力7分"
                  placeholderTextColor={theme.text + '44'}
                />

                <ThemedText style={styles.modalLabel}>详细描述（可选）</ThemedText>
                <TextInput
                  style={[styles.modalInput, styles.modalTextarea, { color: theme.text, borderColor: theme.text + '20' }]}
                  value={importGoalDesc}
                  onChangeText={setImportGoalDesc}
                  placeholder="描述你的目标和期望..."
                  placeholderTextColor={theme.text + '44'}
                  multiline
                  numberOfLines={3}
                />

                <ThemedText style={styles.modalLabel}>分类</ThemedText>
                <View style={styles.catRow}>
                  {CATEGORY_OPTIONS.map((cat) => (
                    <TouchableOpacity
                      key={cat.key}
                      style={[styles.catChip, {
                        borderColor: importGoalCategory === cat.key ? cat.color : theme.text + '20',
                        backgroundColor: importGoalCategory === cat.key ? cat.color + '15' : 'transparent',
                      }]}
                      onPress={() => setImportGoalCategory(cat.key)}
                    >
                      <FontAwesome6 name={cat.icon as any} size={12} color={cat.color} solid />
                      <ThemedText style={[styles.catChipText, { color: importGoalCategory === cat.key ? cat.color : theme.text + '66' }]}>
                        {cat.label}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleImportSubmit}>
                  <ThemedText style={styles.modalSubmitText}>下一步：添加习惯</ThemedText>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <ThemedText style={styles.importSectionTitle}>
                  为「{importGoalTitle}」添加习惯
                </ThemedText>
                <ThemedText style={styles.importSectionHint}>
                  可以同时添加多个习惯，每个习惯选择一个周期
                </ThemedText>

                <ScrollView style={styles.importHabitsList} showsVerticalScrollIndicator={false}>
                  {importHabits.map((h, i) => (
                    <View key={i} style={[styles.importHabitRow, { backgroundColor: theme.background }]}>
                      <View style={styles.importHabitIndex}>
                        <ThemedText style={styles.importHabitIndexText}>{i + 1}</ThemedText>
                      </View>
                      <View style={styles.importHabitFields}>
                        <TextInput
                          style={[styles.importHabitInput, { color: theme.text, borderColor: theme.text + '20' }]}
                          value={h.name}
                          onChangeText={(v) => handleImportHabitChange(i, 'name', v)}
                          placeholder="习惯名称，如：每天背50个单词"
                          placeholderTextColor={theme.text + '44'}
                        />
                        <View style={styles.importCycleRow}>
                          {CYCLE_OPTIONS.map((cycle) => (
                            <TouchableOpacity
                              key={cycle.value}
                              style={[styles.importCycleChip, {
                                borderColor: h.targetDays === cycle.value ? '#6C5CE7' : theme.text + '20',
                                backgroundColor: h.targetDays === cycle.value ? '#6C5CE715' : 'transparent',
                              }]}
                              onPress={() => handleImportHabitChange(i, 'targetDays', cycle.value)}
                            >
                              <ThemedText style={[styles.importCycleChipText, {
                                color: h.targetDays === cycle.value ? '#6C5CE7' : theme.text + '66',
                                fontSize: 11,
                              }]}>{cycle.label}</ThemedText>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                      {importHabits.length > 1 && (
                        <TouchableOpacity
                          onPress={() => handleImportRemoveHabitRow(i)}
                          style={styles.importRemoveBtn}
                        >
                          <FontAwesome6 name="xmark" size={14} color="#E74C3C" />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </ScrollView>

                <TouchableOpacity
                  style={[styles.importAddRow, { borderColor: '#6C5CE7' }]}
                  onPress={handleImportAddHabitRow}
                >
                  <FontAwesome6 name="plus" size={12} color="#6C5CE7" />
                  <ThemedText style={{ color: '#6C5CE7', fontSize: 13, fontWeight: '600' }}>
                    添加更多习惯
                  </ThemedText>
                </TouchableOpacity>

                <View style={styles.importFooter}>
                  <TouchableOpacity
                    style={[styles.importBackBtn, { borderColor: theme.text + '20' }]}
                    onPress={() => setImportStep('goal')}
                  >
                    <ThemedText style={styles.importBackText}>上一步</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.importSubmitBtn, { backgroundColor: '#6C5CE7' }]}
                    onPress={handleImportSubmit}
                  >
                    <ThemedText style={styles.importSubmitText}>完成导入</ThemedText>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ===== 打卡备注弹窗 ===== */}
      <Modal visible={showCheckInModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>✅ 今日打卡</ThemedText>
              <TouchableOpacity onPress={handleCancelCheckIn}>
                <FontAwesome6 name="xmark" size={20} color={theme.text + '88'} />
              </TouchableOpacity>
            </View>

            <ThemedText style={styles.modalLabel}>今天心情如何？</ThemedText>
            <View style={styles.moodRow}>
              {MOOD_OPTIONS.map((m) => (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.moodChip, {
                    borderColor: checkInMood === m.key ? '#6C5CE7' : theme.text + '20',
                    backgroundColor: checkInMood === m.key ? '#6C5CE715' : 'transparent',
                  }]}
                  onPress={() => setCheckInMood(m.key)}
                >
                  <ThemedText style={styles.moodEmoji}>{m.emoji}</ThemedText>
                  <ThemedText style={[styles.moodLabel, {
                    color: checkInMood === m.key ? '#6C5CE7' : theme.text + '66',
                  }]}>{m.label}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>

            <ThemedText style={styles.modalLabel}>今天关于这个习惯是怎么做的？</ThemedText>
            <TextInput
              style={[styles.modalInput, styles.modalTextareaLarge, { color: theme.text, borderColor: theme.text + '20' }]}
              value={checkInNote}
              onChangeText={setCheckInNote}
              placeholder="记录一下今天完成这个习惯的情况、遇到的困难或者心得..."
              placeholderTextColor={theme.text + '44'}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleCheckInSubmit}>
              <ThemedText style={styles.modalSubmitText}>确认打卡</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalSkipBtn, { borderColor: theme.text + '20' }]}
              onPress={async () => {
                // 只打卡，不写备注
                if (!checkInRecordId) return;
                await RecordStorage.toggleCheckIn(checkInRecordId);
                const today = dayjs().format('YYYY-MM-DD');
                setRecords((prev) =>
                  prev.map((r) => (r.id === checkInRecordId ? {
                    ...r,
                    completedDates: r.completedDates.includes(today)
                      ? r.completedDates
                      : [...r.completedDates, today],
                  } : r))
                );
                setShowCheckInModal(false);
                setCheckInRecordId(null);
              }}
            >
              <ThemedText style={[styles.modalSkipText, { color: theme.text + '44' }]}>
                仅打卡，不记录
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===== 历史备注弹窗 ===== */}
      <Modal visible={showNoteHistory} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>📝 打卡记录历史</ThemedText>
              <TouchableOpacity onPress={() => setShowNoteHistory(false)}>
                <FontAwesome6 name="xmark" size={20} color={theme.text + '88'} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.noteHistoryList} showsVerticalScrollIndicator={false}>
              {noteHistoryList.length === 0 ? (
                <View style={styles.emptyState}>
                  <ThemedText style={styles.emptyHint}>还没有打卡记录</ThemedText>
                </View>
              ) : (
                noteHistoryList.map((note) => {
                  const moodInfo = MOOD_OPTIONS.find((m) => m.key === note.mood);
                  return (
                    <View key={note.date} style={[styles.noteHistoryItem, { backgroundColor: theme.background }]}>
                      <View style={styles.noteHistoryHeader}>
                        <ThemedText style={styles.noteHistoryDate}>
                          {dayjs(note.date).format('M月D日 ddd')}
                        </ThemedText>
                        {moodInfo && (
                          <View style={styles.noteHistoryMood}>
                            <ThemedText>{moodInfo.emoji}</ThemedText>
                            <ThemedText style={styles.noteHistoryMoodLabel}>{moodInfo.label}</ThemedText>
                          </View>
                        )}
                      </View>
                      <ThemedText style={styles.noteHistoryContent}>{note.note}</ThemedText>
                    </View>
                  );
                })
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalSkipBtn, { borderColor: theme.text + '20', marginTop: 12 }]}
              onPress={() => setShowNoteHistory(false)}
            >
              <ThemedText style={{ color: theme.text, fontSize: 15, fontWeight: '600' }}>关闭</ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

// ==================== 本地模拟评判（后端不可用时） ====================
function generateMockEvaluation(
  goal: HabitGoal | undefined,
  habits: Array<{
    name: string;
    targetDays: number;
    completedDays: number;
    completedDates: string[];
    consecutiveDays: number;
    cycleType: string;
    notes: Array<{ date: string; note: string; mood?: string }>;
  }>,
): HabitEvaluation {
  if (habits.length === 0) {
    return {
      summary: '暂无习惯数据，无法进行分析。请先添加习惯并坚持打卡。',
      score: 0,
      strengths: [],
      weaknesses: ['没有习惯记录'],
      suggestions: ['请先为目标添加至少一个习惯', '坚持打卡至少7天后再来分析'],
      goalProgress: 0,
      habitAnalysis: [],
      nextSteps: ['设定一个可执行的每日习惯', '从小目标开始，如7天计划'],
    };
  }

  const habitAnalysis = habits.map((h) => {
    const rate = h.completedDays / Math.max(h.targetDays, 1);
    const consistency = Math.min(100, Math.round(rate * 100));
    const trend: 'up' | 'down' | 'stable' = h.consecutiveDays >= 5 ? 'up' : h.consecutiveDays >= 2 ? 'stable' : 'down';

    // 分析备注情绪
    const notesWithMood = h.notes.filter((n) => n.mood);
    const goodMoods = notesWithMood.filter((n) => n.mood === 'great' || n.mood === 'good').length;
    const moodRatio = notesWithMood.length > 0 ? Math.round((goodMoods / notesWithMood.length) * 100) : 50;

    let comment = '';
    if (consistency >= 80) {
      comment = `「${h.name}」完成度很高，已打卡 ${h.completedDays}/${h.targetDays} 天`;
    } else if (consistency >= 50) {
      comment = `「${h.name}」进度过半，继续坚持就能看到明显成效`;
    } else if (consistency >= 20) {
      comment = `「${h.name}」刚开始不久，还需要更多坚持来形成习惯`;
    } else {
      comment = `「${h.name}」打卡次数较少，建议从更小的目标开始`;
    }

    if (h.notes.length > 0) {
      comment += `，累计记录了 ${h.notes.length} 条心得`;
      if (moodRatio >= 70) comment += '，整体情绪积极';
      else if (moodRatio < 40) comment += '，情绪波动较大，注意调整节奏';
    }

    return { habitName: h.name, consistency, trend, comment };
  });

  const avgConsistency = Math.round(habitAnalysis.reduce((s, a) => s + a.consistency, 0) / habitAnalysis.length);
  const goalProgress = avgConsistency;

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const suggestions: string[] = [];

  habitAnalysis.forEach((ha) => {
    if (ha.consistency >= 70) strengths.push(`${ha.habitName}：连续性良好`);
    else if (ha.consistency < 40) weaknesses.push(`${ha.habitName}：打卡频率偏低`);
  });

  // 分析每日记录
  const totalNotes = habits.reduce((s, h) => s + h.notes.length, 0);
  if (totalNotes > 0) {
    strengths.push(`坚持记录每日心得（共${totalNotes}条），有助于自我觉察`);
  } else {
    suggestions.push('建议在打卡时记录当天心得，便于AI提供更精准的分析');
  }

  if (strengths.length === 0) strengths.push('已经开始了习惯追踪，这是最重要的第一步');
  if (weaknesses.length === 0) weaknesses.push('暂无明显的弱项');

  suggestions.push('建议每天固定时间段完成习惯，有助于形成条件反射');
  suggestions.push('可以考虑将大习惯拆分为更小的微习惯，降低执行阻力');
  if (avgConsistency < 50) {
    suggestions.push('推荐使用"2分钟法则"：如果习惯只需2分钟就能开始，就立即行动');
  }
  if (totalNotes > 0 && totalNotes < habits.length * 3) {
    suggestions.push('可以更详细地记录每次打卡的感受和心得，帮助AI更准确分析');
  }

  return {
    summary: avgConsistency >= 70
      ? `总体表现良好！在「${goal?.title || '目标'}」上，你的习惯执行度达到 ${avgConsistency}%，${totalNotes > 0 ? `累计记录了${totalNotes}条心得，` : ''}继续保持就能达成目标。`
      : avgConsistency >= 40
        ? `进展稳定，在「${goal?.title || '目标'}」上达到了 ${avgConsistency}% 的执行度，还有提升空间。`
        : `刚刚起步，在「${goal?.title || '目标'}」上的执行度为 ${avgConsistency}%，建议调整策略。`,
    score: avgConsistency,
    strengths,
    weaknesses,
    suggestions,
    goalProgress,
    habitAnalysis,
    nextSteps: [
      '保持现有习惯的连续性，不要中断超过2天',
      '每周回顾一次习惯数据，及时调整',
      avgConsistency < 50 ? '尝试降低单次习惯的执行难度' : '可以适当增加习惯的挑战性',
      totalNotes > 0 ? '继续保持每日记录习惯，这对长期坚持非常有帮助' : '尝试每天记录简短心得，增强自我觉察',
    ],
  };
}

// ==================== 样式 ====================
const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  // 头部
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 13, opacity: 0.45, marginTop: 4, paddingLeft: 38 },

  // Tab 切换
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  tabActive: { backgroundColor: '#6C5CE7' },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#fff' },

  // ========== 目标视图 ==========
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    marginBottom: 6,
  },
  importBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  importHint: {
    fontSize: 12,
    opacity: 0.45,
    textAlign: 'center',
    marginBottom: 16,
    marginHorizontal: 30,
  },

  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  emptyHint: { fontSize: 13, opacity: 0.5, textAlign: 'center', lineHeight: 20 },

  goalCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 18,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  goalCardSelected: { borderColor: '#6C5CE7' },
  goalCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  goalCatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  goalCatText: { fontSize: 11, fontWeight: '600' },
  goalTitle: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  goalDesc: { fontSize: 13, opacity: 0.5, lineHeight: 18, marginBottom: 12 },
  goalStats: { flexDirection: 'row', gap: 12 },
  goalStat: { flex: 1 },
  goalStatNum: { fontSize: 15, fontWeight: '800' },
  goalStatLabel: { fontSize: 11, opacity: 0.4, marginTop: 2 },
  goalMiniBars: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  goalMiniBarWrap: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.06)', overflow: 'hidden' },
  goalMiniDot: { height: 6, borderRadius: 3 },

  // ========== 打卡记录视图 ==========
  goalInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 14,
    borderLeftWidth: 4,
    marginBottom: 14,
  },
  goalInfoTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  goalInfoDesc: { fontSize: 12, opacity: 0.5 },
  switchGoalText: { fontSize: 13, fontWeight: '600' },

  todayCard: {
    marginHorizontal: 16,
    padding: 18,
    borderRadius: 18,
    marginBottom: 14,
  },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  todayCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0,0,0,0.04)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayPercent: { fontSize: 24, fontWeight: '800' },
  todaySub: { fontSize: 11, opacity: 0.4, marginTop: 2 },
  todayRight: { flex: 1 },
  todayTitle: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  todayHint: { fontSize: 12, opacity: 0.5, marginBottom: 10 },
  todayBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.06)',
    overflow: 'hidden',
  },
  todayBarFill: { height: 8, borderRadius: 4 },

  addHabitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  addHabitText: { fontSize: 14, fontWeight: '600' },

  habitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 16,
    marginBottom: 8,
    gap: 12,
  },
  habitDone: { opacity: 0.75 },
  habitCheck: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  habitIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  habitInfo: { flex: 1 },
  habitNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  habitName: { fontSize: 15, fontWeight: '600' },
  cycleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cycleBadgeText: { fontSize: 10, fontWeight: '600' },
  habitMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  habitDays: { fontSize: 12, opacity: 0.5 },
  noteIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  noteIndicatorText: { fontSize: 11, fontWeight: '500' },
  habitBarBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.06)',
    overflow: 'hidden',
    marginBottom: 3,
  },
  habitBarFill: { height: 4, borderRadius: 2 },
  todayNotePreview: {
    fontSize: 11,
    opacity: 0.45,
    fontStyle: 'italic',
  },
  habitActions: {
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center',
  },
  habitActionBtn: {
    padding: 4,
  },

  evalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 18,
  },
  evalBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // ========== AI 分析视图 ==========
  evalLoading: { alignItems: 'center', paddingVertical: 80, paddingHorizontal: 30 },
  evalLoadingText: { fontSize: 16, fontWeight: '600', marginTop: 20, marginBottom: 8 },
  evalLoadingHint: { fontSize: 13, opacity: 0.5, textAlign: 'center' },

  evalContainer: { paddingHorizontal: 16 },

  evalSummaryCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  evalScoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  evalScoreCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  evalScoreNum: { fontSize: 28, fontWeight: '900', color: '#fff' },
  evalScoreUnit: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  evalSummaryRight: { flex: 1 },
  evalGoalTitle: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.9)', marginBottom: 6 },
  evalSummaryText: { fontSize: 13, color: 'rgba(255,255,255,0.85)', lineHeight: 19 },
  evalProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  evalProgressLabel: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  evalProgressBarBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
  },
  evalProgressBarFill: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  evalProgressNum: { fontSize: 13, fontWeight: '700', color: '#fff' },

  evalSectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12, marginTop: 8 },

  habitAnalysisCard: { padding: 16, borderRadius: 16, marginBottom: 10 },
  habitAnalysisTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  habitAnalysisName: { fontSize: 15, fontWeight: '700' },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  trendText: { fontSize: 11, fontWeight: '600' },
  habitAnalysisComment: { fontSize: 13, opacity: 0.6, lineHeight: 18, marginBottom: 10 },
  habitAnalysisBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.06)',
    overflow: 'hidden',
    marginBottom: 4,
  },
  habitAnalysisBarFill: { height: 6, borderRadius: 3 },
  consistencyLabel: { fontSize: 11, opacity: 0.4, textAlign: 'right' },

  evalTwoCol: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  evalColCard: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  evalColTitle: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  evalColItem: { fontSize: 12, opacity: 0.7, lineHeight: 20 },

  suggestionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    gap: 12,
  },
  suggestionNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6C5CE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  suggestionNumText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  suggestionText: { flex: 1, fontSize: 13, lineHeight: 20 },

  nextStepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    gap: 10,
    borderWidth: 1,
  },
  nextStepText: { fontSize: 13, lineHeight: 19, flex: 1 },

  reevalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginTop: 16,
    marginBottom: 20,
  },
  reevalText: { fontSize: 15, fontWeight: '600' },

  // ========== 弹窗通用 ==========
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '800' },
  modalLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 12 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
  },
  modalTextarea: { height: 80, textAlignVertical: 'top' },
  modalTextareaLarge: { height: 100, textAlignVertical: 'top' },
  modalSubmitBtn: {
    backgroundColor: '#6C5CE7',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  modalSubmitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  modalSkipBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
  },
  modalSkipText: { fontSize: 14 },

  // ===== 统一导入弹窗 =====
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 0,
  },
  stepDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotActive: { backgroundColor: '#6C5CE7' },
  stepDotText: { fontSize: 14, fontWeight: '700', color: '#999' },
  stepDotTextActive: { color: '#fff' },
  stepLine: {
    width: 40,
    height: 3,
    backgroundColor: '#E0E0E0',
  },
  stepLineActive: { backgroundColor: '#6C5CE7' },

  importSectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  importSectionHint: { fontSize: 12, opacity: 0.5, marginBottom: 14 },

  importHabitsList: { maxHeight: 250 },
  importHabitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 8,
  },
  importHabitIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6C5CE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  importHabitIndexText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  importHabitFields: { flex: 1 },
  importHabitInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 6,
  },
  importCycleRow: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  importCycleChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  importCycleChipText: { fontWeight: '600' },
  importRemoveBtn: { padding: 6, marginTop: 4 },

  importAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginBottom: 12,
  },

  importFooter: { flexDirection: 'row', gap: 10 },
  importBackBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
  },
  importBackText: { fontSize: 15, fontWeight: '600' },
  importSubmitBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  importSubmitText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // ===== 打卡备注弹窗 =====
  moodRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  moodChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  moodEmoji: { fontSize: 22 },
  moodLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },

  // ===== 历史备注弹窗 =====
  noteHistoryList: { maxHeight: 300 },
  noteHistoryItem: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  noteHistoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteHistoryDate: { fontSize: 14, fontWeight: '700' },
  noteHistoryMood: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  noteHistoryMoodLabel: { fontSize: 12, opacity: 0.6 },
  noteHistoryContent: { fontSize: 13, opacity: 0.7, lineHeight: 20 },

  // ===== 分类选择 =====
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  catChipText: { fontSize: 13, fontWeight: '600' },
});
