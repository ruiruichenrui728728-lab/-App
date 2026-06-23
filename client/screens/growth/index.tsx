/**
 * 成长日记 - 仪表盘布局
 * 单页展示：顶部问候 + 快捷入口卡片 + 成长进度环 + 心情日记 + 微习惯打卡 + 成就徽章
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
  FlatList,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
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
import type { DailyPlan, PlanItem } from '@/utils/dailyPlanStorage';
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

// ==================== 成就徽章数据 ====================
const ACHIEVEMENTS = [
  { id: 'checkin_7', icon: '🔥', label: '连续7天', desc: '连续打卡7天', color: '#FF6B6B' },
  { id: 'checkin_30', icon: '⭐', label: '满月达人', desc: '连续打卡30天', color: '#FECA57' },
  { id: 'diary_10', icon: '📝', label: '日记10篇', desc: '写了10篇碎碎念', color: '#54A0FF' },
  { id: 'habit_3', icon: '🌱', label: '习惯达人', desc: '同时培养3个微习惯', color: '#5F27CD' },
  { id: 'plan_50', icon: '🎯', label: '计划大师', desc: '完成50个计划项', color: '#1DD1A1' },
  { id: 'photo_5', icon: '📸', label: '记录者', desc: '记录5个美好瞬间', color: '#FF9FF3' },
];

// ==================== 辅助：获取周几 ====================
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export default function GrowthDiaryScreen() {
  const { palette } = useSkin();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const today = dayjs().format('YYYY-MM-DD');
  const todayDate = dayjs();

  // ========== 状态 ==========
  const [refreshing, setRefreshing] = useState(false);

  // 计划
  const [todayPlan, setTodayPlan] = useState<DailyPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(true);

  // 打卡
  const [consecutiveDays, setConsecutiveDays] = useState(0);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [weeklyCheckInDays, setWeeklyCheckInDays] = useState<string[]>([]);
  const [totalCompletedTasks, setTotalCompletedTasks] = useState(0);
  const [checkingIn, setCheckingIn] = useState(false);

  // 微习惯
  const [microHabits, setMicroHabits] = useState<MicroHabit[]>([]);

  // 日记
  const [todayDiaries, setTodayDiaries] = useState<DiaryEntry[]>([]);
  const [diaryText, setDiaryText] = useState('');
  const [selectedMood, setSelectedMood] = useState('');
  const [diaryDates, setDiaryDates] = useState<string[]>([]);

  // 照片
  const [recentPhotos, setRecentPhotos] = useState<PhotoMemory[]>([]);

  // 弹窗
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [showDiaryModal, setShowDiaryModal] = useState(false);
  const [showHabitModal, setShowHabitModal] = useState(false);
  const [showReflectionModal, setShowReflectionModal] = useState(false);
  const [showHabitCheckInModal, setShowHabitCheckInModal] = useState(false);
  const [reflectionText, setReflectionText] = useState('');
  const [reflectionMood, setReflectionMood] = useState('');
  const [completedItem, setCompletedItem] = useState<PlanItem | null>(null);
  const [reflectionSaving, setReflectionSaving] = useState(false);

  // 微习惯打卡验证
  const [checkInHabit, setCheckInHabit] = useState<MicroHabit | null>(null);
  const [checkInImages, setCheckInImages] = useState<string[]>([]);
  const [checkInNote, setCheckInNote] = useState('');
  const [checkInSaving, setCheckInSaving] = useState(false);

  // 成就
  const [achievements, setAchievements] = useState<string[]>([]);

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

      const diaryList = Array.isArray(diary) ? diary : [];
      setTodayDiaries(diaryList);
      setDiaryText('');
      setSelectedMood('');
      setDiaryDates(Array.isArray(diaryDatesList) ? diaryDatesList : []);

      setRecentPhotos(Array.isArray(photos) ? photos : []);
      setMicroHabits(Array.isArray(habits) ? habits : []);

      // 计算成就
      const earnedAchievements: string[] = [];
      if (consecutiveDays >= 7) earnedAchievements.push('checkin_7');
      if (consecutiveDays >= 30) earnedAchievements.push('checkin_30');
      if (diaryDatesList.length >= 10) earnedAchievements.push('diary_10');
      if (habits.length >= 3) earnedAchievements.push('habit_3');
      if (totalCompletedTasks >= 50) earnedAchievements.push('plan_50');
      if (photos.length >= 5) earnedAchievements.push('photo_5');
      setAchievements(earnedAchievements);
    } catch (error) {
      console.error('加载成长数据失败:', error);
      setPlanLoading(false);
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

    if (isCompleting) {
      setCompletedItem(item);
      setReflectionText('');
      setReflectionMood('');
      setShowReflectionModal(true);
    }
  };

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

  const handleSkipReflection = () => {
    setShowReflectionModal(false);
    setCompletedItem(null);
    setReflectionText('');
    setReflectionMood('');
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
          if (updated.length === 0) {
            setDiaryDates(prev => prev.filter(d => d !== today));
          }
        },
      },
    ]);
  };

  // ========== 微习惯操作 ==========
  // 打开打卡验证弹窗
  const handleOpenCheckInModal = (habit: MicroHabit) => {
    const isChecked = habit.completedDates.includes(today);
    if (isChecked) {
      // 今天已打卡 → 确认是否取消
      Alert.alert('取消打卡', `确定要取消「${habit.name}」今日的打卡记录吗？`, [
        { text: '算了', style: 'cancel' },
        {
          text: '确定取消', style: 'destructive',
          onPress: async () => {
            await MicroHabitStorage.checkIn(habit.id);
            const updated = await MicroHabitStorage.getHabits();
            setMicroHabits(updated);
          },
        },
      ]);
      return;
    }
    // 打开验证弹窗
    setCheckInHabit(habit);
    setCheckInImages([]);
    setCheckInNote('');
    setShowHabitCheckInModal(true);
  };

  // 从相册选择图片
  const handlePickImage = async () => {
    if (checkInImages.length >= 4) {
      Alert.alert('提示', '最多上传4张图片');
      return;
    }
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相册权限才能上传图片');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsMultipleSelection: true,
        selectionLimit: 4 - checkInImages.length,
      });
      if (!result.canceled && result.assets) {
        const uris = result.assets.map(a => a.uri);
        setCheckInImages(prev => [...prev, ...uris].slice(0, 4));
      }
    } catch (e) {
      Alert.alert('错误', '选择图片失败');
    }
  };

  // 拍照
  const handleTakePhoto = async () => {
    if (checkInImages.length >= 4) {
      Alert.alert('提示', '最多上传4张图片');
      return;
    }
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相机权限才能拍照');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
      });
      if (!result.canceled && result.assets) {
        setCheckInImages(prev => [...prev, result.assets[0].uri].slice(0, 4));
      }
    } catch (e) {
      Alert.alert('错误', '拍照失败');
    }
  };

  // 移除图片
  const handleRemoveImage = (index: number) => {
    setCheckInImages(prev => prev.filter((_, i) => i !== index));
  };

  // 提交打卡验证
  const handleSubmitCheckIn = async () => {
    if (!checkInHabit) return;
    if (checkInImages.length === 0 && !checkInNote.trim()) {
      Alert.alert('提示', '请至少上传一张图片或填写文字说明作为打卡证明');
      return;
    }
    setCheckInSaving(true);
    try {
      await MicroHabitStorage.checkIn(checkInHabit.id, {
        images: checkInImages,
        note: checkInNote.trim(),
      });
      const updated = await MicroHabitStorage.getHabits();
      setMicroHabits(updated);
      setShowHabitCheckInModal(false);
      setCheckInHabit(null);
      setCheckInImages([]);
      setCheckInNote('');
      Alert.alert('✅ 打卡成功', `「${checkInHabit.name}」今日已完成！`);
    } catch {
      Alert.alert('打卡失败', '请稍后重试');
    } finally {
      setCheckInSaving(false);
    }
  };

  // ========== 计算 ==========
  const planCompletedCount = todayPlan?.items.filter(i => i.completed).length || 0;
  const planTotalCount = todayPlan?.items.length || 0;
  const planProgress = planTotalCount > 0 ? Math.round((planCompletedCount / planTotalCount) * 100) : 0;

  const diaryCountThisMonth = diaryDates.filter(d => d.startsWith(todayDate.format('YYYY-MM'))).length;
  const photoCountThisMonth = recentPhotos.filter(p => p.date.startsWith(todayDate.format('YYYY-MM'))).length;

  // 总成长进度（综合计算）
  const totalGrowthProgress = useMemo(() => {
    let score = 0;
    if (checkedInToday) score += 25;
    if (planTotalCount > 0) score += Math.min(planProgress * 0.25, 25);
    if (todayDiaries.length > 0) score += 15;
    if (microHabits.some(h => h.completedDates.includes(today))) score += 15;
    if (consecutiveDays > 0) score += Math.min(consecutiveDays, 20);
    return Math.min(Math.round(score), 100);
  }, [checkedInToday, planProgress, planTotalCount, todayDiaries, microHabits, consecutiveDays, today]);

  const weekStart = todayDate.startOf('week');
  const greeting = useMemo(() => {
    const hour = todayDate.hour();
    if (hour < 6) return '夜深了';
    if (hour < 9) return '早上好';
    if (hour < 12) return '上午好';
    if (hour < 14) return '中午好';
    if (hour < 18) return '下午好';
    if (hour < 22) return '晚上好';
    return '夜深了';
  }, []);

  // ========== 渲染：顶部问候区 ==========
  const renderHeader = () => (
    <View style={styles.headerSection}>
      <View style={styles.headerTop}>
        <View style={styles.headerLeft}>
          <ThemedText style={[styles.greeting, { color: palette.textPrimary }]}>
            {greeting} 👋
          </ThemedText>
          <ThemedText style={[styles.dateDisplay, { color: palette.textSecondary }]}>
            {todayDate.format('YYYY年M月D日')} · 星期{WEEKDAYS[todayDate.day()]}
          </ThemedText>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.headerBtn} onPress={handleCheckIn} disabled={checkingIn}>
            <View style={[styles.checkinCircle, {
              backgroundColor: checkedInToday ? '#27AE6015' : palette.primaryLight,
              borderColor: checkedInToday ? '#27AE60' : palette.primary,
            }]}>
              {checkingIn ? (
                <ActivityIndicator size="small" color={palette.primary} />
              ) : (
                <FontAwesome6 name={checkedInToday ? 'circle-check' : 'hand-sparkles'} size={20} color={checkedInToday ? '#27AE60' : palette.primary} />
              )}
            </View>
            <ThemedText style={[styles.checkinLabel, { color: checkedInToday ? '#27AE60' : palette.primary }]}>
              {checkedInToday ? '已打卡' : '打卡'}
            </ThemedText>
          </TouchableOpacity>
        </View>
      </View>
      {/* 连续打卡天数 */}
      <View style={[styles.streakBar, { backgroundColor: palette.primary + '10' }]}>
        <FontAwesome6 name="fire" size={16} color="#FF6B6B" />
        <ThemedText style={[styles.streakText, { color: palette.textPrimary }]}>
          连续打卡 <ThemedText style={[styles.streakNumber, { color: palette.primary }]}>{consecutiveDays}</ThemedText> 天
        </ThemedText>
        {consecutiveDays >= 7 && <ThemedText style={styles.streakEmoji}>🔥</ThemedText>}
      </View>
    </View>
  );

  // ========== 渲染：四个快捷入口 ==========
  const renderQuickActions = () => (
    <View style={styles.quickActions}>
      <TouchableOpacity
        style={[styles.quickActionCard, { backgroundColor: palette.primary + '12' }]}
        onPress={() => setShowPlanModal(true)}
      >
        <View style={[styles.quickIconCircle, { backgroundColor: palette.primary + '25' }]}>
          <FontAwesome6 name="clipboard-list" size={20} color={palette.primary} />
        </View>
        <ThemedText style={[styles.quickLabel, { color: palette.textPrimary }]}>今日计划</ThemedText>
        <ThemedText style={[styles.quickCount, { color: palette.primary }]}>
          {planTotalCount > 0 ? `${planCompletedCount}/${planTotalCount}` : '待制定'}
        </ThemedText>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.quickActionCard, { backgroundColor: '#27AE6012' }]}
        onPress={() => setShowHabitModal(true)}
      >
        <View style={[styles.quickIconCircle, { backgroundColor: '#27AE6025' }]}>
          <FontAwesome6 name="seedling" size={20} color="#27AE60" />
        </View>
        <ThemedText style={[styles.quickLabel, { color: palette.textPrimary }]}>微习惯</ThemedText>
        <ThemedText style={[styles.quickCount, { color: '#27AE60' }]}>
          {microHabits.length} 个
        </ThemedText>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.quickActionCard, { backgroundColor: '#F39C1212' }]}
        onPress={() => {}}
      >
        <View style={[styles.quickIconCircle, { backgroundColor: '#F39C1225' }]}>
          <FontAwesome6 name="trophy" size={20} color="#F39C12" />
        </View>
        <ThemedText style={[styles.quickLabel, { color: palette.textPrimary }]}>成就</ThemedText>
        <ThemedText style={[styles.quickCount, { color: '#F39C12' }]}>
          {achievements.length}/{ACHIEVEMENTS.length}
        </ThemedText>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.quickActionCard, { backgroundColor: '#9B59B612' }]}
        onPress={() => setShowDiaryModal(true)}
      >
        <View style={[styles.quickIconCircle, { backgroundColor: '#9B59B625' }]}>
          <FontAwesome6 name="pen-to-square" size={20} color="#9B59B6" />
        </View>
        <ThemedText style={[styles.quickLabel, { color: palette.textPrimary }]}>碎碎念</ThemedText>
        <ThemedText style={[styles.quickCount, { color: '#9B59B6' }]}>
          {diaryCountThisMonth} 篇
        </ThemedText>
      </TouchableOpacity>
    </View>
  );

  // ========== 渲染：成长进度环 ==========
  const renderGrowthProgress = () => {
    const size = 140;
    const strokeWidth = 10;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const progressOffset = circumference - (totalGrowthProgress / 100) * circumference;

    return (
      <View style={[styles.growthCard, { backgroundColor: palette.cardBackground }]}>
        <ThemedText style={[styles.growthTitle, { color: palette.textPrimary }]}>🌳 今日成长进度</ThemedText>
        <View style={styles.growthContent}>
          {/* 进度环 */}
          <View style={styles.progressRingContainer}>
            <View style={styles.progressRingWrapper}>
              {/* 背景环 */}
              <View style={[styles.progressRingBg, {
                width: size, height: size, borderRadius: size / 2,
                borderWidth: strokeWidth, borderColor: palette.borderLight,
              }]} />
              {/* 进度环 - 使用简单方式模拟 */}
              <View style={[styles.progressRingFill, {
                width: size, height: size, borderRadius: size / 2,
                borderWidth: strokeWidth, borderColor: palette.primary,
                // 用 clip 模拟进度
              }]}>
                <View style={[styles.progressRingClip, {
                  width: size, height: size / 2,
                  transform: [{ rotate: `${(totalGrowthProgress / 100) * 360}deg` }],
                }]}>
                  <View style={[styles.progressRingClipInner, {
                    width: size, height: size,
                    borderRadius: size / 2,
                    borderWidth: strokeWidth,
                    borderColor: palette.primary,
                    top: -(size / 2),
                  }]} />
                </View>
              </View>
              {/* 中心文字 */}
              <View style={styles.progressRingCenter}>
                <ThemedText style={[styles.progressPercent, { color: palette.primary }]}>{totalGrowthProgress}%</ThemedText>
                <ThemedText style={[styles.progressLabel, { color: palette.textSecondary }]}>成长度</ThemedText>
              </View>
            </View>
          </View>
          {/* 统计数字 */}
          <View style={styles.growthStats}>
            <View style={styles.growthStatItem}>
              <FontAwesome6 name="list-check" size={14} color={palette.primary} />
              <ThemedText style={[styles.growthStatValue, { color: palette.textPrimary }]}>{totalCompletedTasks}</ThemedText>
              <ThemedText style={[styles.growthStatLabel, { color: palette.textSecondary }]}>完成任务</ThemedText>
            </View>
            <View style={styles.growthStatItem}>
              <FontAwesome6 name="pen-to-square" size={14} color="#9B59B6" />
              <ThemedText style={[styles.growthStatValue, { color: palette.textPrimary }]}>{diaryCountThisMonth}</ThemedText>
              <ThemedText style={[styles.growthStatLabel, { color: palette.textSecondary }]}>本月日记</ThemedText>
            </View>
            <View style={styles.growthStatItem}>
              <FontAwesome6 name="camera-retro" size={14} color="#E74C3C" />
              <ThemedText style={[styles.growthStatValue, { color: palette.textPrimary }]}>{photoCountThisMonth}</ThemedText>
              <ThemedText style={[styles.growthStatLabel, { color: palette.textSecondary }]}>美好瞬间</ThemedText>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // ========== 渲染：本周打卡 ==========
  const renderWeeklyCheckIn = () => (
    <View style={[styles.sectionCard, { backgroundColor: palette.cardBackground }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <FontAwesome6 name="calendar-check" size={16} color={palette.primary} />
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>本周打卡</ThemedText>
        </View>
        <ThemedText style={[styles.sectionMore, { color: palette.textSecondary }]}>
          {weeklyCheckInDays.length}/7 天
        </ThemedText>
      </View>
      <View style={styles.weekRow}>
        {Array.from({ length: 7 }).map((_, i) => {
          const d = weekStart.add(i, 'day');
          const dateStr = d.format('YYYY-MM-DD');
          const isChecked = weeklyCheckInDays.includes(dateStr);
          const isTodayCell = dateStr === today;
          return (
            <View key={i} style={styles.weekDay}>
              <ThemedText style={[styles.weekDayLabel, { color: palette.textSecondary }]}>{WEEKDAYS[i]}</ThemedText>
              <View style={[styles.weekDayCircle, {
                backgroundColor: isChecked ? '#27AE60' : 'transparent',
                borderColor: isChecked ? '#27AE60' : isTodayCell ? palette.primary : palette.borderLight,
                borderWidth: isTodayCell && !isChecked ? 2 : 1,
              }]}>
                {isChecked && <FontAwesome6 name="check" size={10} color="#fff" />}
                {!isChecked && isTodayCell && <ThemedText style={styles.weekDayTodayDot}>·</ThemedText>}
              </View>
              <ThemedText style={[styles.weekDayDate, { color: isTodayCell ? palette.primary : palette.textSecondary }]}>
                {d.date()}
              </ThemedText>
            </View>
          );
        })}
      </View>
    </View>
  );

  // ========== 渲染：今日碎碎念 ==========
  const renderTodayDiary = () => (
    <View style={[styles.sectionCard, { backgroundColor: palette.cardBackground }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <FontAwesome6 name="feather" size={16} color="#9B59B6" />
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>今日碎碎念</ThemedText>
        </View>
        <TouchableOpacity onPress={() => setShowDiaryModal(true)}>
          <ThemedText style={[styles.sectionMore, { color: palette.primary }]}>写一条</ThemedText>
        </TouchableOpacity>
      </View>
      {todayDiaries.length > 0 ? (
        <View style={styles.diaryList}>
          {todayDiaries.slice(0, 3).map(entry => (
            <View key={entry.id} style={[styles.diaryItem, { backgroundColor: palette.background }]}>
              <View style={styles.diaryItemHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {entry.mood && <ThemedText style={styles.diaryMoodSmall}>{entry.mood}</ThemedText>}
                  {entry.source === 'plan' && (
                    <View style={[styles.diaryTag, { backgroundColor: palette.primary + '20' }]}>
                      <ThemedText style={[styles.diaryTagText, { color: palette.primary }]}>心得</ThemedText>
                    </View>
                  )}
                </View>
                <ThemedText style={[styles.diaryTime, { color: palette.textSecondary + '70' }]}>
                  {dayjs(entry.createdAt).format('HH:mm')}
                </ThemedText>
              </View>
              <ThemedText style={[styles.diaryContent, { color: palette.textPrimary }]} numberOfLines={2}>
                {entry.content}
              </ThemedText>
            </View>
          ))}
          {todayDiaries.length > 3 && (
            <TouchableOpacity onPress={() => setShowDiaryModal(true)}>
              <ThemedText style={[styles.viewAll, { color: palette.primary }]}>
                查看全部 {todayDiaries.length} 条
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <View style={styles.emptyMini}>
          <ThemedText style={[styles.emptyMiniText, { color: palette.textSecondary }]}>今天还没写碎碎念</ThemedText>
        </View>
      )}
    </View>
  );

  // ========== 渲染：微习惯打卡 ==========
  const renderMicroHabits = () => (
    <View style={[styles.sectionCard, { backgroundColor: palette.cardBackground }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <FontAwesome6 name="seedling" size={16} color="#27AE60" />
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>微习惯打卡</ThemedText>
        </View>
        <TouchableOpacity onPress={() => setShowHabitModal(true)}>
          <ThemedText style={[styles.sectionMore, { color: palette.primary }]}>管理</ThemedText>
        </TouchableOpacity>
      </View>
      {microHabits.length > 0 ? (
        <View style={styles.habitList}>
          {microHabits.map(habit => {
            const isChecked = habit.completedDates.includes(today);
            const categoryInfo = MICRO_HABIT_CATEGORIES.find(c => c.id === habit.category);
            const proof = habit.proofs?.find(p => p.date === today);
            return (
              <TouchableOpacity
                key={habit.id}
                style={[styles.habitItem, { backgroundColor: habit.color + '10', borderColor: isChecked ? habit.color + '60' : 'transparent' }]}
                onPress={() => handleOpenCheckInModal(habit)}
              >
                <View style={[styles.habitDot, { backgroundColor: isChecked ? habit.color : palette.borderLight }]}>
                  {isChecked && <FontAwesome6 name="check" size={8} color="#fff" />}
                </View>
                <ThemedText style={styles.habitIcon}>{categoryInfo?.icon || '🌱'}</ThemedText>
                <ThemedText style={[styles.habitName, { color: palette.textPrimary }]} numberOfLines={1}>
                  {habit.name}
                </ThemedText>
                {isChecked && proof && (proof.images.length > 0 || proof.note) && (
                  <FontAwesome6 name="camera-retro" size={10} color={habit.color + '80'} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyMini}>
          <ThemedText style={[styles.emptyMiniText, { color: palette.textSecondary }]}>还没有微习惯，点击"管理"添加</ThemedText>
        </View>
      )}
    </View>
  );

  // ========== 渲染：成就徽章 ==========
  const renderAchievements = () => (
    <View style={[styles.sectionCard, { backgroundColor: palette.cardBackground }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <FontAwesome6 name="trophy" size={16} color="#F39C12" />
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>成就徽章</ThemedText>
        </View>
        <ThemedText style={[styles.sectionMore, { color: palette.textSecondary }]}>
          {achievements.length}/{ACHIEVEMENTS.length}
        </ThemedText>
      </View>
      <View style={styles.achievementGrid}>
        {ACHIEVEMENTS.map(ach => {
          const earned = achievements.includes(ach.id);
          return (
            <View key={ach.id} style={[styles.achievementItem, {
              opacity: earned ? 1 : 0.35,
              backgroundColor: earned ? ach.color + '15' : palette.background,
              borderColor: earned ? ach.color + '40' : palette.borderLight,
            }]}>
              <ThemedText style={styles.achievementIcon}>{ach.icon}</ThemedText>
              <ThemedText style={[styles.achievementLabel, { color: earned ? palette.textPrimary : palette.textSecondary }]}>
                {ach.label}
              </ThemedText>
              {earned && (
                <View style={[styles.achievementBadge, { backgroundColor: ach.color }]}>
                  <FontAwesome6 name="check" size={6} color="#fff" />
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );

  // ========== 渲染：今日计划区域 ==========
  const renderTodayPlan = () => (
    <View style={[styles.sectionCard, { backgroundColor: palette.cardBackground }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <FontAwesome6 name="clipboard-list" size={16} color={palette.primary} />
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>今日计划</ThemedText>
        </View>
        <TouchableOpacity onPress={() => setShowPlanModal(true)}>
          <ThemedText style={[styles.sectionMore, { color: palette.primary }]}>
            {planTotalCount > 0 ? `${planCompletedCount}/${planTotalCount}` : '制定'}
          </ThemedText>
        </TouchableOpacity>
      </View>
      {planLoading ? (
        <View style={styles.emptyMini}><ActivityIndicator size="small" color={palette.primary} /></View>
      ) : todayPlan && todayPlan.items.length > 0 ? (
        <>
          {/* 进度条 */}
          <View style={[styles.miniProgressBarBg, { backgroundColor: palette.borderLight }]}>
            <View style={[styles.miniProgressBarFill, { width: `${planProgress}%`, backgroundColor: palette.primary }]} />
          </View>
          {/* 任务列表 */}
          <View style={styles.planList}>
            {todayPlan.items.slice(0, 3).map(item => (
              <TouchableOpacity
                key={item.id}
                style={[styles.planItem, { backgroundColor: item.completed ? palette.primary + '08' : palette.background }]}
                onPress={() => handleTogglePlanItem(item.id)}
              >
                <View style={[styles.planCheckbox, {
                  borderColor: item.completed ? palette.primary : palette.textSecondary + '40',
                  backgroundColor: item.completed ? palette.primary : 'transparent',
                }]}>
                  {item.completed && <FontAwesome6 name="check" size={9} color="#fff" />}
                </View>
                <ThemedText
                  style={[styles.planItemTitle, {
                    color: item.completed ? palette.textSecondary : palette.textPrimary,
                    textDecorationLine: item.completed ? 'line-through' : 'none',
                  }]}
                  numberOfLines={1}
                >
                  {item.title}
                </ThemedText>
                {item.priority === 'high' && (
                  <View style={[styles.priorityDot, { backgroundColor: '#E74C3C' }]} />
                )}
              </TouchableOpacity>
            ))}
            {todayPlan.items.length > 3 && (
              <TouchableOpacity onPress={() => setShowPlanModal(true)}>
                <ThemedText style={[styles.viewAll, { color: palette.primary }]}>
                  查看全部 {todayPlan.items.length} 项
                </ThemedText>
              </TouchableOpacity>
            )}
          </View>
        </>
      ) : (
        <View style={styles.emptyMini}>
          <ThemedText style={[styles.emptyMiniText, { color: palette.textSecondary }]}>今天还没有计划</ThemedText>
        </View>
      )}
    </View>
  );

  // ========== 渲染：美好瞬间 ==========
  const renderPhotos = () => (
    <View style={[styles.sectionCard, { backgroundColor: palette.cardBackground }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <FontAwesome6 name="camera-retro" size={16} color="#E74C3C" />
          <ThemedText style={[styles.sectionTitle, { color: palette.textPrimary }]}>美好瞬间</ThemedText>
        </View>
        <ThemedText style={[styles.sectionMore, { color: palette.textSecondary }]}>{recentPhotos.length} 张</ThemedText>
      </View>
      {recentPhotos.length > 0 ? (
        <View style={styles.photoGrid}>
          {recentPhotos.slice(0, 6).map(photo => (
            <View key={photo.id} style={[styles.photoItem, { backgroundColor: palette.borderLight }]}>
              {photo.imageUri ? (
                <Image source={{ uri: photo.imageUri }} style={styles.photoImage} />
              ) : (
                <FontAwesome6 name="image" size={20} color={palette.textSecondary + '40'} />
              )}
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptyMini}>
          <ThemedText style={[styles.emptyMiniText, { color: palette.textSecondary }]}>还没有记录美好瞬间</ThemedText>
        </View>
      )}
    </View>
  );

  // ========== 弹窗：计划详情 ==========
  const renderPlanModal = () => (
    <Modal visible={showPlanModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: palette.cardBackground }]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <ThemedText style={[styles.modalTitle, { color: palette.textPrimary }]}>📋 今日计划</ThemedText>
            <TouchableOpacity onPress={() => setShowPlanModal(false)}>
              <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
          {planLoading ? (
            <ActivityIndicator size="large" color={palette.primary} />
          ) : todayPlan && todayPlan.items.length > 0 ? (
            <ScrollView style={styles.modalScroll}>
              <View style={[styles.miniProgressBarBg, { backgroundColor: palette.borderLight }]}>
                <View style={[styles.miniProgressBarFill, { width: `${planProgress}%`, backgroundColor: palette.primary }]} />
              </View>
              <ThemedText style={[styles.modalSubtitle, { color: palette.textSecondary }]}>
                完成进度 {planCompletedCount}/{planTotalCount} · {planProgress}%
              </ThemedText>
              <View style={styles.planListFull}>
                {todayPlan.items.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.planItemFull, { backgroundColor: item.completed ? palette.primary + '08' : palette.background }]}
                    onPress={() => handleTogglePlanItem(item.id)}
                  >
                    <View style={[styles.planCheckbox, {
                      borderColor: item.completed ? palette.primary : palette.textSecondary + '40',
                      backgroundColor: item.completed ? palette.primary : 'transparent',
                    }]}>
                      {item.completed && <FontAwesome6 name="check" size={10} color="#fff" />}
                    </View>
                    <View style={styles.planItemContent}>
                      <ThemedText style={[styles.planItemTitleFull, {
                        color: item.completed ? palette.textSecondary : palette.textPrimary,
                        textDecorationLine: item.completed ? 'line-through' : 'none',
                      }]}>
                        {item.title}
                      </ThemedText>
                      <View style={styles.planItemMeta}>
                        {item.subject && <ThemedText style={[styles.planMetaText, { color: palette.textSecondary }]}>{item.subject}</ThemedText>}
                        {item.timeSlot && <ThemedText style={[styles.planMetaText, { color: palette.textSecondary }]}>🕐{item.timeSlot}</ThemedText>}
                        <ThemedText style={[styles.planMetaText, { color: palette.textSecondary }]}>⏱{item.estimatedMinutes}分钟</ThemedText>
                        <View style={[styles.priorityBadge, {
                          backgroundColor: item.priority === 'high' ? '#E74C3C20' : item.priority === 'medium' ? '#F39C1220' : '#27AE6020',
                        }]}>
                          <ThemedText style={[styles.priorityBadgeText, {
                            color: item.priority === 'high' ? '#E74C3C' : item.priority === 'medium' ? '#F39C12' : '#27AE60',
                          }]}>{item.priority === 'high' ? '高' : item.priority === 'medium' ? '中' : '低'}</ThemedText>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <FontAwesome6 name="clipboard-list" size={48} color={palette.textSecondary + '30'} />
              <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>今天还没有计划</ThemedText>
              <ThemedText style={[styles.emptySubText, { color: palette.textSecondary + '80' }]}>
                在计划页面中创建今日计划吧
              </ThemedText>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );

  // ========== 弹窗：碎碎念 ==========
  const renderDiaryModal = () => (
    <Modal visible={showDiaryModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: palette.cardBackground }]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <ThemedText style={[styles.modalTitle, { color: palette.textPrimary }]}>✍️ 碎碎念</ThemedText>
            <TouchableOpacity onPress={() => setShowDiaryModal(false)}>
              <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalScroll}>
            {/* 今日心情选择 */}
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
            {/* 输入框 */}
            <TextInput
              style={[styles.diaryInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
              placeholder="今天发生了什么？有什么想说的？..."
              placeholderTextColor={palette.textSecondary + '60'}
              multiline value={diaryText} onChangeText={setDiaryText}
              textAlignVertical="top"
            />
            <TouchableOpacity style={[styles.saveDiaryBtn, { backgroundColor: diaryText.trim() ? palette.primary : palette.borderLight }]} onPress={handleSaveDiary}>
              <FontAwesome6 name="paper-plane" size={16} color="#fff" />
              <ThemedText style={styles.saveDiaryText}>保存碎碎念</ThemedText>
            </TouchableOpacity>
            {/* 历史碎碎念 */}
            {todayDiaries.length > 0 && (
              <View style={styles.diaryHistory}>
                <ThemedText style={[styles.diaryHistoryTitle, { color: palette.textPrimary }]}>
                  📝 今日已写 {todayDiaries.length} 条
                </ThemedText>
                {todayDiaries.map(entry => (
                  <View key={entry.id} style={[styles.diaryItemFull, { backgroundColor: palette.background }]}>
                    <View style={styles.diaryItemHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {entry.mood && <ThemedText style={styles.diaryMoodSmall}>{entry.mood}</ThemedText>}
                        {entry.source === 'plan' && (
                          <View style={[styles.diaryTag, { backgroundColor: palette.primary + '20' }]}>
                            <ThemedText style={[styles.diaryTagText, { color: palette.primary }]}>心得</ThemedText>
                          </View>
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
                    <ThemedText style={[styles.diaryContentFull, { color: palette.textPrimary }]}>
                      {entry.content}
                    </ThemedText>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  // ========== 弹窗：微习惯管理 ==========
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState('study');
  const [newHabitColor, setNewHabitColor] = useState('#74b9ff');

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

  const renderHabitModal = () => (
    <Modal visible={showHabitModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: palette.cardBackground }]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <ThemedText style={[styles.modalTitle, { color: palette.textPrimary }]}>🌱 微习惯管理</ThemedText>
            <TouchableOpacity onPress={() => setShowHabitModal(false)}>
              <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalScroll}>
            {/* 现有习惯 */}
            {microHabits.length > 0 ? (
              <View style={styles.habitListFull}>
                {microHabits.map(habit => {
                  const progress = calculateMicroHabitCycleProgress(habit);
                  const isChecked = habit.completedDates.includes(today);
                  const categoryInfo = MICRO_HABIT_CATEGORIES.find(c => c.id === habit.category);
                  return (
                    <View key={habit.id} style={[styles.habitItemFull, { backgroundColor: habit.color + '10' }]}>
                      <View style={styles.habitItemTop}>
                        <View style={styles.habitItemInfo}>
                          <ThemedText style={styles.habitItemIcon}>{categoryInfo?.icon || '🌱'}</ThemedText>
                          <View>
                            <ThemedText style={[styles.habitItemName, { color: palette.textPrimary }]}>{habit.name}</ThemedText>
                            <ThemedText style={[styles.habitItemCycle, { color: palette.textSecondary }]}>
                              第{progress.current}/36个十天 · 完成{progress.completed}天
                            </ThemedText>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TouchableOpacity
                            style={[styles.habitCheckBtn, {
                              backgroundColor: isChecked ? habit.color + '30' : habit.color,
                              borderColor: isChecked ? habit.color : 'transparent',
                            }]}
                            onPress={() => {
                              setShowHabitModal(false);
                              setTimeout(() => handleOpenCheckInModal(habit), 300);
                            }}
                          >
                            <FontAwesome6 name={isChecked ? 'circle-check' : 'plus'} size={12} color={isChecked ? habit.color : '#fff'} />
                            <ThemedText style={[styles.habitCheckText, { color: isChecked ? habit.color : '#fff' }]}>
                              {isChecked ? '已完成' : '打卡'}
                            </ThemedText>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteMicroHabit(habit.id)}>
                            <FontAwesome6 name="trash-can" size={14} color="#E74C3C" />
                          </TouchableOpacity>
                        </View>
                      </View>
                      {/* 进度点 */}
                      <View style={styles.habitDots}>
                        {Array.from({ length: 10 }).map((_, i) => {
                          const checkDate = dayjs(habit.createdAt)
                            .add((progress.current - 1) * 10 + i, 'day')
                            .format('YYYY-MM-DD');
                          const done = habit.completedDates.includes(checkDate);
                          return (
                            <View key={i} style={[styles.habitDotSmall, {
                              backgroundColor: done ? habit.color : 'transparent',
                              borderColor: done ? habit.color : palette.borderLight,
                            }]} />
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <FontAwesome6 name="seedling" size={36} color={palette.textSecondary + '30'} />
                <ThemedText style={[styles.emptyText, { color: palette.textSecondary }]}>还没有微习惯</ThemedText>
              </View>
            )}
            {/* 添加新习惯 */}
            <View style={[styles.addHabitSection, { borderTopColor: palette.borderLight }]}>
              <ThemedText style={[styles.addHabitTitle, { color: palette.textPrimary }]}>添加新习惯</ThemedText>
              <TextInput
                style={[styles.habitInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
                placeholder="习惯名称（如：每天喝8杯水）"
                placeholderTextColor={palette.textSecondary + '60'}
                value={newHabitName}
                onChangeText={setNewHabitName}
                maxLength={20}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.habitCategoryRow}>
                {MICRO_HABIT_CATEGORIES.map(cat => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.habitCategoryItem, {
                      backgroundColor: newHabitCategory === cat.id ? palette.primary + '20' : palette.background,
                      borderColor: newHabitCategory === cat.id ? palette.primary : palette.borderLight,
                    }]}
                    onPress={() => setNewHabitCategory(cat.id)}
                  >
                    <ThemedText>{cat.icon}</ThemedText>
                    <ThemedText style={[styles.habitCategoryName, { color: newHabitCategory === cat.id ? palette.primary : palette.textSecondary }]}>{cat.name}</ThemedText>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={styles.habitColorRow}>
                {MICRO_HABIT_COLORS.map(color => (
                  <TouchableOpacity
                    key={color}
                    style={[styles.habitColorDot, {
                      backgroundColor: color,
                      borderWidth: newHabitColor === color ? 3 : 0,
                      borderColor: palette.textPrimary,
                    }]}
                    onPress={() => setNewHabitColor(color)}
                  />
                ))}
              </View>
              <TouchableOpacity style={[styles.addHabitBtn, { backgroundColor: palette.primary }]} onPress={handleAddMicroHabit}>
                <FontAwesome6 name="plus" size={14} color="#fff" />
                <ThemedText style={styles.addHabitBtnText}>添加习惯</ThemedText>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  // ========== 计划完成心得弹窗 ==========
  const renderReflectionModal = () => (
    <Modal visible={showReflectionModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: palette.cardBackground }]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ThemedText style={{ fontSize: 32 }}>🎉</ThemedText>
              <View>
                <ThemedText style={[styles.modalTitle, { color: palette.textPrimary }]}>太棒了！</ThemedText>
                <ThemedText style={[styles.modalSubtitle, { color: palette.textSecondary }]}>
                  完成了「{completedItem?.title || '计划'}」
                </ThemedText>
              </View>
            </View>
            <TouchableOpacity onPress={handleSkipReflection}>
              <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
          <ThemedText style={[styles.reflectionPrompt, { color: palette.textSecondary }]}>
            此刻有什么想说的吗？记录下你的完成心得吧 ✨
          </ThemedText>
          <View style={styles.moodRow}>
            {MOODS.map(mood => (
              <TouchableOpacity
                key={mood.emoji}
                style={[styles.moodItemSmall, reflectionMood === mood.emoji && { backgroundColor: palette.primary + '20', borderColor: palette.primary }]}
                onPress={() => setReflectionMood(reflectionMood === mood.emoji ? '' : mood.emoji)}
              >
                <ThemedText style={{ fontSize: 18 }}>{mood.emoji}</ThemedText>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={[styles.reflectionInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
            placeholder="写下你的完成心得..."
            placeholderTextColor={palette.textSecondary + '60'}
            multiline value={reflectionText} onChangeText={setReflectionText}
            textAlignVertical="top"
          />
          <View style={styles.reflectionActions}>
            <TouchableOpacity style={[styles.reflectionSkipBtn, { borderColor: palette.borderLight }]} onPress={handleSkipReflection}>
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

  // ========== 弹窗：微习惯打卡验证 ==========
  const renderHabitCheckInModal = () => (
    <Modal visible={showHabitCheckInModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: palette.cardBackground }]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ThemedText style={{ fontSize: 24 }}>
                {MICRO_HABIT_CATEGORIES.find(c => c.id === checkInHabit?.category)?.icon || '🌱'}
              </ThemedText>
              <View>
                <ThemedText style={[styles.modalTitle, { color: palette.textPrimary }]}>
                  {checkInHabit?.name || '打卡'}
                </ThemedText>
                <ThemedText style={[styles.modalSubtitle, { color: palette.textSecondary }]}>
                  请上传打卡证明 📸
                </ThemedText>
              </View>
            </View>
            <TouchableOpacity onPress={() => { setShowHabitCheckInModal(false); setCheckInHabit(null); }}>
              <FontAwesome6 name="xmark" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll}>
            {/* 提示 */}
            <View style={[styles.checkInTip, { backgroundColor: '#F39C1215', borderColor: '#F39C1230' }]}>
              <FontAwesome6 name="circle-info" size={14} color="#F39C12" />
              <ThemedText style={[styles.checkInTipText, { color: palette.textSecondary }]}>
                请上传照片或填写说明作为完成证明，不能随便打卡哦～
              </ThemedText>
            </View>

            {/* 图片上传区域 */}
            <ThemedText style={[styles.checkInSectionTitle, { color: palette.textPrimary }]}>📷 打卡证明（选填）</ThemedText>
            <View style={styles.checkInImageRow}>
              {checkInImages.map((uri, idx) => (
                <View key={idx} style={styles.checkInImageWrapper}>
                  <Image source={{ uri }} style={styles.checkInImage} />
                  <TouchableOpacity
                    style={styles.checkInImageRemove}
                    onPress={() => handleRemoveImage(idx)}
                  >
                    <FontAwesome6 name="circle-xmark" size={18} color="#E74C3C" />
                  </TouchableOpacity>
                </View>
              ))}
              {checkInImages.length < 4 && (
                <>
                  <TouchableOpacity style={[styles.checkInImageAdd, { borderColor: palette.borderLight }]} onPress={handleTakePhoto}>
                    <FontAwesome6 name="camera" size={22} color={palette.primary} />
                    <ThemedText style={[styles.checkInImageAddText, { color: palette.textSecondary }]}>拍照</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.checkInImageAdd, { borderColor: palette.borderLight }]} onPress={handlePickImage}>
                    <FontAwesome6 name="image" size={22} color={palette.primary} />
                    <ThemedText style={[styles.checkInImageAddText, { color: palette.textSecondary }]}>相册</ThemedText>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* 文字说明 */}
            <ThemedText style={[styles.checkInSectionTitle, { color: palette.textPrimary, marginTop: 16 }]}>✍️ 完成心得（选填）</ThemedText>
            <TextInput
              style={[styles.checkInNoteInput, { backgroundColor: palette.background, color: palette.textPrimary, borderColor: palette.borderLight }]}
              placeholder="说说你是怎么完成的..."
              placeholderTextColor={palette.textSecondary + '60'}
              multiline
              value={checkInNote}
              onChangeText={setCheckInNote}
              textAlignVertical="top"
            />

            {/* 提交按钮 */}
            <View style={styles.checkInActions}>
              <TouchableOpacity
                style={[styles.checkInCancelBtn, { borderColor: palette.borderLight }]}
                onPress={() => { setShowHabitCheckInModal(false); setCheckInHabit(null); }}
              >
                <ThemedText style={[styles.checkInCancelText, { color: palette.textSecondary }]}>取消</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.checkInSubmitBtn, {
                  backgroundColor: (checkInImages.length > 0 || checkInNote.trim()) ? checkInHabit?.color || palette.primary : palette.borderLight,
                }]}
                onPress={handleSubmitCheckIn}
                disabled={checkInSaving || (checkInImages.length === 0 && !checkInNote.trim())}
              >
                {checkInSaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <FontAwesome6 name="circle-check" size={16} color="#fff" />
                )}
                <ThemedText style={styles.checkInSubmitText}>
                  {checkInSaving ? '提交中...' : '确认打卡'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  // ========== 主渲染 ==========
  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[palette.primary]} />}
      >
        {renderHeader()}
        {renderQuickActions()}
        {renderGrowthProgress()}
        {renderWeeklyCheckIn()}
        {renderTodayPlan()}
        {renderTodayDiary()}
        {renderMicroHabits()}
        {renderAchievements()}
        {renderPhotos()}
        <View style={{ height: 32 }} />
      </ScrollView>

      {renderPlanModal()}
      {renderDiaryModal()}
      {renderHabitModal()}
      {renderReflectionModal()}
      {renderHabitCheckInModal()}
    </ThemedView>
  );
}

// ==================== 样式 ====================
const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },

  // ====== 顶部问候区 ======
  headerSection: { gap: 12, marginBottom: 2 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { gap: 4 },
  greeting: { fontSize: 26, fontWeight: '800' },
  dateDisplay: { fontSize: 13 },
  headerRight: {},
  headerBtn: { alignItems: 'center', gap: 4 },
  checkinCircle: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2,
  },
  checkinLabel: { fontSize: 11, fontWeight: '600' },
  streakBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
  },
  streakText: { fontSize: 14, fontWeight: '500' },
  streakNumber: { fontSize: 18, fontWeight: '800' },
  streakEmoji: { fontSize: 16 },

  // ====== 快捷入口 ======
  quickActions: { flexDirection: 'row', gap: 10 },
  quickActionCard: {
    flex: 1, padding: 14, borderRadius: 16, alignItems: 'center', gap: 8,
  },
  quickIconCircle: {
    width: 44, height: 44, borderRadius: 22,
    justifyContent: 'center', alignItems: 'center',
  },
  quickLabel: { fontSize: 12, fontWeight: '600' },
  quickCount: { fontSize: 11, fontWeight: '700' },

  // ====== 成长进度 ======
  growthCard: { padding: 18, borderRadius: 18, gap: 14 },
  growthTitle: { fontSize: 16, fontWeight: '700' },
  growthContent: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  progressRingContainer: { alignItems: 'center', justifyContent: 'center' },
  progressRingWrapper: {
    width: 140, height: 140, justifyContent: 'center', alignItems: 'center',
  },
  progressRingBg: {
    position: 'absolute', borderWidth: 10, borderColor: '#E8E8E8',
    width: 140, height: 140, borderRadius: 70,
  },
  progressRingFill: {
    position: 'absolute', borderWidth: 10, borderColor: 'transparent',
    width: 140, height: 140, borderRadius: 70,
    borderLeftColor: '#FDCB6E', borderTopColor: '#FDCB6E', borderRightColor: '#FDCB6E',
    transform: [{ rotate: '-45deg' }],
  },
  progressRingClip: {
    width: 140, height: 70, overflow: 'hidden', position: 'absolute', top: 0,
  },
  progressRingClipInner: {
    width: 140, height: 140, borderRadius: 70,
    borderWidth: 10, borderColor: 'transparent',
    borderBottomColor: '#FDCB6E', borderLeftColor: '#FDCB6E',
  },
  progressRingCenter: {
    position: 'absolute', alignItems: 'center',
  },
  progressPercent: { fontSize: 28, fontWeight: '800' },
  progressLabel: { fontSize: 11, marginTop: 2 },
  growthStats: { flex: 1, gap: 12 },
  growthStatItem: { gap: 2 },
  growthStatValue: { fontSize: 22, fontWeight: '800' },
  growthStatLabel: { fontSize: 11 },

  // ====== 通用 Section Card ======
  sectionCard: { padding: 16, borderRadius: 16, gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  sectionMore: { fontSize: 13, fontWeight: '500' },

  // ====== 本周打卡 ======
  weekRow: { flexDirection: 'row', justifyContent: 'space-around' },
  weekDay: { alignItems: 'center', gap: 5 },
  weekDayLabel: { fontSize: 11 },
  weekDayCircle: {
    width: 32, height: 32, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
  },
  weekDayTodayDot: { fontSize: 18, fontWeight: '800', lineHeight: 14 },
  weekDayDate: { fontSize: 12, fontWeight: '500' },

  // ====== 计划列表 ======
  miniProgressBarBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  miniProgressBarFill: { height: '100%', borderRadius: 3 },
  planList: { gap: 8 },
  planItem: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 10, gap: 10 },
  planCheckbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  planItemTitle: { flex: 1, fontSize: 13, fontWeight: '500' },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  viewAll: { fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 4 },

  // ====== 碎碎念 ======
  diaryList: { gap: 8 },
  diaryItem: { padding: 10, borderRadius: 10, gap: 6 },
  diaryItemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diaryMoodSmall: { fontSize: 18 },
  diaryTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  diaryTagText: { fontSize: 10, fontWeight: '600' },
  diaryTime: { fontSize: 11 },
  diaryContent: { fontSize: 13, lineHeight: 20 },

  // ====== 微习惯 ======
  habitList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  habitItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, gap: 6, borderWidth: 1,
  },
  habitDot: {
    width: 16, height: 16, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
  },
  habitIcon: { fontSize: 14 },
  habitName: { fontSize: 12, fontWeight: '500', maxWidth: 80 },

  // ====== 成就 ======
  achievementGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  achievementItem: {
    width: '30%', aspectRatio: 1.1,
    borderRadius: 14, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center', gap: 4,
  },
  achievementIcon: { fontSize: 24 },
  achievementLabel: { fontSize: 10, fontWeight: '600', textAlign: 'center' },
  achievementBadge: {
    position: 'absolute', top: 6, right: 6,
    width: 14, height: 14, borderRadius: 7,
    justifyContent: 'center', alignItems: 'center',
  },

  // ====== 照片 ======
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photoItem: {
    width: '31%', aspectRatio: 1, borderRadius: 10,
    overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
  },
  photoImage: { width: '100%', height: '100%' },

  // ====== 空状态 ======
  emptyMini: { alignItems: 'center', paddingVertical: 16 },
  emptyMiniText: { fontSize: 13 },
  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 10 },
  emptyText: { fontSize: 14, textAlign: 'center' },
  emptySubText: { fontSize: 12 },

  // ====== Modal 通用 ======
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 16 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#D0D0D0', alignSelf: 'center' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSubtitle: { fontSize: 13, marginTop: 4 },
  modalScroll: { maxHeight: '90%' },

  // ====== 计划详情弹窗 ======
  planListFull: { gap: 8, marginTop: 8 },
  planItemFull: { flexDirection: 'row', padding: 12, borderRadius: 12, gap: 10 },
  planItemContent: { flex: 1, gap: 4 },
  planItemTitleFull: { fontSize: 14, fontWeight: '600' },
  planItemMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  planMetaText: { fontSize: 11 },
  priorityBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  priorityBadgeText: { fontSize: 10, fontWeight: '700' },

  // ====== 日记弹窗 ======
  moodLabel: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  moodItem: {
    alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6,
    borderRadius: 12, borderWidth: 1, borderColor: 'transparent', gap: 2,
  },
  moodEmoji: { fontSize: 20 },
  moodName: { fontSize: 10 },
  diaryInput: { minHeight: 100, borderRadius: 12, borderWidth: 1, padding: 12, fontSize: 14, lineHeight: 22, marginTop: 12 },
  saveDiaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  saveDiaryText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  diaryHistory: { marginTop: 16, gap: 8 },
  diaryHistoryTitle: { fontSize: 14, fontWeight: '600' },
  diaryItemFull: { padding: 12, borderRadius: 12, gap: 8 },
  diaryContentFull: { fontSize: 13, lineHeight: 20 },

  // ====== 微习惯弹窗 ======
  habitListFull: { gap: 10, marginBottom: 16 },
  habitItemFull: { padding: 14, borderRadius: 14, gap: 10 },
  habitItemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  habitItemInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  habitItemIcon: { fontSize: 20 },
  habitItemName: { fontSize: 14, fontWeight: '600' },
  habitItemCycle: { fontSize: 11, marginTop: 2 },
  habitCheckBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1,
  },
  habitCheckText: { fontSize: 11, fontWeight: '600' },
  habitDots: { flexDirection: 'row', gap: 4, justifyContent: 'center' },
  habitDotSmall: {
    width: 16, height: 16, borderRadius: 8, borderWidth: 1.5,
  },
  addHabitSection: { paddingTop: 16, borderTopWidth: 1, gap: 10 },
  addHabitTitle: { fontSize: 15, fontWeight: '700' },
  habitInput: { padding: 10, borderRadius: 10, borderWidth: 1, fontSize: 14 },
  habitCategoryRow: { flexDirection: 'row', gap: 6 },
  habitCategoryItem: {
    alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 10, borderWidth: 1, gap: 2,
  },
  habitCategoryName: { fontSize: 10 },
  habitColorRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  habitColorDot: { width: 26, height: 26, borderRadius: 13 },
  addHabitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, borderRadius: 12, marginTop: 4,
  },
  addHabitBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  // ====== 心得弹窗 ======
  reflectionPrompt: { fontSize: 14, lineHeight: 20 },
  moodItemSmall: { padding: 6, borderRadius: 8, borderWidth: 1, borderColor: 'transparent' },
  reflectionInput: { minHeight: 80, borderRadius: 12, borderWidth: 1, padding: 12, fontSize: 14, lineHeight: 22 },
  reflectionActions: { flexDirection: 'row', gap: 10 },
  reflectionSkipBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  reflectionSkipText: { fontSize: 14, fontWeight: '600' },
  reflectionSaveBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  reflectionSaveText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  // ====== 微习惯打卡验证弹窗 ======
  checkInTip: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    padding: 10, borderRadius: 10, borderWidth: 1,
  },
  checkInTipText: { fontSize: 12, lineHeight: 18, flex: 1 },
  checkInSectionTitle: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  checkInImageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  checkInImageWrapper: {
    width: 80, height: 80, borderRadius: 10, overflow: 'hidden',
  },
  checkInImage: { width: '100%', height: '100%' },
  checkInImageRemove: {
    position: 'absolute', top: -6, right: -6,
    backgroundColor: '#fff', borderRadius: 10,
  },
  checkInImageAdd: {
    width: 80, height: 80, borderRadius: 10, borderWidth: 1.5,
    borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', gap: 4,
  },
  checkInImageAddText: { fontSize: 10 },
  checkInNoteInput: {
    minHeight: 80, borderRadius: 12, borderWidth: 1,
    padding: 12, fontSize: 14, lineHeight: 22,
  },
  checkInActions: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 8 },
  checkInCancelBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  checkInCancelText: { fontSize: 14, fontWeight: '600' },
  checkInSubmitBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  checkInSubmitText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
