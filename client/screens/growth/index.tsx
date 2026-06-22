/**
 * 成长日记 - 重新设计
 * 四大模块：今日计划 | 打卡统计（含微习惯） | 碎碎念日记（月日历） | 美好瞬间照片墙
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ActivityIndicator,
  Platform,
  useColorScheme,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import dayjs from 'dayjs';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useSkin } from '@/contexts/SkinContext';
import { CheckInStorage } from '@/utils/checkInStorage';
import { DailyPlanStorage } from '@/utils/dailyPlanStorage';
import { DiaryStorage, PhotoMemoryStorage } from '@/utils/diaryStorage';
import { MicroHabitStorage } from '@/utils/microHabitStorage';
import { calculateMicroHabitCycleProgress, MICRO_HABIT_CATEGORIES, MICRO_HABIT_COLORS } from '@/types/studyTask';
import type { DailyPlan, PlanItem, AIGuideQuestion } from '@/utils/dailyPlanStorage';
import type { DiaryEntry, PhotoMemory } from '@/utils/diaryStorage';
import type { MicroHabit } from '@/types/studyTask';

// ==================== 心情选项 ====================
const MOODS = [
  { emoji: '😊', label: '开心' },
  { emoji: '😌', label: '平静' },
  { emoji: '💪', label: '充实' },
  { emoji: '😤', label: '烦躁' },
  { emoji: '😢', label: '难过' },
  { emoji: '🤩', label: '兴奋' },
  { emoji: '😴', label: '疲惫' },
  { emoji: '🥰', label: '感恩' },
];

// ==================== 常量 ====================
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

// ==================== 辅助：月日历生成 ====================
function getMonthCalendar(year: number, month: number) {
  const firstDay = dayjs(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  const startOfMonth = firstDay.startOf('month');
  const endOfMonth = firstDay.endOf('month');
  const startDay = startOfMonth.day(); // 0=周日
  const daysInMonth = endOfMonth.date();

  const weeks: (number | null)[][] = [];
  let currentWeek: (number | null)[] = [];

  // 填充月初空白
  for (let i = 0; i < startDay; i++) {
    currentWeek.push(null);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    currentWeek.push(d);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // 填充月末空白
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  return { weeks, year, month, daysInMonth };
}

// ==================== 组件 ====================

export default function GrowthDiaryScreen() {
  const { palette, skin } = useSkin();
  const colorScheme = useColorScheme();
  const isDark = skin?.presetId?.includes('dark') || colorScheme === 'dark';
  const today = dayjs().format('YYYY-MM-DD');
  const todayDate = dayjs();
  const todayDay = todayDate.date();

  // ========== 状态 ==========
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'plan' | 'checkin' | 'diary' | 'photos'>('plan');

  // 计划
  const [todayPlan, setTodayPlan] = useState<DailyPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(true);

  // 计划创建模式
  const [planMode, setPlanMode] = useState<'view' | 'ai' | 'manual'>('view');
  // AI 对话状态
  const [aiMessages, setAiMessages] = useState<{ role: 'ai' | 'user'; content: string }[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPlanResult, setAiPlanResult] = useState<DailyPlan | null>(null);
  // 手动表单状态
  const [manualItems, setManualItems] = useState<{
    title: string; subject: string; estimatedMinutes: string;
    priority: 'high' | 'medium' | 'low'; timeSlot: string;
  }[]>([]);
  const [manualForm, setManualForm] = useState({
    title: '', subject: '综合', estimatedMinutes: '30',
    priority: 'medium' as 'high' | 'medium' | 'low', timeSlot: '',
    isPublic: true,
  });

  // 时间段选择器状态
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);

  // 打卡
  const [consecutiveDays, setConsecutiveDays] = useState(0);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [weeklyCheckInDays, setWeeklyCheckInDays] = useState<string[]>([]);
  const [totalCompletedTasks, setTotalCompletedTasks] = useState(0);
  const [checkingIn, setCheckingIn] = useState(false);

  // 微习惯
  const [microHabits, setMicroHabits] = useState<MicroHabit[]>([]);
  const [showMicroManager, setShowMicroManager] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState('study');
  const [newHabitColor, setNewHabitColor] = useState('#74b9ff');

  // 日记
  const [todayDiaries, setTodayDiaries] = useState<DiaryEntry[]>([]);
  const [diaryText, setDiaryText] = useState('');
  const [selectedMood, setSelectedMood] = useState<string>('');
  const [diaryDates, setDiaryDates] = useState<string[]>([]);
  // 日历：当前查看的年月
  const [calendarYear, setCalendarYear] = useState(todayDate.year());
  const [calendarMonth, setCalendarMonth] = useState(todayDate.month()); // 0-11
  // 选中某天查看日记
  const [selectedDiaryDate, setSelectedDiaryDate] = useState<string | null>(null);
  const [selectedDiaryEntries, setSelectedDiaryEntries] = useState<DiaryEntry[]>([]);
  const [diaryListExpanded, setDiaryListExpanded] = useState(false);

  // 计划完成心得弹幕
  const [showReflectionModal, setShowReflectionModal] = useState(false);
  const [reflectionText, setReflectionText] = useState('');
  const [reflectionMood, setReflectionMood] = useState('');
  const [completedItem, setCompletedItem] = useState<PlanItem | null>(null);
  const [reflectionSaving, setReflectionSaving] = useState(false);

  // 照片
  const [recentPhotos, setRecentPhotos] = useState<PhotoMemory[]>([]);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<PhotoMemory | null>(null);

  // ========== 加载数据 ==========
  const loadAllData = useCallback(async () => {
    try {
      const [plan, checkInRecords, diary, diaryDatesList, photos, habits] = await Promise.all([
        DailyPlanStorage.getTodayPlan().catch(() => null),
        CheckInStorage.getRecords().catch(() => []),
        DiaryStorage.getByDate(today).catch(() => [] as DiaryEntry[]),
        DiaryStorage.getDiaryDates().catch(() => [] as string[]),
        PhotoMemoryStorage.getRecent(12).catch(() => [] as PhotoMemory[]),
        MicroHabitStorage.getHabits().catch(() => [] as MicroHabit[]),
      ]);

      setTodayPlan(plan);
      setPlanLoading(false);

      // 打卡统计
      if (checkInRecords && checkInRecords.length > 0) {
        try {
          const consecutive = await CheckInStorage.getConsecutiveDays().catch(() => 0);
          const todayChecked = checkInRecords.some(r => r.date === today);
          setConsecutiveDays(consecutive);
          setCheckedInToday(todayChecked);

          const startOfWeek = todayDate.startOf('week');
          const weekDays: string[] = [];
          for (let i = 0; i < 7; i++) {
            const d = startOfWeek.add(i, 'day').format('YYYY-MM-DD');
            if (checkInRecords.some(r => r.date === d)) weekDays.push(d);
          }
          setWeeklyCheckInDays(weekDays);

          const total = checkInRecords.reduce((sum, r) => sum + (r.completedTaskCount || 0), 0);
          setTotalCompletedTasks(total);
        } catch (e) {
          console.error('打卡统计计算失败:', e);
        }
      }

      // 日记
      const diaryList = Array.isArray(diary) ? diary : [];
      setTodayDiaries(diaryList);
      setDiaryText('');
      setSelectedMood('');
      setDiaryDates(Array.isArray(diaryDatesList) ? diaryDatesList : []);

      // 照片
      setRecentPhotos(Array.isArray(photos) ? photos : []);

      // 微习惯
      setMicroHabits(Array.isArray(habits) ? habits : []);
    } catch (error) {
      console.error('加载成长数据失败:', error);
      setPlanLoading(false);
      setTodayDiaries([]);
      setDiaryDates([]);
      setRecentPhotos([]);
      setMicroHabits([]);
    }
  }, [today]);

  useEffect(() => { loadAllData(); }, [loadAllData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  };

  // ========== 打卡 ==========
  const handleCheckIn = async () => {
    if (checkedInToday) { Alert.alert('已打卡 ✅', '今天已经打过卡啦！'); return; }
    setCheckingIn(true);
    try {
      const plan = todayPlan;
      const completedIds = plan?.items.filter(i => i.completed).map(i => i.id) || [];
      await CheckInStorage.checkIn(completedIds);
      setCheckedInToday(true);
      setConsecutiveDays(prev => prev + 1);
      setWeeklyCheckInDays(prev => [...prev, today]);
      setTotalCompletedTasks(prev => prev + completedIds.length);
      Alert.alert('🎉 打卡成功！', `已连续打卡 ${consecutiveDays + 1} 天！`);
    } catch { Alert.alert('打卡失败', '请稍后重试'); }
    finally { setCheckingIn(false); }
  };

  // ========== 计划操作 ==========
  const handleTogglePlanItem = async (itemId: string) => {
    if (!todayPlan) return;
    const item = todayPlan.items.find(i => i.id === itemId);
    if (!item) return;
    const isCompleting = !item.completed;

    const updatedItems = todayPlan.items.map(item =>
      item.id === itemId ? { ...item, completed: !item.completed } : item,
    );
    const updatedPlan = { ...todayPlan, items: updatedItems, updatedAt: new Date().toISOString() };
    setTodayPlan(updatedPlan);
    await DailyPlanStorage.savePlan(updatedPlan);

    // 如果是完成计划，弹出心得弹幕
    if (isCompleting) {
      setCompletedItem(item);
      setReflectionText('');
      setReflectionMood('');
      setShowReflectionModal(true);
    }
  };

  // 保存计划完成心得
  const handleSaveReflection = async () => {
    if (!reflectionText.trim()) {
      Alert.alert('提示', '写点心得以记录此刻吧~');
      return;
    }
    setReflectionSaving(true);
    try {
      await DiaryStorage.save({
        date: today,
        content: `✅ 完成「${completedItem?.title || '计划'}」\n${reflectionText.trim()}`,
        mood: reflectionMood || undefined,
        source: 'plan',
        planItemId: completedItem?.id,
        planItemTitle: completedItem?.title,
      });
      // 刷新今日碎碎念列表
      const updatedDiaries = await DiaryStorage.getByDate(today);
      setTodayDiaries(updatedDiaries);
      if (!diaryDates.includes(today)) setDiaryDates(prev => [...prev, today]);
      setShowReflectionModal(false);
      setCompletedItem(null);
      Alert.alert('💪', '心得已保存到碎碎念~');
    } catch {
      Alert.alert('保存失败', '请稍后重试');
    } finally {
      setReflectionSaving(false);
    }
  };

  // 跳过心得
  const handleSkipReflection = () => {
    setShowReflectionModal(false);
    setCompletedItem(null);
    setReflectionText('');
    setReflectionMood('');
  };

  // ========== AI 对话创建计划 ==========
  const startAIChat = () => {
    setPlanMode('ai');
    setAiMessages([{
      role: 'ai',
      content: '👋 你好！我是你的学习规划助手。请告诉我你今天想学习什么，或者你有什么目标？\n\n比如："我要准备期末考试，数学和英语需要重点复习" 或 "今天想学2小时Python"',
    }]);
    setAiInput('');
    setAiPlanResult(null);
  };

  const handleAISend = async () => {
    if (!aiInput.trim()) return;
    const userMsg = aiInput.trim();
    const newMessages = [...aiMessages, { role: 'user' as const, content: userMsg }];
    setAiMessages(newMessages);
    setAiInput('');
    setAiLoading(true);

    try {
      // 收集用户输入，调用 AI 生成
      const fullGoal = newMessages.filter(m => m.role === 'user').map(m => m.content).join('；');
      const result = await DailyPlanStorage.generateAIPlan(
        fullGoal,
        dayjs().add(7, 'day').format('YYYY-MM-DD'),
        await DailyPlanStorage.getLearningProfile(),
      );

      setAiPlanResult(result.plan);
      setAiMessages([
        ...newMessages,
        {
          role: 'ai',
          content: `✅ 根据你的需求，我为你制定了以下今日计划：\n\n${result.plan.items.map((item, i) =>
            `${i + 1}. ${item.title}（${item.subject}·${item.estimatedMinutes}分钟·${item.priority === 'high' ? '高优先级' : item.priority === 'medium' ? '中优先级' : '低优先级'}）`
          ).join('\n')}\n\n📝 ${result.reasoning}\n\n💡 ${result.tips.join('\n')}\n\n点击下方"采纳计划"即可导入到今日计划中，你也可以在手动模式下调整。`,
        },
      ]);
    } catch {
      setAiMessages([...newMessages, { role: 'ai', content: '抱歉，生成计划时出了点问题，请稍后重试或切换手动模式。' }]);
    }
    setAiLoading(false);
  };

  const handleAdoptAIPlan = async () => {
    if (!aiPlanResult) return;
    await DailyPlanStorage.savePlan(aiPlanResult);
    setTodayPlan(aiPlanResult);
    setPlanMode('view');
    Alert.alert('✅', 'AI计划已导入今日计划！');
  };

  // ========== 手动创建计划 ==========
  const startManualCreate = () => {
    setPlanMode('manual');
    setManualItems([]);
    setStartTime(null);
    setEndTime(null);
    setManualForm({ title: '', subject: '综合', estimatedMinutes: '30', priority: 'medium', timeSlot: '', isPublic: true });
  };

  const addManualItem = () => {
    if (!manualForm.title.trim()) { Alert.alert('提示', '请输入任务标题'); return; }
    setManualItems(prev => [...prev, { ...manualForm }]);
    setStartTime(null);
    setEndTime(null);
    setManualForm({ title: '', subject: '综合', estimatedMinutes: '30', priority: 'medium', timeSlot: '', isPublic: true });
  };

  const removeManualItem = (index: number) => {
    setManualItems(prev => prev.filter((_, i) => i !== index));
  };

  // 时间段选择器处理
  const handleStartTimeConfirm = (date: Date) => {
    setShowStartTimePicker(false);
    setStartTime(date);
    const timeStr = dayjs(date).format('HH:mm');
    const endStr = endTime ? dayjs(endTime).format('HH:mm') : '';
    const newTimeSlot = endStr ? `${timeStr}-${endStr}` : timeStr;
    setManualForm(prev => ({ ...prev, timeSlot: newTimeSlot }));
  };

  const handleEndTimeConfirm = (date: Date) => {
    setShowEndTimePicker(false);
    setEndTime(date);
    const startStr = startTime ? dayjs(startTime).format('HH:mm') : '';
    const timeStr = dayjs(date).format('HH:mm');
    const newTimeSlot = startStr ? `${startStr}-${timeStr}` : timeStr;
    setManualForm(prev => ({ ...prev, timeSlot: newTimeSlot }));
  };

  const clearTimeSlot = () => {
    setStartTime(null);
    setEndTime(null);
    setManualForm(prev => ({ ...prev, timeSlot: '' }));
  };

  const handleSaveManualPlan = async () => {
    if (manualItems.length === 0) { Alert.alert('提示', '请至少添加一项任务'); return; }
    const now = new Date().toISOString();
    const items: PlanItem[] = manualItems.map((item, i) => ({
      id: 'manual_' + Date.now() + '_' + i,
      title: item.title,
      subject: item.subject,
      estimatedMinutes: parseInt(item.estimatedMinutes, 10) || 30,
      completed: false,
      priority: item.priority,
      timeSlot: item.timeSlot || undefined,
      isPublic: item.isPublic !== false,
      order: i,
    }));

    const plan: DailyPlan = {
      id: 'plan_' + Date.now(),
      date: today,
      items,
      createdAt: now,
      updatedAt: now,
      totalEstimatedMinutes: items.reduce((sum, i) => sum + i.estimatedMinutes, 0),
      completedMinutes: 0,
      isAiGenerated: false,
    };

    await DailyPlanStorage.savePlan(plan);
    setTodayPlan(plan);
    setPlanMode('view');
    Alert.alert('✅', '计划已创建！');
  };

  const handleDeletePlan = () => {
    Alert.alert('删除计划', '确定要删除今日计划吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除', style: 'destructive',
        onPress: async () => {
          if (todayPlan) { await DailyPlanStorage.deletePlan(todayPlan.id); }
          setTodayPlan(null);
          setPlanMode('view');
        },
      },
    ]);
  };

  // ========== 微习惯操作 ==========
  const handleMicroCheckIn = async (habitId: string) => {
    await MicroHabitStorage.checkIn(habitId);
    const updated = await MicroHabitStorage.getHabits();
    setMicroHabits(updated);
  };

  const handleAddMicroHabit = async () => {
    if (!newHabitName.trim()) { Alert.alert('提示', '请输入习惯名称'); return; }
    await MicroHabitStorage.addHabit({
      name: newHabitName.trim(),
      category: newHabitCategory,
      color: newHabitColor,
    });
    const updated = await MicroHabitStorage.getHabits();
    setMicroHabits(updated);
    setNewHabitName('');
    setNewHabitCategory('study');
    setNewHabitColor('#74b9ff');
  };

  const handleDeleteMicroHabit = (habitId: string) => {
    Alert.alert('删除习惯', '确定要删除这个习惯吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除', style: 'destructive',
        onPress: async () => {
          await MicroHabitStorage.deleteHabit(habitId);
          setMicroHabits(prev => prev.filter(h => h.id !== habitId));
        },
      },
    ]);
  };

  // ========== 日记操作 ==========
  const handleSaveDiary = async () => {
    if (!diaryText.trim()) { Alert.alert('提示', '写点什么吧~'); return; }
    try {
      await DiaryStorage.save({
        date: today, content: diaryText.trim(), mood: selectedMood || undefined, source: 'manual',
      });
      const updatedDiaries = await DiaryStorage.getByDate(today);
      setTodayDiaries(updatedDiaries);
      setDiaryText('');
      setSelectedMood('');
      if (!diaryDates.includes(today)) setDiaryDates(prev => [...prev, today]);
      Alert.alert('💝', '碎碎念已保存');
    } catch { Alert.alert('保存失败', '请稍后重试'); }
  };

  const handleDeleteDiaryEntry = async (entryId: string) => {
    Alert.alert('删除碎碎念', '确定要删除这条碎碎念吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除', style: 'destructive',
        onPress: async () => {
          await DiaryStorage.deleteById(entryId);
          const updated = await DiaryStorage.getByDate(today);
          setTodayDiaries(updated);
          // 如果当天没有日记了，从日期列表移除
          if (updated.length === 0) {
            setDiaryDates(prev => prev.filter(d => d !== today));
          }
        },
      },
    ]);
  };

  const handleViewDiaryDay = async (day: number) => {
    const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (!diaryDates.includes(dateStr)) return;
    // 如果点击已选中的日期，取消选中
    if (selectedDiaryDate === dateStr) {
      setSelectedDiaryDate(null);
      setSelectedDiaryEntries([]);
      return;
    }
    const entries = await DiaryStorage.getByDate(dateStr);
    setSelectedDiaryDate(dateStr);
    setSelectedDiaryEntries(entries);
  };

  // ========== 计算 ==========
  const planCompletedCount = todayPlan?.items.filter(i => i.completed).length || 0;
  const planTotalCount = todayPlan?.items.length || 0;
  const planProgress = planTotalCount > 0 ? Math.round((planCompletedCount / planTotalCount) * 100) : 0;

  const monthName = todayDate.format('YYYY年M月');
  const weekStart = todayDate.startOf('week');
  const diaryCountThisMonth = diaryDates.filter(d => d.startsWith(todayDate.format('YYYY-MM'))).length;
  const photoCountThisMonth = recentPhotos.filter(p => p.date.startsWith(todayDate.format('YYYY-MM'))).length;

  // 月日历
  const calendar = useMemo(() => getMonthCalendar(calendarYear, calendarMonth), [calendarYear, calendarMonth]);
  const calendarTitle = `${calendarYear}年${calendarMonth + 1}月`;

  const goPrevMonth = () => {
    if (calendarMonth === 0) { setCalendarYear(y => y - 1); setCalendarMonth(11); }
    else setCalendarMonth(m => m - 1);
  };
  const goNextMonth = () => {
    if (calendarMonth === 11) { setCalendarYear(y => y + 1); setCalendarMonth(0); }
    else setCalendarMonth(m => m + 1);
  };
  const goCurrentMonth = () => {
    setCalendarYear(todayDate.year());
    setCalendarMonth(todayDate.month());
  };

  // 每月统计
  const calendarMonthDiaryCount = diaryDates.filter(d =>
    d.startsWith(`${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}`)
  ).length;

  // ========== 渲染 ==========

  const renderPlanTab = () => {
    if (planMode === 'ai') return renderAIPlanMode();
    if (planMode === 'manual') return renderManualPlanMode();
    // 默认：查看模式
    return (
      <View style={styles.tabContent}>
        <View style={[styles.progressCard, { backgroundColor: palette.primary + '10' }]}>
          <View style={styles.progressHeader}>
            <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>📋 今日计划</ThemedText>
            {planTotalCount > 0 && (
              <ThemedText style={[styles.progressText, { color: palette.primary }]}>{planCompletedCount}/{planTotalCount} 已完成</ThemedText>
            )}
          </View>
          {planTotalCount > 0 ? (
            <View style={[styles.progressBarBg, { backgroundColor: palette.borderLight }]}>
              <View style={[styles.progressBarFill, { width: `${planProgress}%`, backgroundColor: palette.primary }]} />
            </View>
          ) : null}
          {planLoading ? (
            <View style={styles.emptyState}><ActivityIndicator size="small" color={palette.primary} /></View>
          ) : todayPlan && todayPlan.items.length > 0 ? (
            <>
              <View style={styles.planList}>
                {todayPlan.items.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.planItem, { backgroundColor: item.completed ? palette.primary + '12' : palette.cardBackground }]}
                    onPress={() => handleTogglePlanItem(item.id)}
                  >
                    <View style={[styles.planCheckbox, {
                      borderColor: item.completed ? palette.primary : palette.textSecondary + '40',
                      backgroundColor: item.completed ? palette.primary : 'transparent',
                    }]}>
                      {item.completed && <FontAwesome6 name="check" size={10} color="#fff" />}
                    </View>
                    <View style={styles.planItemContent}>
                      <ThemedText style={[
                        styles.planItemTitle, { color: item.completed ? palette.textSecondary : palette.textPrimary },
                        item.completed && styles.planItemCompleted,
                      ]}>{item.title}</ThemedText>
                      <View style={styles.planItemMeta}>
                        <View style={[styles.priorityBadge, {
                          backgroundColor: item.priority === 'high' ? '#E74C3C20' : item.priority === 'medium' ? '#F39C1220' : '#27AE6020',
                        }]}>
                          <ThemedText style={[styles.priorityText, {
                            color: item.priority === 'high' ? '#E74C3C' : item.priority === 'medium' ? '#F39C12' : '#27AE60',
                          }]}>{item.priority === 'high' ? '高' : item.priority === 'medium' ? '中' : '低'}</ThemedText>
                        </View>
                        {item.subject ? <ThemedText style={[styles.planItemSubject, { color: palette.textSecondary }]}>{item.subject}</ThemedText> : null}
                        {item.timeSlot ? <ThemedText style={[styles.planItemTime, { color: palette.textSecondary }]}>🕐 {item.timeSlot}</ThemedText> : null}
                        <ThemedText style={[styles.planItemTime, { color: palette.textSecondary }]}>⏱ {item.estimatedMinutes}分钟</ThemedText>
                        <FontAwesome6
                          name={item.isPublic !== false ? 'eye' : 'eye-slash'}
                          size={10}
                          color={item.isPublic !== false ? '#27AE60' : palette.textSecondary + '50'}
                        />
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
              {/* 操作按钮 */}
              <View style={styles.planActions}>
                <TouchableOpacity
                  style={[styles.planActionBtn, { borderColor: palette.primary, borderWidth: 1 }]}
                  onPress={startManualCreate}
                >
                  <FontAwesome6 name="pen" size={14} color={palette.primary} />
                  <ThemedText style={[styles.planActionText, { color: palette.primary }]}>编辑</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.planActionBtn, { borderColor: '#E74C3C', borderWidth: 1 }]}
                  onPress={handleDeletePlan}
                >
                  <FontAwesome6 name="trash-can" size={14} color="#E74C3C" />
                  <ThemedText style={[styles.planActionText, { color: '#E74C3C' }]}>删除</ThemedText>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.emptyState}>
              <FontAwesome6 name="clipboard-list" size={40} color={palette.textSecondary + '30'} />
              <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>今天还没有计划</ThemedText>
              <ThemedText style={[styles.emptySubText, { color: palette.textSecondary + '80' }]}>选择一种方式创建今日计划</ThemedText>
              <View style={styles.planCreateButtons}>
                <TouchableOpacity
                  style={[styles.planCreateBtn, { backgroundColor: palette.primary }]}
                  onPress={startAIChat}
                >
                  <FontAwesome6 name="wand-magic-sparkles" size={20} color="#fff" />
                  <View style={styles.planCreateBtnContent}>
                    <ThemedText style={styles.planCreateBtnTitle}>AI 制定计划</ThemedText>
                    <ThemedText style={styles.planCreateBtnSub}>与AI对话，智能生成</ThemedText>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.planCreateBtn, { backgroundColor: palette.cardBackground, borderWidth: 1.5, borderColor: palette.borderLight }]}
                  onPress={startManualCreate}
                >
                  <FontAwesome6 name="list-check" size={20} color={palette.primary} />
                  <View style={styles.planCreateBtnContent}>
                    <ThemedText style={[styles.planCreateBtnTitle, { color: palette.textPrimary }]}>手动创建计划</ThemedText>
                    <ThemedText style={styles.planCreateBtnSub}>自定义任务和时间</ThemedText>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  };

  // ========== AI 计划模式渲染 ==========
  const renderAIPlanMode = () => (
    <View style={styles.tabContent}>
      {/* 顶部导航 */}
      <View style={[styles.aiNav, { backgroundColor: palette.cardBackground }]}>
        <TouchableOpacity onPress={() => setPlanMode('view')} style={styles.aiNavBack}>
          <FontAwesome6 name="arrow-left" size={16} color={palette.primary} />
          <ThemedText style={[styles.aiNavTitle, { color: palette.primary }]}>返回</ThemedText>
        </TouchableOpacity>
        <ThemedText style={[styles.aiNavLabel, { color: palette.textPrimary }]}>🤖 AI 规划助手</ThemedText>
        <View style={{ width: 60 }} />
      </View>

      {/* 对话区域 */}
      <ScrollView style={styles.aiChatArea} contentContainerStyle={styles.aiChatContent} ref={ref => { if (ref && aiMessages.length > 0) setTimeout(() => ref.scrollToEnd({ animated: true }), 100); }}>
        {aiMessages.map((msg, i) => (
          <View key={i} style={[styles.aiMsgRow, msg.role === 'user' ? styles.aiMsgUser : styles.aiMsgAi]}>
            {msg.role === 'ai' && <FontAwesome6 name="robot" size={18} color={palette.primary} style={styles.aiMsgIcon} />}
            <View style={[styles.aiMsgBubble, {
              backgroundColor: msg.role === 'user' ? palette.primary : palette.cardBackground,
              borderBottomLeftRadius: msg.role === 'ai' ? 4 : 16,
              borderBottomRightRadius: msg.role === 'user' ? 4 : 16,
            }]}>
              <ThemedText style={[styles.aiMsgText, { color: msg.role === 'user' ? '#fff' : palette.textPrimary }]}>{msg.content}</ThemedText>
            </View>
            {msg.role === 'user' && <FontAwesome6 name="user-circle" size={18} color={palette.textSecondary} style={styles.aiMsgIcon} />}
          </View>
        ))}
        {aiLoading && (
          <View style={[styles.aiMsgRow, styles.aiMsgAi]}>
            <FontAwesome6 name="robot" size={18} color={palette.primary} style={styles.aiMsgIcon} />
            <View style={[styles.aiMsgBubble, { backgroundColor: palette.cardBackground }]}>
              <ActivityIndicator size="small" color={palette.primary} />
            </View>
          </View>
        )}
      </ScrollView>

      {/* 底部输入 / 采纳按钮 */}
      {aiPlanResult ? (
        <View style={[styles.aiFooter, { backgroundColor: palette.cardBackground, borderTopColor: palette.borderLight }]}>
          <TouchableOpacity style={[styles.aiAdoptBtn, { backgroundColor: '#27AE60' }]} onPress={handleAdoptAIPlan}>
            <FontAwesome6 name="circle-check" size={18} color="#fff" />
            <ThemedText style={styles.aiAdoptText}>采纳计划</ThemedText>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.aiRejectBtn, { borderColor: palette.borderLight }]} onPress={() => { setAiPlanResult(null); setAiInput(''); }}>
            <ThemedText style={[styles.aiRejectText, { color: palette.textSecondary }]}>重新规划</ThemedText>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.aiFooter, { backgroundColor: palette.cardBackground, borderTopColor: palette.borderLight }]}>
          <TextInput
            style={[styles.aiInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
            placeholder="告诉AI你想学什么..."
            placeholderTextColor={palette.textSecondary + '60'}
            value={aiInput}
            onChangeText={setAiInput}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.aiSendBtn, { backgroundColor: aiInput.trim() ? palette.primary : palette.borderLight }]}
            onPress={handleAISend}
            disabled={!aiInput.trim() || aiLoading}
          >
            <FontAwesome6 name="paper-plane" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  // ========== 手动计划模式渲染 ==========
  const renderManualPlanMode = () => (
    <View style={styles.tabContent}>
      {/* 顶部导航 */}
      <View style={[styles.aiNav, { backgroundColor: palette.cardBackground }]}>
        <TouchableOpacity onPress={() => setPlanMode('view')} style={styles.aiNavBack}>
          <FontAwesome6 name="arrow-left" size={16} color={palette.primary} />
          <ThemedText style={[styles.aiNavTitle, { color: palette.primary }]}>返回</ThemedText>
        </TouchableOpacity>
        <ThemedText style={[styles.aiNavLabel, { color: palette.textPrimary }]}>✏️ 手动创建计划</ThemedText>
        <View style={{ width: 60 }} />
      </View>

      {/* 已添加的任务列表 */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>
          任务列表（{manualItems.length}项）
        </ThemedText>
        {manualItems.length > 0 ? (
          <View style={styles.planList}>
            {manualItems.map((item, i) => (
              <View key={i} style={[styles.planItem, { backgroundColor: palette.background }]}>
                <View style={styles.planItemContent}>
                  <ThemedText style={[styles.planItemTitle, { color: palette.textPrimary }]}>{item.title}</ThemedText>
                  <View style={styles.planItemMeta}>
                    <View style={[styles.priorityBadge, {
                      backgroundColor: item.priority === 'high' ? '#E74C3C20' : item.priority === 'medium' ? '#F39C1220' : '#27AE6020',
                    }]}>
                      <ThemedText style={[styles.priorityText, {
                        color: item.priority === 'high' ? '#E74C3C' : item.priority === 'medium' ? '#F39C12' : '#27AE60',
                      }]}>{item.priority === 'high' ? '高' : item.priority === 'medium' ? '中' : '低'}</ThemedText>
                    </View>
                    <ThemedText style={[styles.planItemSubject, { color: palette.textSecondary }]}>{item.subject}</ThemedText>
                    {item.timeSlot ? <ThemedText style={[styles.planItemTime, { color: palette.textSecondary }]}>🕐 {item.timeSlot}</ThemedText> : null}
                    <ThemedText style={[styles.planItemTime, { color: palette.textSecondary }]}>⏱ {item.estimatedMinutes}分钟</ThemedText>
                    <FontAwesome6
                      name={item.isPublic !== false ? 'eye' : 'eye-slash'}
                      size={10}
                      color={item.isPublic !== false ? '#27AE60' : palette.textSecondary + '50'}
                    />
                  </View>
                </View>
                <TouchableOpacity onPress={() => removeManualItem(i)}>
                  <FontAwesome6 name="xmark" size={14} color={palette.textSecondary + '50'} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>尚未添加任务，请在下方填写</ThemedText>
          </View>
        )}
      </View>

      {/* 添加任务表单 */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>添加任务</ThemedText>
        {/* 任务标题 */}
        <TextInput
          style={[styles.manualInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
          placeholder="任务标题（如：复习数学第三章）"
          placeholderTextColor={palette.textSecondary + '60'}
          value={manualForm.title}
          onChangeText={text => setManualForm(prev => ({ ...prev, title: text }))}
          maxLength={30}
        />
        {/* 科目 + 预计时间 */}
        <View style={styles.manualRow}>
          <View style={styles.manualHalf}>
            <ThemedText style={[styles.manualLabel, { color: palette.textSecondary }]}>科目</ThemedText>
            <TextInput
              style={[styles.manualInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
              placeholder="如：数学"
              placeholderTextColor={palette.textSecondary + '60'}
              value={manualForm.subject}
              onChangeText={text => setManualForm(prev => ({ ...prev, subject: text }))}
            />
          </View>
          <View style={styles.manualHalf}>
            <ThemedText style={[styles.manualLabel, { color: palette.textSecondary }]}>预计时间（分钟）</ThemedText>
            <TextInput
              style={[styles.manualInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
              placeholder="30"
              placeholderTextColor={palette.textSecondary + '60'}
              keyboardType="numeric"
              value={manualForm.estimatedMinutes}
              onChangeText={text => setManualForm(prev => ({ ...prev, estimatedMinutes: text.replace(/[^0-9]/g, '') }))}
            />
          </View>
        </View>
        {/* 时间段选择 */}
        <View style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <ThemedText style={[styles.manualLabel, { color: palette.textSecondary }]}>时间段（可选）</ThemedText>
            {manualForm.timeSlot ? (
              <TouchableOpacity onPress={clearTimeSlot} style={{ padding: 2 }}>
                <FontAwesome6 name="xmark" size={12} color={palette.textSecondary + '80'} />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.timeSlotRow}>
            {/* 开始时间 */}
            <TouchableOpacity
              style={[styles.timeSlotBtn, { backgroundColor: palette.background, borderColor: startTime ? palette.primary : palette.borderLight }]}
              onPress={() => setShowStartTimePicker(true)}
            >
              <FontAwesome6 name="clock" size={13} color={startTime ? palette.primary : palette.textSecondary + '60'} />
              <ThemedText style={[styles.timeSlotText, { color: startTime ? palette.textPrimary : palette.textSecondary + '60' }]}>
                {startTime ? dayjs(startTime).format('HH:mm') : '开始'}
              </ThemedText>
            </TouchableOpacity>
            <ThemedText style={[styles.timeSlotSeparator, { color: palette.textSecondary }]}>—</ThemedText>
            {/* 结束时间 */}
            <TouchableOpacity
              style={[styles.timeSlotBtn, { backgroundColor: palette.background, borderColor: endTime ? palette.primary : palette.borderLight }]}
              onPress={() => setShowEndTimePicker(true)}
            >
              <FontAwesome6 name="clock" size={13} color={endTime ? palette.primary : palette.textSecondary + '60'} />
              <ThemedText style={[styles.timeSlotText, { color: endTime ? palette.textPrimary : palette.textSecondary + '60' }]}>
                {endTime ? dayjs(endTime).format('HH:mm') : '结束'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>
        {/* 优先级 */}
        <View style={{ marginBottom: 14 }}>
          <ThemedText style={[styles.manualLabel, { color: palette.textSecondary, marginBottom: 8 }]}>优先级</ThemedText>
          <View style={styles.priorityRow}>
            {(['high', 'medium', 'low'] as const).map(p => (
              <TouchableOpacity
                key={p}
                style={[styles.priorityOption, {
                  backgroundColor: manualForm.priority === p ? (p === 'high' ? '#E74C3C' : p === 'medium' ? '#F39C12' : '#27AE60') + '20' : palette.background,
                  borderColor: manualForm.priority === p ? (p === 'high' ? '#E74C3C' : p === 'medium' ? '#F39C12' : '#27AE60') : palette.borderLight,
                }]}
                onPress={() => setManualForm(prev => ({ ...prev, priority: p }))}
              >
                <ThemedText style={[styles.priorityOptionText, {
                  color: manualForm.priority === p ? (p === 'high' ? '#E74C3C' : p === 'medium' ? '#F39C12' : '#27AE60') : palette.textSecondary,
                  fontWeight: manualForm.priority === p ? '700' : '400',
                }]}>{p === 'high' ? '高' : p === 'medium' ? '中' : '低'}</ThemedText>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {/* 公开/不公开切换 */}
        <View style={[styles.manualRow, { marginTop: 12 }]}>
          <View style={styles.manualHalf}>
            <ThemedText style={[styles.manualLabel, { color: palette.textSecondary }]}>同桌可见</ThemedText>
            <TouchableOpacity
              style={[styles.publicityToggle, {
                backgroundColor: manualForm.isPublic !== false ? '#27AE6020' : palette.borderLight,
                borderColor: manualForm.isPublic !== false ? '#27AE60' : palette.borderLight,
              }]}
              onPress={() => setManualForm(prev => ({ ...prev, isPublic: !(prev.isPublic !== false) }))}
            >
              <FontAwesome6
                name={manualForm.isPublic !== false ? 'eye' : 'eye-slash'}
                size={14}
                color={manualForm.isPublic !== false ? '#27AE60' : palette.textSecondary}
              />
              <ThemedText style={[styles.publicityToggleText, {
                color: manualForm.isPublic !== false ? '#27AE60' : palette.textSecondary,
              }]}>
                {manualForm.isPublic !== false ? '公开' : '不公开'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>
        {/* 添加到列表按钮 */}
        <TouchableOpacity
          style={[styles.manualAddBtn, { backgroundColor: palette.primary + '15', borderColor: palette.primary + '30' }]}
          onPress={addManualItem}
        >
          <FontAwesome6 name="plus" size={14} color={palette.primary} />
          <ThemedText style={[styles.manualAddText, { color: palette.primary }]}>添加此项任务</ThemedText>
        </TouchableOpacity>
      </View>

      {/* 保存按钮 */}
      <TouchableOpacity
        style={[styles.manualSaveBtn, { backgroundColor: manualItems.length > 0 ? palette.primary : palette.borderLight }]}
        onPress={handleSaveManualPlan}
        disabled={manualItems.length === 0}
      >
        <FontAwesome6 name="floppy-disk" size={16} color="#fff" />
        <ThemedText style={styles.manualSaveText}>保存计划</ThemedText>
      </TouchableOpacity>
    </View>
  );

  const renderCheckInTab = () => (
    <View style={styles.tabContent}>
      {/* 打卡概览卡 */}
      <View style={[styles.checkInHero, { backgroundColor: checkedInToday ? '#27AE6015' : palette.primary + '10' }]}>
        <View style={styles.checkInHeroTop}>
          <ThemedText style={[styles.checkInHeroNumber, { color: checkedInToday ? '#27AE60' : palette.primary }]}>{consecutiveDays}</ThemedText>
          <ThemedText style={[styles.checkInHeroLabel, { color: palette.textSecondary }]}>连续打卡天数</ThemedText>
        </View>
        <TouchableOpacity
          style={[styles.checkInButton, { backgroundColor: checkedInToday ? '#27AE60' : palette.primary }]}
          onPress={handleCheckIn} disabled={checkingIn}
        >
          {checkingIn ? <ActivityIndicator size="small" color="#fff" /> : <FontAwesome6 name={checkedInToday ? 'circle-check' : 'hand-sparkles'} size={22} color="#fff" />}
          <ThemedText style={styles.checkInButtonText}>{checkedInToday ? '今日已打卡 ✅' : '立即打卡'}</ThemedText>
        </TouchableOpacity>
      </View>

      {/* 本周打卡日历条 */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>📅 本周打卡</ThemedText>
        <View style={styles.weekRow}>
          {Array.from({ length: 7 }).map((_, i) => {
            const d = weekStart.add(i, 'day');
            const dateStr = d.format('YYYY-MM-DD');
            const isChecked = weeklyCheckInDays.includes(dateStr);
            const isToday = dateStr === today;
            return (
              <View key={i} style={styles.weekDay}>
                <ThemedText style={[styles.weekDayLabel, { color: palette.textSecondary }]}>{WEEKDAYS[i]}</ThemedText>
                <View style={[styles.weekDayCircle, {
                  backgroundColor: isChecked ? '#27AE60' : palette.borderLight,
                  borderWidth: isToday && !isChecked ? 2 : 0, borderColor: palette.primary,
                }]}>{isChecked && <FontAwesome6 name="check" size={10} color="#fff" />}</View>
                <ThemedText style={[styles.weekDayDate, { color: isToday ? palette.primary : palette.textSecondary }, isToday && styles.weekDayToday]}>{d.date()}</ThemedText>
              </View>
            );
          })}
        </View>
      </View>

      {/* 累计统计 */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>📊 累计统计</ThemedText>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <FontAwesome6 name="calendar-check" size={20} color={palette.primary} />
            <ThemedText style={[styles.statNumber, { color: palette.textPrimary }]}>{consecutiveDays}</ThemedText>
            <ThemedText style={[styles.statLabel, { color: palette.textSecondary }]}>连续天数</ThemedText>
          </View>
          <View style={styles.statItem}>
            <FontAwesome6 name="list-check" size={20} color="#F39C12" />
            <ThemedText style={[styles.statNumber, { color: palette.textPrimary }]}>{totalCompletedTasks}</ThemedText>
            <ThemedText style={[styles.statLabel, { color: palette.textSecondary }]}>完成任务</ThemedText>
          </View>
          <View style={styles.statItem}>
            <FontAwesome6 name="pen-to-square" size={20} color="#9B59B6" />
            <ThemedText style={[styles.statNumber, { color: palette.textPrimary }]}>{diaryCountThisMonth}</ThemedText>
            <ThemedText style={[styles.statLabel, { color: palette.textSecondary }]}>本月日记</ThemedText>
          </View>
          <View style={styles.statItem}>
            <FontAwesome6 name="camera-retro" size={20} color="#E74C3C" />
            <ThemedText style={[styles.statNumber, { color: palette.textPrimary }]}>{photoCountThisMonth}</ThemedText>
            <ThemedText style={[styles.statLabel, { color: palette.textSecondary }]}>本月照片</ThemedText>
          </View>
        </View>
      </View>

      {/* ========== 微习惯打卡 ========== */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <View style={styles.microHeader}>
          <View style={styles.microHeaderLeft}>
            <FontAwesome6 name="seedling" size={18} color="#27AE60" />
            <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>微习惯养成</ThemedText>
          </View>
          <TouchableOpacity onPress={() => setShowMicroManager(true)} style={[styles.microManageBtn, { borderColor: palette.primary }]}>
            <ThemedText style={[styles.microManageBtnText, { color: palette.primary }]}>+ 管理</ThemedText>
          </TouchableOpacity>
        </View>

        {microHabits.length > 0 ? (
          <View style={styles.microList}>
            {microHabits.map(habit => {
              const progress = calculateMicroHabitCycleProgress(habit);
              const isChecked = habit.completedDates.includes(today);
              const categoryInfo = MICRO_HABIT_CATEGORIES.find(c => c.id === habit.category);
              return (
                <View key={habit.id} style={[styles.microItem, { backgroundColor: habit.color + '12' }]}>
                  <View style={styles.microItemTop}>
                    <View style={styles.microItemInfo}>
                      <ThemedText style={styles.microItemIcon}>{categoryInfo?.icon || '🌱'}</ThemedText>
                      <View>
                        <ThemedText style={[styles.microItemName, { color: palette.textPrimary }]}>{habit.name}</ThemedText>
                        <ThemedText style={[styles.microItemCycle, { color: palette.textSecondary }]}>
                          第{progress.current}/36个十天 · 已完成{progress.completed}天
                        </ThemedText>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteMicroHabit(habit.id)}>
                      <FontAwesome6 name="trash-can" size={14} color={palette.textSecondary + '50'} />
                    </TouchableOpacity>
                  </View>

                  {/* 10天进度点 */}
                  <View style={styles.microDots}>
                    {Array.from({ length: 10 }).map((_, i) => {
                      const checkDate = dayjs(habit.createdAt)
                        .add((progress.current - 1) * 10 + i, 'day')
                        .format('YYYY-MM-DD');
                      const done = habit.completedDates.includes(checkDate);
                      const isTodayDot = checkDate === today;
                      return (
                        <View key={i} style={[styles.microDot, {
                          backgroundColor: done ? habit.color : 'transparent',
                          borderColor: done ? habit.color : isTodayDot ? habit.color : palette.borderLight,
                          borderWidth: 1.5,
                        }]} />
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    style={[styles.microCheckBtn, {
                      backgroundColor: isChecked ? habit.color + '30' : habit.color,
                      borderColor: isChecked ? habit.color : 'transparent',
                    }]}
                    onPress={() => handleMicroCheckIn(habit.id)}
                  >
                    <FontAwesome6 name={isChecked ? 'circle-check' : 'plus'} size={14} color={isChecked ? habit.color : '#fff'} />
                    <ThemedText style={[styles.microCheckText, { color: isChecked ? habit.color : '#fff' }]}>
                      {isChecked ? '今日已完成' : '今日打卡'}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <FontAwesome6 name="seedling" size={28} color={palette.textSecondary + '30'} />
            <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>还没有微习惯{'\n'}点击"+ 管理"添加吧</ThemedText>
          </View>
        )}
      </View>
    </View>
  );

  const renderDiaryTab = () => (
    <View style={styles.tabContent}>
      {/* 今日碎碎念编辑区 */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <View style={styles.diaryHeader}>
          <View>
            <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>✍️ 今日碎碎念</ThemedText>
            <ThemedText style={[styles.diaryDate, { color: palette.textSecondary }]}>{todayDate.format('YYYY年M月D日 dddd')}</ThemedText>
          </View>
          <ThemedText style={[styles.diaryCount, { color: palette.textSecondary }]}>
            {todayDiaries.length > 0 ? `${todayDiaries.length} 条` : ''}
          </ThemedText>
        </View>

        <ThemedText style={[styles.moodLabel, { color: palette.textSecondary }]}>今日心情</ThemedText>
        <View style={styles.moodRow}>
          {MOODS.map(mood => (
            <TouchableOpacity
              key={mood.emoji}
              style={[styles.moodItem, selectedMood === mood.emoji && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
              onPress={() => setSelectedMood(selectedMood === mood.emoji ? '' : mood.emoji)}
            >
              <ThemedText style={styles.moodEmoji}>{mood.emoji}</ThemedText>
              <ThemedText style={[styles.moodName, { color: selectedMood === mood.emoji ? palette.primary : palette.textSecondary }]}>{mood.label}</ThemedText>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          style={[styles.diaryInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
          placeholder="今天发生了什么？有什么想说的？..."
          placeholderTextColor={palette.textSecondary + '60'}
          multiline value={diaryText} onChangeText={setDiaryText} textAlignVertical="top"
        />

        <TouchableOpacity style={[styles.saveDiaryButton, { backgroundColor: palette.primary }]} onPress={handleSaveDiary}>
          <FontAwesome6 name="floppy-disk" size={16} color="#fff" />
          <ThemedText style={styles.saveDiaryText}>保存碎碎念</ThemedText>
        </TouchableOpacity>

        {/* 今日已有的碎碎念列表 */}
        {todayDiaries.length > 0 && (
          <View style={[styles.todayDiaryList, { borderTopColor: palette.borderLight }]}>
            <TouchableOpacity
              style={styles.todayDiaryListHeader}
              onPress={() => setDiaryListExpanded(!diaryListExpanded)}
            >
              <ThemedText style={[styles.todayDiaryListTitle, { color: palette.textPrimary }]}>
                📝 今日已写 {todayDiaries.length} 条碎碎念
              </ThemedText>
              <FontAwesome6 name={diaryListExpanded ? 'chevron-up' : 'chevron-down'} size={12} color={palette.textSecondary} />
            </TouchableOpacity>
            {diaryListExpanded && (
              <View style={styles.todayDiaryItems}>
                {todayDiaries.map(entry => (
                  <View key={entry.id} style={[styles.todayDiaryItem, { backgroundColor: palette.background }]}>
                    <View style={styles.todayDiaryItemHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {entry.mood && <ThemedText style={styles.todayDiaryItemMood}>{entry.mood}</ThemedText>}
                        {entry.source === 'plan' && (
                          <View style={[styles.diaryTag, { backgroundColor: palette.primary + '20' }]}>
                            <ThemedText style={[styles.diaryTagText, { color: palette.primary }]}>计划心得</ThemedText>
                          </View>
                        )}
                        {entry.planItemTitle && (
                          <ThemedText style={[styles.diaryPlanTitle, { color: palette.textSecondary }]} numberOfLines={1}>
                            {entry.planItemTitle}
                          </ThemedText>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <ThemedText style={[styles.diaryTime, { color: palette.textSecondary + '70' }]}>
                          {dayjs(entry.createdAt).format('HH:mm')}
                        </ThemedText>
                        <TouchableOpacity onPress={() => handleDeleteDiaryEntry(entry.id)}>
                          <FontAwesome6 name="trash-can" size={12} color={palette.textSecondary + '50'} />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <ThemedText style={[styles.todayDiaryItemContent, { color: palette.textPrimary }]} numberOfLines={4}>
                      {entry.content}
                    </ThemedText>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </View>

      {/* ========== 月日历视图 ========== */}
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        {/* 月份切换 */}
        <View style={styles.calendarNav}>
          <TouchableOpacity onPress={goPrevMonth} style={styles.calendarNavBtn}>
            <FontAwesome6 name="chevron-left" size={16} color={palette.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={goCurrentMonth}>
            <ThemedText style={[styles.calendarTitle, { color: palette.textPrimary }]}>{calendarTitle}</ThemedText>
          </TouchableOpacity>
          <TouchableOpacity onPress={goNextMonth} style={styles.calendarNavBtn}>
            <FontAwesome6 name="chevron-right" size={16} color={palette.primary} />
          </TouchableOpacity>
        </View>
        <ThemedText style={[styles.calendarSubtitle, { color: palette.textSecondary }]}>
          本月 {calendarMonthDiaryCount} 篇日记 · {diaryCountThisMonth > 0 ? '💝' : '📝'}
        </ThemedText>

        {/* 星期头 */}
        <View style={styles.calendarWeekHeader}>
          {WEEKDAYS.map(d => (
            <View key={d} style={styles.calendarWeekCell}>
              <ThemedText style={[styles.calendarWeekLabel, { color: palette.textSecondary }]}>{d}</ThemedText>
            </View>
          ))}
        </View>

        {/* 日历网格 */}
        {calendar.weeks.map((week, wi) => (
          <View key={wi} style={styles.calendarWeekRow}>
            {week.map((day, di) => {
              if (day === null) return <View key={di} style={styles.calendarDayCell} />;
              const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const hasDiary = diaryDates.includes(dateStr);
              const isTodayCell = dateStr === today;
              const isSelected = dateStr === selectedDiaryDate;
              return (
                <TouchableOpacity
                  key={di}
                  style={[
                    styles.calendarDayCell,
                    isTodayCell && { backgroundColor: palette.primary + '15' },
                    isSelected && { backgroundColor: palette.primary + '25' },
                  ]}
                  onPress={() => hasDiary ? handleViewDiaryDay(day) : null}
                  activeOpacity={hasDiary ? 0.6 : 1}
                >
                  <ThemedText style={[
                    styles.calendarDayText,
                    { color: palette.textPrimary },
                    isTodayCell && { color: palette.primary, fontWeight: '800' },
                    !hasDiary && { color: palette.textSecondary + '50' },
                  ]}>{day}</ThemedText>
                  {hasDiary && <View style={[styles.calendarDot, { backgroundColor: palette.primary }]} />}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* 查看日记详情弹窗 */}
      <Modal visible={selectedDiaryEntries.length > 0} transparent animationType="fade">
        <View style={styles.diaryModalOverlay}>
          <View style={[styles.diaryModalCard, { backgroundColor: palette.cardBackground }]}>
            <View style={styles.diaryModalHeader}>
              <ThemedText style={[styles.diaryModalDate, { color: palette.textPrimary }]}>
                {selectedDiaryDate ? dayjs(selectedDiaryDate).format('YYYY年M月D日 dddd') : ''}
              </ThemedText>
              <TouchableOpacity onPress={() => { setSelectedDiaryEntries([]); setSelectedDiaryDate(null); }}>
                <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
              </TouchableOpacity>
            </View>
            <ThemedText style={[styles.diaryModalCount, { color: palette.textSecondary }]}>
              共 {selectedDiaryEntries.length} 条碎碎念
            </ThemedText>
            <ScrollView style={styles.diaryModalContent}>
              {selectedDiaryEntries.map((entry, idx) => (
                <View key={entry.id} style={[styles.diaryModalEntry, idx > 0 && { borderTopColor: palette.borderLight, borderTopWidth: 1, paddingTop: 14 }]}>
                  <View style={styles.diaryModalEntryHeader}>
                    {entry.mood && <ThemedText style={styles.diaryModalMoodSmall}>{entry.mood}</ThemedText>}
                    {entry.source === 'plan' && (
                      <View style={[styles.diaryTag, { backgroundColor: palette.primary + '20' }]}>
                        <ThemedText style={[styles.diaryTagText, { color: palette.primary }]}>计划心得</ThemedText>
                      </View>
                    )}
                    <ThemedText style={[styles.diaryModalTime, { color: palette.textSecondary + '70' }]}>
                      {dayjs(entry.createdAt).format('HH:mm')}
                    </ThemedText>
                  </View>
                  {entry.planItemTitle && (
                    <ThemedText style={[styles.diaryModalPlanTitle, { color: palette.textSecondary }]}>
                      📋 {entry.planItemTitle}
                    </ThemedText>
                  )}
                  <ThemedText style={[styles.diaryModalText, { color: palette.textPrimary }]}>
                    {entry.content}
                  </ThemedText>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );

  const renderPhotosTab = () => (
    <View style={styles.tabContent}>
      <View style={[styles.card, { backgroundColor: palette.cardBackground }]}>
        <View style={styles.photosHeader}>
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>📸 美好瞬间</ThemedText>
          <ThemedText style={[styles.photosCount, { color: palette.textSecondary }]}>{recentPhotos.length} 张照片</ThemedText>
        </View>
        {recentPhotos.length > 0 ? (
          <View style={styles.photoGrid}>
            {recentPhotos.map(photo => (
              <TouchableOpacity
                key={photo.id}
                style={[styles.photoItem, { backgroundColor: palette.borderLight }]}
                onPress={() => { setViewingPhoto(photo); setPhotoViewerVisible(true); }}
              >
                {photo.imageUri ? (
                  <Image source={{ uri: photo.imageUri }} style={styles.photoImage} />
                ) : (
                  <View style={styles.photoPlaceholder}><FontAwesome6 name="image" size={24} color={palette.textSecondary + '40'} /></View>
                )}
                <View style={styles.photoOverlay}><ThemedText style={styles.photoDate} numberOfLines={1}>{dayjs(photo.date).format('M/D')}</ThemedText></View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <FontAwesome6 name="camera-retro" size={40} color={palette.textSecondary + '30'} />
            <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>还没有记录美好瞬间{'\n'}拍张照片记录今天吧</ThemedText>
          </View>
        )}
        <TouchableOpacity
          style={[styles.addPhotoButton, { borderColor: palette.primary + '40' }]}
          onPress={() => Alert.alert('提示', '拍照功能需要在真机上使用')}
        >
          <FontAwesome6 name="camera" size={18} color={palette.primary} />
          <ThemedText style={[styles.addPhotoText, { color: palette.primary }]}>添加照片</ThemedText>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ========== 计划完成心得弹幕 ==========
  const renderReflectionModal = () => (
    <Modal visible={showReflectionModal} transparent animationType="slide">
      <View style={styles.reflectionOverlay}>
        <View style={[styles.reflectionCard, { backgroundColor: palette.cardBackground }]}>
          {/* 顶部拖拽条 */}
          <View style={[styles.reflectionHandle, { backgroundColor: palette.borderLight }]} />

          <View style={styles.reflectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ThemedText style={styles.reflectionCelebration}>🎉</ThemedText>
              <View>
                <ThemedText style={[styles.reflectionTitle, { color: palette.textPrimary }]}>太棒了！</ThemedText>
                <ThemedText style={[styles.reflectionSubtitle, { color: palette.textSecondary }]}>
                  完成了「{completedItem?.title || '计划'}」
                </ThemedText>
              </View>
            </View>
            <TouchableOpacity onPress={handleSkipReflection} style={styles.reflectionCloseBtn}>
              <FontAwesome6 name="xmark" size={18} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>

          <ThemedText style={[styles.reflectionPrompt, { color: palette.textSecondary }]}>
            此刻有什么想说的吗？记录下你的完成心得吧 ✨
          </ThemedText>

          {/* 心情选择 */}
          <View style={styles.reflectionMoodRow}>
            <ThemedText style={[styles.moodLabel, { color: palette.textSecondary }]}>此刻心情</ThemedText>
            <View style={styles.moodRow}>
              {MOODS.map(mood => (
                <TouchableOpacity
                  key={mood.emoji}
                  style={[styles.moodItemSmall, reflectionMood === mood.emoji && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
                  onPress={() => setReflectionMood(reflectionMood === mood.emoji ? '' : mood.emoji)}
                >
                  <ThemedText style={styles.moodEmojiSmall}>{mood.emoji}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* 心得输入 */}
          <TextInput
            style={[styles.reflectionInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
            placeholder="写下你的完成心得..."
            placeholderTextColor={palette.textSecondary + '60'}
            multiline
            value={reflectionText}
            onChangeText={setReflectionText}
            textAlignVertical="top"
            maxLength={500}
          />

          {/* 按钮区 */}
          <View style={styles.reflectionActions}>
            <TouchableOpacity
              style={[styles.reflectionSkipBtn, { borderColor: palette.borderLight }]}
              onPress={handleSkipReflection}
            >
              <ThemedText style={[styles.reflectionSkipText, { color: palette.textSecondary }]}>跳过</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.reflectionSaveBtn, { backgroundColor: reflectionText.trim() ? palette.primary : palette.borderLight }]}
              onPress={handleSaveReflection}
              disabled={reflectionSaving || !reflectionText.trim()}
            >
              {reflectionSaving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <FontAwesome6 name="paper-plane" size={14} color="#fff" />
              )}
              <ThemedText style={styles.reflectionSaveText}>
                {reflectionSaving ? '保存中...' : '保存心得'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderPhotoViewer = () => (
    <Modal visible={photoViewerVisible} transparent animationType="fade">
      <View style={styles.viewerOverlay}>
        <TouchableOpacity style={styles.viewerClose} onPress={() => setPhotoViewerVisible(false)}>
          <FontAwesome6 name="xmark" size={24} color="#fff" />
        </TouchableOpacity>
        {viewingPhoto && (
          <View style={styles.viewerContent}>
            {viewingPhoto.imageUri ? <Image source={{ uri: viewingPhoto.imageUri }} style={styles.viewerImage} resizeMode="contain" /> : null}
            <View style={styles.viewerInfo}>
              <ThemedText style={styles.viewerDate}>{dayjs(viewingPhoto.date).format('YYYY年M月D日')}</ThemedText>
              {viewingPhoto.caption ? <ThemedText style={styles.viewerCaption}>{viewingPhoto.caption}</ThemedText> : null}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );

  // ========== 微习惯管理弹窗 ==========
  const renderMicroManager = () => (
    <Modal visible={showMicroManager} transparent animationType="slide">
      <View style={styles.managerOverlay}>
        <View style={[styles.managerCard, { backgroundColor: palette.cardBackground }]}>
          <View style={styles.managerHeader}>
            <ThemedText style={[styles.managerTitle, { color: palette.textPrimary }]}>管理微习惯</ThemedText>
            <TouchableOpacity onPress={() => setShowMicroManager(false)}>
              <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* 现有习惯列表 */}
          <ScrollView style={styles.managerList} showsVerticalScrollIndicator={false}>
            {microHabits.map(habit => {
              const cat = MICRO_HABIT_CATEGORIES.find(c => c.id === habit.category);
              return (
                <View key={habit.id} style={[styles.managerItem, { backgroundColor: palette.background }]}>
                  <View style={[styles.managerItemColor, { backgroundColor: habit.color }]} />
                  <View style={styles.managerItemInfo}>
                    <ThemedText style={[styles.managerItemName, { color: palette.textPrimary }]}>{habit.name}</ThemedText>
                    <ThemedText style={[styles.managerItemMeta, { color: palette.textSecondary }]}>
                      {cat?.icon} {cat?.name} · 打卡 {habit.completedDates.length} 天
                    </ThemedText>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteMicroHabit(habit.id)}>
                    <FontAwesome6 name="trash-can" size={16} color="#E74C3C" />
                  </TouchableOpacity>
                </View>
              );
            })}
            {microHabits.length === 0 && (
              <View style={styles.emptyState}>
                <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>还没有微习惯，快来添加吧</ThemedText>
              </View>
            )}
          </ScrollView>

          {/* 添加新习惯 */}
          <View style={[styles.managerAddSection, { borderTopColor: palette.borderLight }]}>
            <TextInput
              style={[styles.managerInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
              placeholder="习惯名称（如：每天喝8杯水）"
              placeholderTextColor={palette.textSecondary + '60'}
              value={newHabitName}
              onChangeText={setNewHabitName}
              maxLength={20}
            />
            {/* 分类选择 */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.managerCategoryRow}>
              {MICRO_HABIT_CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.managerCategoryItem, {
                    backgroundColor: newHabitCategory === cat.id ? palette.primary + '20' : palette.background,
                    borderColor: newHabitCategory === cat.id ? palette.primary : palette.borderLight,
                  }]}
                  onPress={() => setNewHabitCategory(cat.id)}
                >
                  <ThemedText style={styles.managerCategoryIcon}>{cat.icon}</ThemedText>
                  <ThemedText style={[styles.managerCategoryName, { color: newHabitCategory === cat.id ? palette.primary : palette.textSecondary }]}>{cat.name}</ThemedText>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {/* 颜色选择 */}
            <View style={styles.managerColorRow}>
              {MICRO_HABIT_COLORS.map(color => (
                <TouchableOpacity
                  key={color}
                  style={[styles.managerColorDot, {
                    backgroundColor: color,
                    borderWidth: newHabitColor === color ? 3 : 0,
                    borderColor: palette.textPrimary,
                  }]}
                  onPress={() => setNewHabitColor(color)}
                />
              ))}
            </View>
            <TouchableOpacity style={[styles.managerAddBtn, { backgroundColor: palette.primary }]} onPress={handleAddMicroHabit}>
              <FontAwesome6 name="plus" size={14} color="#fff" />
              <ThemedText style={styles.managerAddBtnText}>添加习惯</ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // ========== Tab 按钮 ==========
  const tabs = [
    { key: 'plan' as const, icon: 'clipboard-list', label: '计划' },
    { key: 'checkin' as const, icon: 'calendar-check', label: '打卡' },
    { key: 'diary' as const, icon: 'pen-to-square', label: '碎碎念' },
    { key: 'photos' as const, icon: 'camera-retro', label: '照片' },
  ];

  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { backgroundColor: palette.cardBackground }]}>
        <ThemedText style={[styles.headerTitle, { color: palette.textPrimary }]}>成长日记</ThemedText>
        <ThemedText style={[styles.headerSubtitle, { color: palette.textSecondary }]}>{monthName} · 记录成长的每一天</ThemedText>
      </View>

      <View style={[styles.tabBar, { backgroundColor: palette.cardBackground, borderBottomColor: palette.borderLight }]}>
        {tabs.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tabItem, activeTab === tab.key && { borderBottomColor: palette.primary, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab(tab.key)}
          >
            <FontAwesome6 name={tab.icon} size={16} color={activeTab === tab.key ? palette.primary : palette.textSecondary} />
            <ThemedText style={[styles.tabLabel, { color: activeTab === tab.key ? palette.primary : palette.textSecondary }, activeTab === tab.key && styles.tabLabelActive]}>{tab.label}</ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[palette.primary]} />}
      >
        {activeTab === 'plan' && renderPlanTab()}
        {activeTab === 'checkin' && renderCheckInTab()}
        {activeTab === 'diary' && renderDiaryTab()}
        {activeTab === 'photos' && renderPhotosTab()}
        <View style={{ height: 40 }} />
      </ScrollView>

      {renderPhotoViewer()}
      {renderMicroManager()}
      {renderReflectionModal()}

      {/* 时间段选择器 */}
      <DateTimePickerModal
        isVisible={showStartTimePicker}
        mode="time"
        date={startTime || new Date()}
        onConfirm={handleStartTimeConfirm}
        onCancel={() => setShowStartTimePicker(false)}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        isDarkModeEnabled={isDark}
        locale="zh-CN"
        confirmTextIOS="确定"
        cancelTextIOS="取消"
        is24Hour={true}
        minuteInterval={5}
      />
      <DateTimePickerModal
        isVisible={showEndTimePicker}
        mode="time"
        date={endTime || new Date()}
        onConfirm={handleEndTimeConfirm}
        onCancel={() => setShowEndTimePicker(false)}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        isDarkModeEnabled={isDark}
        locale="zh-CN"
        confirmTextIOS="确定"
        cancelTextIOS="取消"
        is24Hour={true}
        minuteInterval={5}
      />
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 26, fontWeight: '800' },
  headerSubtitle: { fontSize: 13, marginTop: 4 },

  // Tab 导航
  tabBar: { flexDirection: 'row', paddingHorizontal: 8, borderBottomWidth: 1 },
  tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabLabel: { fontSize: 13, fontWeight: '500' },
  tabLabelActive: { fontWeight: '700' },

  // 内容
  scrollContent: { padding: 16, gap: 16 },
  tabContent: { gap: 16 },

  // 卡片通用
  card: { padding: 16, borderRadius: 16, gap: 12 },

  // 计划
  progressCard: { padding: 16, borderRadius: 16, gap: 12 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  progressText: { fontSize: 13, fontWeight: '600' },
  progressBarBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  planList: { gap: 8 },
  planItem: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, borderRadius: 12, gap: 10 },
  planCheckbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  planItemContent: { flex: 1, gap: 6 },
  planItemTitle: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  planItemCompleted: { textDecorationLine: 'line-through' },
  planItemMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  priorityText: { fontSize: 10, fontWeight: '700' },
  planItemSubject: { fontSize: 11 },
  planItemTime: { fontSize: 11 },

  // 打卡
  checkInHero: { padding: 24, borderRadius: 20, alignItems: 'center', gap: 16 },
  checkInHeroTop: { alignItems: 'center', gap: 4 },
  checkInHeroNumber: { fontSize: 56, fontWeight: '800' },
  checkInHeroLabel: { fontSize: 14, fontWeight: '500' },
  checkInButton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 30 },
  checkInButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 4 },
  weekDay: { alignItems: 'center', gap: 6 },
  weekDayLabel: { fontSize: 11 },
  weekDayCircle: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  weekDayDate: { fontSize: 12, fontWeight: '500' },
  weekDayToday: { fontWeight: '800' },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-around' },
  statItem: { alignItems: 'center', gap: 6 },
  statNumber: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11 },

  // 微习惯
  microHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  microHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  microManageBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  microManageBtnText: { fontSize: 12, fontWeight: '600' },
  microList: { gap: 12, marginTop: 4 },
  microItem: { padding: 14, borderRadius: 14, gap: 12 },
  microItemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  microItemInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  microItemIcon: { fontSize: 22 },
  microItemName: { fontSize: 15, fontWeight: '600' },
  microItemCycle: { fontSize: 11, marginTop: 2 },
  microDots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  microDot: { width: 20, height: 20, borderRadius: 10 },
  microCheckBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  microCheckText: { fontSize: 13, fontWeight: '600' },

  // 日记
  diaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  diaryDate: { fontSize: 13, marginTop: 4 },
  diaryMoodDisplay: { fontSize: 36 },
  moodLabel: { fontSize: 13, marginTop: 4 },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moodItem: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', gap: 2 },
  moodEmoji: { fontSize: 22 },
  moodName: { fontSize: 10 },
  diaryInput: { minHeight: 120, borderRadius: 12, borderWidth: 1, padding: 14, fontSize: 14, lineHeight: 22 },
  saveDiaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  saveDiaryText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  // 月日历
  calendarNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calendarNavBtn: { padding: 8 },
  calendarTitle: { fontSize: 17, fontWeight: '700' },
  calendarSubtitle: { fontSize: 12, textAlign: 'center' },
  calendarWeekHeader: { flexDirection: 'row', marginTop: 8 },
  calendarWeekCell: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  calendarWeekLabel: { fontSize: 11, fontWeight: '600' },
  calendarWeekRow: { flexDirection: 'row' },
  calendarDayCell: { flex: 1, aspectRatio: 0.9, alignItems: 'center', justifyContent: 'center', borderRadius: 8, gap: 2 },
  calendarDayText: { fontSize: 14, fontWeight: '500' },
  calendarDot: { width: 5, height: 5, borderRadius: 3 },

  // 日记详情弹窗
  diaryModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  diaryModalCard: { width: '100%', maxHeight: '70%', borderRadius: 20, padding: 20, gap: 12 },
  diaryModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diaryModalDate: { fontSize: 16, fontWeight: '700' },
  diaryModalMood: { fontSize: 40, textAlign: 'center' },
  diaryModalContent: { maxHeight: 300 },
  diaryModalText: { fontSize: 15, lineHeight: 24 },

  // 照片
  photosHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  photosCount: { fontSize: 13 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photoItem: { width: '31%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' },
  photoImage: { width: '100%', height: '100%' },
  photoPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  photoOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.4)', paddingHorizontal: 6, paddingVertical: 3 },
  photoDate: { color: '#fff', fontSize: 10, fontWeight: '600' },
  addPhotoButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed' },
  addPhotoText: { fontSize: 14, fontWeight: '600' },

  // 通用
  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 10 },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },

  // 照片查看器
  viewerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center' },
  viewerClose: { position: 'absolute', top: 50, right: 24, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  viewerContent: { width: '90%', alignItems: 'center', gap: 16 },
  viewerImage: { width: '100%', height: 300, borderRadius: 12 },
  viewerInfo: { alignItems: 'center', gap: 4 },
  viewerDate: { color: '#fff', fontSize: 16, fontWeight: '600' },
  viewerCaption: { color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center' },

  // 微习惯管理弹窗
  managerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  managerCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%', gap: 16 },
  managerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  managerTitle: { fontSize: 18, fontWeight: '700' },
  managerList: { maxHeight: 200 },
  managerItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, gap: 12, marginBottom: 8 },
  managerItemColor: { width: 8, height: 32, borderRadius: 4 },
  managerItemInfo: { flex: 1 },
  managerItemName: { fontSize: 14, fontWeight: '600' },
  managerItemMeta: { fontSize: 11, marginTop: 2 },
  managerAddSection: { gap: 12, paddingTop: 16, borderTopWidth: 1 },
  managerInput: { padding: 12, borderRadius: 10, borderWidth: 1, fontSize: 14 },
  managerCategoryRow: { flexDirection: 'row', gap: 8 },
  managerCategoryItem: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, gap: 4 },
  managerCategoryIcon: { fontSize: 16 },
  managerCategoryName: { fontSize: 11 },
  managerColorRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  managerColorDot: { width: 28, height: 28, borderRadius: 14 },
  managerAddBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12 },
  managerAddBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  // ====== 计划创建 ======
  emptySubText: { fontSize: 12, textAlign: 'center' },
  planCreateButtons: { gap: 12, width: '100%', paddingTop: 8 },
  planCreateBtn: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, gap: 14 },
  planCreateBtnContent: { flex: 1 },
  planCreateBtnTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  planCreateBtnSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  planActions: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  planActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  planActionText: { fontSize: 13, fontWeight: '600' },

  // AI 模式
  aiNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14 },
  aiNavBack: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aiNavTitle: { fontSize: 14, fontWeight: '600' },
  aiNavLabel: { fontSize: 15, fontWeight: '700' },
  aiChatArea: { flex: 1, maxHeight: 400 },
  aiChatContent: { paddingVertical: 12, gap: 12 },
  aiMsgRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 8, gap: 6 },
  aiMsgUser: { justifyContent: 'flex-end' },
  aiMsgAi: { justifyContent: 'flex-start' },
  aiMsgIcon: { marginTop: 4 },
  aiMsgBubble: { maxWidth: '82%', padding: 12, borderRadius: 16 },
  aiMsgText: { fontSize: 14, lineHeight: 20 },
  aiFooter: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8, borderTopWidth: 1 },
  aiInput: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, fontSize: 14, maxHeight: 80 },
  aiSendBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  aiAdoptBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12 },
  aiAdoptText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  aiRejectBtn: { paddingHorizontal: 20, paddingVertical: 14, borderRadius: 12, borderWidth: 1 },
  aiRejectText: { fontSize: 14 },

  // 手动模式
  manualRow: { flexDirection: 'row', gap: 10 },
  manualHalf: { flex: 1 },
  manualLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  manualInput: { padding: 10, borderRadius: 10, borderWidth: 1, fontSize: 14 },
  priorityRow: { flexDirection: 'row', gap: 6 },
  priorityOption: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8, borderWidth: 1 },
  priorityOptionText: { fontSize: 13 },
  manualAddBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed' },
  manualAddText: { fontSize: 13, fontWeight: '600' },
  publicityToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, alignSelf: 'flex-start' },
  publicityToggleText: { fontSize: 13, fontWeight: '600' },
  timeSlotRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeSlotBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5 },
  timeSlotText: { fontSize: 14, fontWeight: '600' },
  timeSlotSeparator: { fontSize: 14, fontWeight: '700' },
  manualSaveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, marginTop: 4 },
  manualSaveText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // 今日碎碎念列表
  diaryCount: { fontSize: 12 },
  todayDiaryList: { paddingTop: 12, borderTopWidth: 1, marginTop: 4 },
  todayDiaryListHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  todayDiaryListTitle: { fontSize: 14, fontWeight: '600' },
  todayDiaryItems: { gap: 8, marginTop: 8 },
  todayDiaryItem: { padding: 12, borderRadius: 12, gap: 8 },
  todayDiaryItemHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayDiaryItemMood: { fontSize: 20 },
  todayDiaryItemContent: { fontSize: 13, lineHeight: 20 },
  diaryTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  diaryTagText: { fontSize: 10, fontWeight: '600' },
  diaryPlanTitle: { fontSize: 11, maxWidth: 120 },
  diaryTime: { fontSize: 11 },

  // 日记详情弹窗
  diaryModalCount: { fontSize: 12 },
  diaryModalEntry: { gap: 6 },
  diaryModalEntryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diaryModalMoodSmall: { fontSize: 20 },
  diaryModalTime: { fontSize: 11 },
  diaryModalPlanTitle: { fontSize: 12, marginTop: 2 },

  // 计划完成心得弹幕
  reflectionOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  reflectionCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16 },
  reflectionHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  reflectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reflectionCelebration: { fontSize: 32 },
  reflectionTitle: { fontSize: 18, fontWeight: '700' },
  reflectionSubtitle: { fontSize: 13, marginTop: 2 },
  reflectionCloseBtn: { padding: 4 },
  reflectionPrompt: { fontSize: 14, lineHeight: 20 },
  reflectionMoodRow: { gap: 8 },
  moodItemSmall: { padding: 6, borderRadius: 8, borderWidth: 1, borderColor: 'transparent' },
  moodEmojiSmall: { fontSize: 18 },
  reflectionInput: { minHeight: 100, borderRadius: 12, borderWidth: 1, padding: 14, fontSize: 14, lineHeight: 22 },
  reflectionActions: { flexDirection: 'row', gap: 10 },
  reflectionSkipBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  reflectionSkipText: { fontSize: 14, fontWeight: '600' },
  reflectionSaveBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  reflectionSaveText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
