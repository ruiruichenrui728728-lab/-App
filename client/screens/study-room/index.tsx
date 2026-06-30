import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Vibration,
  Platform,
  TextInput,
  Modal,
  Animated,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import {
  StudyRoomStorage,
  FocusSession,
  Classroom,
  ClassroomMember,
  DeskMate,
  FocusConfig,
  DailyFocusStats,
} from '@/utils/studyRoomStorage';
import { AIPlanWizard } from '@/components/study/AIPlanWizard';
import { DailyPlanView } from '@/components/study/DailyPlanView';
import { DeskMatePlanCard } from '@/components/study/DeskMatePlanCard';
import { StudyStatsPanel } from '@/components/study/StudyStatsPanel';
import { DailyPlan } from '@/utils/dailyPlanStorage';
import { SessionReviewModal } from '@/components/study/SessionReviewModal';

// ==================== 类型 ====================
type TimerMode = 'focus' | 'break' | 'longBreak';
type PageTab = 'timer' | 'classroom' | 'ranking' | 'plan' | 'stats';

// ==================== 番茄钟子组件 ====================
function PomodoroTimer({
  config,
  onSessionComplete,
}: {
  config: FocusConfig;
  onSessionComplete: (session: Omit<FocusSession, 'id'>) => void;
}) {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const [timeLeft, setTimeLeft] = useState(config.focusDuration * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState<TimerMode>('focus');
  const [completedSessions, setCompletedSessions] = useState(0);
  const [totalTodayMinutes, setTotalTodayMinutes] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const animatedProgress = useRef(new Animated.Value(0)).current;
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [lastFocusMinutes, setLastFocusMinutes] = useState(0);

  const getCurrentDuration = useCallback((): number => {
    switch (mode) {
      case 'focus': return config.focusDuration * 60;
      case 'break': return config.breakDuration * 60;
      case 'longBreak': return config.longBreakDuration * 60;
      default: return config.focusDuration * 60;
    }
  }, [mode, config]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60), sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const stopTimer = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    setIsRunning(false);
  }, []);

  const handleComplete = useCallback(() => {
    stopTimer();
    startTimeRef.current = null;
    if (Platform.OS !== 'web') Vibration.vibrate([0, 500, 200, 500]);

    const now = new Date();
    const durationMin = mode === 'focus' ? config.focusDuration : mode === 'break' ? config.breakDuration : config.longBreakDuration;
    onSessionComplete({
      date: now.toISOString().split('T')[0],
      startTime: new Date(now.getTime() - durationMin * 60000).toISOString(),
      endTime: now.toISOString(),
      durationMinutes: durationMin,
      mode,
      completed: true,
    });

    if (mode === 'focus') {
      const newCompleted = completedSessions + 1;
      setCompletedSessions(newCompleted);
      setTotalTodayMinutes((p) => p + config.focusDuration);

      if (newCompleted % config.sessionsPerCycle === 0) {
        setMode('longBreak');
        setTimeLeft(config.longBreakDuration * 60);
      } else {
        setMode('break');
        setTimeLeft(config.breakDuration * 60);
      }
      // 弹出学习记录弹窗，让用户记录这个番茄钟所学内容
      setLastFocusMinutes(durationMin);
      setShowReviewModal(true);
    } else {
      setMode('focus');
      setTimeLeft(config.focusDuration * 60);
    }
  }, [mode, completedSessions, config, stopTimer, onSessionComplete]);

  const startTimer = useCallback(() => {
    if (startTimeRef.current === null) startTimeRef.current = Date.now();
    setIsRunning(true);
    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) { handleComplete(); return 0; }
        return prev - 1;
      });
    }, 1000);
  }, [handleComplete]);

  const pauseTimer = useCallback(() => { stopTimer(); startTimeRef.current = null; }, [stopTimer]);
  const resetTimer = useCallback(() => { stopTimer(); startTimeRef.current = null; setTimeLeft(getCurrentDuration()); }, [stopTimer, getCurrentDuration]);

  const progress = 1 - timeLeft / getCurrentDuration();
  const modeColor = mode === 'focus' ? '#E74C3C' : mode === 'break' ? '#27AE60' : '#3498DB';
  const modeEmoji = mode === 'focus' ? '🍅' : mode === 'break' ? '☕' : '🌟';
  const modeLabel = mode === 'focus' ? '专注中' : mode === 'break' ? '短休息' : '长休息';

  useEffect(() => { return () => { if (intervalRef.current) clearInterval(intervalRef.current); }; }, []);
  useEffect(() => { setTimeLeft(getCurrentDuration()); }, [mode]);

  useEffect(() => {
    Animated.timing(animatedProgress, {
      toValue: progress,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  return (
    <View style={timerStyles.container}>
      {/* 模式标签 */}
      <View style={[timerStyles.modeBadge, { backgroundColor: modeColor + '20' }]}>
        <Text style={[timerStyles.modeEmoji]}>{modeEmoji}</Text>
        <Text style={[timerStyles.modeLabel, { color: modeColor }]}>{modeLabel}</Text>
      </View>

      {/* 进度环 */}
      <View style={timerStyles.ringOuter}>
        <View style={[timerStyles.ringTrack, { borderColor: theme.border }]}>
          <View style={[timerStyles.ringProgress, {
            borderColor: modeColor,
            borderTopColor: 'transparent',
            borderRightColor: progress > 0.25 ? modeColor : 'transparent',
            borderBottomColor: progress > 0.5 ? modeColor : 'transparent',
            borderLeftColor: progress > 0.75 ? modeColor : 'transparent',
          }]} />
          <View style={[timerStyles.ringInner, { backgroundColor: palette.backgroundDefault || '#FFFFFF' }]}>
            <Text style={[timerStyles.timeText, { color: modeColor }]}>{formatTime(timeLeft)}</Text>
            <Text style={[timerStyles.timeSub, { color: theme.textMuted }]}>
              {mode === 'focus' ? `${config.focusDuration} 分钟` : `${getCurrentDuration() / 60} 分钟`}
            </Text>
          </View>
        </View>
      </View>

      {/* 控制按钮 */}
      <View style={timerStyles.controls}>
        {!isRunning ? (
          <TouchableOpacity style={[timerStyles.mainBtn, { backgroundColor: modeColor }]} onPress={startTimer} activeOpacity={0.8}>
            <FontAwesome6 name="play" size={28} color="#fff" />
            <Text style={timerStyles.mainBtnText}>{timeLeft === getCurrentDuration() ? '开始专注' : '继续'}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[timerStyles.mainBtn, { backgroundColor: '#95A5A6' }]} onPress={pauseTimer} activeOpacity={0.8}>
            <FontAwesome6 name="pause" size={28} color="#fff" />
            <Text style={timerStyles.mainBtnText}>暂停</Text>
          </TouchableOpacity>
        )}
        <View style={timerStyles.subBtns}>
          <TouchableOpacity style={[timerStyles.subBtn, { borderColor: theme.border }]} onPress={resetTimer}>
            <FontAwesome6 name="rotate-left" size={18} color={theme.text} />
            <Text style={[timerStyles.subBtnText, { color: theme.text }]}>重置</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[timerStyles.subBtn, { borderColor: theme.border }]} onPress={handleComplete}>
            <FontAwesome6 name="forward-step" size={18} color={theme.text} />
            <Text style={[timerStyles.subBtnText, { color: theme.text }]}>跳过</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 今日统计 */}
      <View style={[timerStyles.statsRow, { backgroundColor: palette.backgroundDefault || '#FFFFFF' }]}>
        <View style={timerStyles.statItem}>
          <Text style={[timerStyles.statNum, { color: '#E74C3C' }]}>{completedSessions}</Text>
          <Text style={[timerStyles.statLabel, { color: theme.textMuted }]}>完成番茄</Text>
        </View>
        <View style={[timerStyles.statDivider, { backgroundColor: theme.border }]} />
        <View style={timerStyles.statItem}>
          <Text style={[timerStyles.statNum, { color: '#27AE60' }]}>{totalTodayMinutes}</Text>
          <Text style={[timerStyles.statLabel, { color: theme.textMuted }]}>今日分钟</Text>
        </View>
        <View style={[timerStyles.statDivider, { backgroundColor: theme.border }]} />
        <View style={timerStyles.statItem}>
          <Text style={[timerStyles.statNum, { color: '#3498DB' }]}>{config.focusDuration}</Text>
          <Text style={[timerStyles.statLabel, { color: theme.textMuted }]}>每轮分钟</Text>
        </View>
      </View>

      {/* 番茄钟结束后的学习记录弹窗 */}
      <SessionReviewModal
        visible={showReviewModal}
        sessionMinutes={lastFocusMinutes}
        onClose={() => setShowReviewModal(false)}
        onImported={() => {
          // 复习已导入，可触发刷新
        }}
      />
    </View>
  );
}

// ==================== 自习室主页面 ====================
export default function StudyRoomScreen() {
  const { theme } = useTheme();
  const { palette } = useSkin();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<PageTab>('timer');
  const [config, setConfig] = useState<FocusConfig>({ focusDuration: 25, breakDuration: 5, longBreakDuration: 15, sessionsPerCycle: 4 });
  const [showAIWizard, setShowAIWizard] = useState(false);
  const [planRefreshTrigger, setPlanRefreshTrigger] = useState(0);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [currentClassroom, setCurrentClassroom] = useState<Classroom | null>(null);
  const [deskMate, setDeskMate] = useState<DeskMate | null>(null);
  const [userProfile, setUserProfile] = useState({ userId: '', userName: '新同学' });
  const [todayStats, setTodayStats] = useState<DailyFocusStats | null>(null);
  const [totalStats, setTotalStats] = useState({ totalMinutes: 0, totalSessions: 0, streakDays: 0 });
  const [weeklyStats, setWeeklyStats] = useState<DailyFocusStats[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // 弹窗状态
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [showJoinClass, setShowJoinClass] = useState(false);
  const [showClassDetail, setShowClassDetail] = useState(false);
  const [selectedClass, setSelectedClass] = useState<Classroom | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newClassDesc, setNewClassDesc] = useState('');
  const [newClassSubject, setNewClassSubject] = useState('');
  const [newClassMax, setNewClassMax] = useState('30');

  // 加载数据
  const loadData = useCallback(async () => {
    try {
      const [cfg, cls, profile, tStats, ttlStats, mate, wStats] = await Promise.all([
        StudyRoomStorage.getConfig(),
        StudyRoomStorage.getClassrooms(),
        StudyRoomStorage.getUserProfile(),
        StudyRoomStorage.getTodayStats(),
        StudyRoomStorage.getTotalStats(),
        StudyRoomStorage.getDeskMates(),
        StudyRoomStorage.getWeeklyStats(),
      ]);
      setConfig(cfg);
      setClassrooms(cls);
      setUserProfile({ userId: profile.userId, userName: profile.userName });
      setTodayStats(tStats);
      setTotalStats(ttlStats);
      setWeeklyStats(wStats);

      // 查找当前班级和同桌
      const myClass = cls.find((c) => c.members.some((m) => m.userId === profile.userId));
      setCurrentClassroom(myClass || null);
      const activeMate = mate.find((m) => m.userId === profile.userId && m.status === 'active');
      setDeskMate(activeMate || null);
    } catch (e) {
      console.error('Failed to load study room data:', e);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // 番茄钟完成回调
  const handleSessionComplete = async (session: Omit<FocusSession, 'id'>) => {
    const fullSession: FocusSession = {
      ...session,
      id: 'sess_' + Date.now(),
      classroomId: currentClassroom?.id,
    };
    await StudyRoomStorage.addSession(fullSession);
    await loadData();
  };

  // 创建班级
  const handleCreateClass = async () => {
    if (!newClassName.trim()) { Alert.alert('提示', '请输入班级名称'); return; }
    const cls = await StudyRoomStorage.createClassroom({
      name: newClassName.trim(),
      description: newClassDesc.trim() || '一起努力，互相监督！',
      subject: newClassSubject.trim() || '综合',
      maxMembers: parseInt(newClassMax) || 30,
      isPublic: true,
      creatorName: userProfile.userName,
      creatorId: userProfile.userId,
    });
    setShowCreateClass(false);
    setNewClassName(''); setNewClassDesc(''); setNewClassSubject(''); setNewClassMax('30');
    await loadData();
    Alert.alert('✅ 创建成功', `班级 "${cls.name}" 已创建！\n邀请码: ${cls.inviteCode}\n分享给朋友加入吧！`);
  };

  // 加入班级
  const handleJoinClass = async () => {
    if (!joinCode.trim()) { Alert.alert('提示', '请输入邀请码'); return; }
    const cls = await StudyRoomStorage.joinClassroom(joinCode.trim(), {
      userId: userProfile.userId,
      userName: userProfile.userName,
    });
    if (!cls) {
      Alert.alert('❌ 加入失败', '邀请码无效或班级已满员');
      return;
    }
    setShowJoinClass(false);
    setJoinCode('');
    await loadData();
    Alert.alert('🎉 加入成功', `已加入 "${cls.name}"！\n开始和同学们一起学习吧！`);
  };

  // 退出班级
  const handleLeaveClass = async () => {
    if (!currentClassroom) return;
    Alert.alert('退出班级', `确定要退出 "${currentClassroom.name}" 吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: async () => {
          await StudyRoomStorage.leaveClassroom(currentClassroom.id, userProfile.userId);
          setCurrentClassroom(null);
          await loadData();
        },
      },
    ]);
  };

  // 找同桌
  const handleFindDeskMate = async () => {
    if (!currentClassroom) { Alert.alert('提示', '请先加入一个班级'); return; }
    const mate = await StudyRoomStorage.findDeskMate(
      currentClassroom.id,
      userProfile.userId,
      userProfile.userName,
    );
    if (mate) {
      setDeskMate(mate);
      Alert.alert('🎒 找到同桌！', `你和 "${mate.userName}" 成为了同桌！\n一起加油学习吧！`);
    } else {
      Alert.alert('😅 暂无可匹配', '当前班级还没有合适的同学，邀请朋友加入吧！');
    }
  };

  // 结束同桌关系
  const handleEndDeskMate = async () => {
    await StudyRoomStorage.endDeskMate(userProfile.userId);
    setDeskMate(null);
    Alert.alert('👋 同桌已解散', '你可以随时重新寻找新的同桌');
  };

  // 查看班级详情
  const handleViewClass = (cls: Classroom) => {
    setSelectedClass(cls);
    setShowClassDetail(true);
  };

  // 渲染班级卡片
  const renderClassroomCard = (cls: Classroom) => {
    const isMyClass = cls.members.some((m) => m.userId === userProfile.userId);
    return (
      <TouchableOpacity
        key={cls.id}
        style={[classStyles.card, { backgroundColor: palette.backgroundDefault || '#FFFFFF' }]}
        onPress={() => handleViewClass(cls)}
        activeOpacity={0.7}
      >
        <View style={classStyles.cardHeader}>
          <View style={[classStyles.emojiBox, { backgroundColor: palette.primary + '20' }]}>
            <Text style={classStyles.emojiText}>
              {cls.subject === '考研' ? '📚' : cls.subject === '英语' ? '🌍' : cls.subject === '全科' ? '🎯' :
               cls.subject === '编程' ? '💻' : cls.subject === '会计' ? '📊' : cls.subject === '公考' ? '📝' : '🏫'}
            </Text>
          </View>
          <View style={classStyles.cardInfo}>
            <Text style={[classStyles.cardName, { color: theme.text }]}>{cls.name}</Text>
            <Text style={[classStyles.cardSubject, { color: palette.primary }]}>{cls.subject}</Text>
          </View>
          {isMyClass && <View style={[classStyles.myBadge, { backgroundColor: palette.primary + '30' }]}>
            <Text style={[classStyles.myBadgeText, { color: palette.primary }]}>我的</Text>
          </View>}
        </View>
        <Text style={[classStyles.cardDesc, { color: theme.textSecondary }]} numberOfLines={2}>{cls.description}</Text>
        <View style={classStyles.cardFooter}>
          <View style={classStyles.cardStat}>
            <Ionicons name="people" size={14} color={theme.textMuted} />
            <Text style={[classStyles.cardStatText, { color: theme.textMuted }]}>{cls.members.length}/{cls.maxMembers}</Text>
          </View>
          <View style={classStyles.cardStat}>
            <Ionicons name="timer-outline" size={14} color={theme.textMuted} />
            <Text style={[classStyles.cardStatText, { color: theme.textMuted }]}>{cls.todayFocusMinutes}分钟</Text>
          </View>
          <Text style={[classStyles.inviteCode, { color: palette.primary }]}>邀请码: {cls.inviteCode}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  // 渲染班级详情弹窗
  const renderClassDetail = () => {
    if (!selectedClass) return null;
    const ranking = [...selectedClass.members].sort((a, b) => b.todayFocusMinutes - a.todayFocusMinutes);
    const isMyClass = selectedClass.members.some((m) => m.userId === userProfile.userId);
    const amOwner = selectedClass.members.find((m) => m.userId === userProfile.userId)?.role === 'owner';

    return (
      <Modal visible={showClassDetail} animationType="slide" transparent>
        <View style={modalStyles.overlay}>
          <View style={[modalStyles.container, { backgroundColor: palette.background }]}>
            <View style={modalStyles.header}>
              <Text style={[modalStyles.title, { color: theme.text }]}>{selectedClass.name}</Text>
              <TouchableOpacity onPress={() => setShowClassDetail(false)}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[modalStyles.desc, { color: theme.textSecondary }]}>{selectedClass.description}</Text>
              <View style={modalStyles.infoRow}>
                <View style={modalStyles.infoItem}>
                  <Text style={[modalStyles.infoLabel, { color: theme.textMuted }]}>学科</Text>
                  <Text style={[modalStyles.infoVal, { color: theme.text }]}>{selectedClass.subject}</Text>
                </View>
                <View style={modalStyles.infoItem}>
                  <Text style={[modalStyles.infoLabel, { color: theme.textMuted }]}>成员</Text>
                  <Text style={[modalStyles.infoVal, { color: theme.text }]}>{selectedClass.members.length}/{selectedClass.maxMembers}</Text>
                </View>
                <View style={modalStyles.infoItem}>
                  <Text style={[modalStyles.infoLabel, { color: theme.textMuted }]}>今日专注</Text>
                  <Text style={[modalStyles.infoVal, { color: '#E74C3C' }]}>{selectedClass.todayFocusMinutes}分钟</Text>
                </View>
              </View>

              {/* 排行榜 */}
              <Text style={[modalStyles.sectionTitle, { color: theme.text }]}>🏆 今日排行榜</Text>
              {ranking.map((m, i) => (
                <View key={m.userId} style={[modalStyles.rankItem, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
                  <Text style={[modalStyles.rankNum, { color: i === 0 ? '#FFD700' : i === 1 ? '#C0C0C0' : i === 2 ? '#CD7F32' : theme.textMuted }]}>
                    {i + 1}
                  </Text>
                  <View style={modalStyles.rankInfo}>
                    <Text style={[modalStyles.rankName, { color: theme.text }]}>
                      {m.userName} {m.role === 'owner' ? '👑' : ''}
                    </Text>
                    <Text style={[modalStyles.rankSub, { color: theme.textMuted }]}>
                      累计 {m.totalFocusMinutes}分钟
                    </Text>
                  </View>
                  <Text style={[modalStyles.rankScore, { color: '#E74C3C' }]}>
                    {m.todayFocusMinutes}分钟
                  </Text>
                </View>
              ))}

              {/* 操作按钮 */}
              <View style={modalStyles.actions}>
                {!isMyClass ? (
                  <TouchableOpacity
                    style={[modalStyles.actionBtn, { backgroundColor: palette.primary }]}
                    onPress={async () => {
                      const cls = await StudyRoomStorage.joinClassroom(selectedClass.inviteCode, {
                        userId: userProfile.userId,
                        userName: userProfile.userName,
                      });
                      if (cls) {
                        setShowClassDetail(false);
                        Alert.alert('🎉 加入成功', `已加入 "${cls.name}"！`);
                        await loadData();
                      }
                    }}
                  >
                    <Text style={modalStyles.actionBtnText}>加入班级</Text>
                  </TouchableOpacity>
                ) : amOwner ? (
                  <Text style={[modalStyles.ownerHint, { color: palette.primary }]}>👑 你是这个班级的创建者</Text>
                ) : (
                  <TouchableOpacity
                    style={[modalStyles.actionBtn, { backgroundColor: '#E74C3C' }]}
                    onPress={() => {
                      setShowClassDetail(false);
                      handleLeaveClass();
                    }}
                  >
                    <Text style={modalStyles.actionBtnText}>退出班级</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // ==================== 主渲染 ====================
  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* 头部 */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View>
          <ThemedText variant="h2" style={styles.pageTitle}>📖 自习室</ThemedText>
          <Text style={[styles.pageSubtitle, { color: theme.textMuted }]}>
            {currentClassroom ? `在 "${currentClassroom.name}" 中学习` : '选择一个班级开始学习吧'}
          </Text>
        </View>
        {/* 用户信息 */}
        <View style={[styles.userBadge, { backgroundColor: palette.primary + '15' }]}>
          <Text style={[styles.userName, { color: palette.primary }]}>{userProfile.userName}</Text>
          <Text style={[styles.userStats, { color: theme.textMuted }]}>
            累计 {totalStats.totalMinutes}分钟
          </Text>
        </View>
      </View>

      {/* Tab 切换 */}
      <View style={[styles.tabBar, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
        {[
          { key: 'timer' as PageTab, icon: 'clock', label: '番茄钟' },
          { key: 'classroom' as PageTab, icon: 'users', label: '班级' },
          { key: 'plan' as PageTab, icon: 'list-check', label: '今日计划' },
          { key: 'stats' as PageTab, icon: 'chart-bar', label: '统计' },
          { key: 'ranking' as PageTab, icon: 'trophy', label: '排行' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && { borderBottomColor: palette.primary, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab(tab.key)}
          >
            <FontAwesome6 name={tab.icon} size={16} color={activeTab === tab.key ? palette.primary : theme.textMuted} />
            <Text style={[styles.tabLabel, { color: activeTab === tab.key ? palette.primary : theme.textMuted }]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 内容区 */}
      <ScrollView
        style={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ====== 番茄钟 Tab ====== */}
        {activeTab === 'timer' && (
          <>
            {/* 班级/同桌状态横幅 */}
            {currentClassroom && (
              <View style={[styles.statusBanner, { backgroundColor: palette.primary + '10' }]}>
                <View style={styles.statusRow}>
                  <Ionicons name="school" size={16} color={palette.primary} />
                  <Text style={[styles.statusText, { color: palette.primary }]}>
                    当前班级: {currentClassroom.name}
                  </Text>
                </View>
                {deskMate ? (
                  <View style={styles.statusRow}>
                    <Ionicons name="people" size={16} color={palette.primary} />
                    <Text style={[styles.statusText, { color: palette.primary }]}>
                      同桌: {deskMate.userName}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.statusRow} onPress={handleFindDeskMate}>
                    <Ionicons name="search" size={16} color={palette.primary} />
                    <Text style={[styles.statusText, { color: palette.primary, textDecorationLine: 'underline' }]}>
                      点击找同桌
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* 番茄钟 */}
            <PomodoroTimer config={config} onSessionComplete={handleSessionComplete} />

            {/* 鼓励语 */}
            <View style={[styles.encourageBox, { backgroundColor: palette.primary + '08' }]}>
              <Text style={styles.encourageEmoji}>
                {todayStats && todayStats.totalFocusMinutes > 120 ? '🔥' :
                 todayStats && todayStats.totalFocusMinutes > 60 ? '💪' :
                 todayStats && todayStats.totalFocusMinutes > 25 ? '👍' : '🌱'}
              </Text>
              <Text style={[styles.encourageText, { color: theme.textSecondary }]}>
                {todayStats && todayStats.totalFocusMinutes > 120 ? '今天状态爆棚！继续保持！' :
                 todayStats && todayStats.totalFocusMinutes > 60 ? '专注力不错，再加把劲！' :
                 todayStats && todayStats.totalFocusMinutes > 25 ? '好的开始是成功的一半！' :
                 '开始第一个番茄，进入心流状态吧！'}
              </Text>
            </View>

            {/* 本周统计 */}
            <View style={[styles.weeklyCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
              <Text style={[styles.weeklyTitle, { color: theme.text }]}>📊 本周专注</Text>
              {/* 周总览 */}
              <View style={styles.weeklySummary}>
                <Text style={[styles.weeklySummaryText, { color: theme.textSecondary }]}>
                  本周累计专注{' '}
                  <Text style={{ color: palette.primary, fontWeight: '700' }}>
                    {weeklyStats.reduce((s, d) => s + d.totalFocusMinutes, 0)}
                  </Text>
                  {' '}分钟 · 完成{' '}
                  <Text style={{ color: palette.primary, fontWeight: '700' }}>
                    {weeklyStats.reduce((s, d) => s + d.completedSessions, 0)}
                  </Text>
                  {' '}个番茄
                </Text>
              </View>
              {/* 柱状图 */}
              <View style={styles.weeklyBars}>
                {weeklyStats.map((stat, i) => {
                  const maxMinutes = Math.max(1, ...weeklyStats.map((d) => d.totalFocusMinutes));
                  const barHeight = stat.totalFocusMinutes > 0
                    ? Math.max(8, (stat.totalFocusMinutes / maxMinutes) * 100)
                    : 0;
                  const isToday = stat.date === new Date().toISOString().split('T')[0];
                  const dayLabels = ['一', '二', '三', '四', '五', '六', '日'];
                  return (
                    <View key={stat.date} style={styles.weeklyBarItem}>
                      <Text style={[styles.weeklyBarMinutes, {
                        color: stat.totalFocusMinutes > 0 ? palette.primary : theme.textMuted,
                      }]}>
                        {stat.totalFocusMinutes > 0 ? `${stat.totalFocusMinutes}` : '0'}
                      </Text>
                      <View style={[styles.weeklyBar, { backgroundColor: palette.primary + '15' }]}>
                        {stat.totalFocusMinutes > 0 && (
                          <View style={[styles.weeklyBarFill, {
                            backgroundColor: isToday ? palette.primary : palette.primary + '70',
                            height: `${barHeight}%`,
                          }]} />
                        )}
                      </View>
                      <Text style={[styles.weeklyDay, {
                        color: isToday ? palette.primary : theme.textMuted,
                        fontWeight: isToday ? '700' : '400',
                      }]}>
                        {dayLabels[i]}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {/* ====== 统计 Tab ====== */}
        {activeTab === 'stats' && (
          <StudyStatsPanel
            weeklyStats={weeklyStats}
            todayStats={todayStats}
            totalMinutes={totalStats.totalMinutes}
            totalSessions={totalStats.totalSessions}
            streakDays={totalStats.streakDays}
          />
        )}

        {/* ====== 班级 Tab ====== */}
        {activeTab === 'classroom' && (
          <>
            {/* 我的班级 */}
            {currentClassroom && (
              <View style={[styles.myClassCard, { backgroundColor: palette.primary + '10', borderColor: palette.primary + '30' }]}>
                <View style={styles.myClassHeader}>
                  <Text style={[styles.myClassLabel, { color: palette.primary }]}>📌 我的班级</Text>
                  <TouchableOpacity onPress={handleLeaveClass}>
                    <Text style={[styles.leaveBtn, { color: '#E74C3C' }]}>退出</Text>
                  </TouchableOpacity>
                </View>
                <Text style={[styles.myClassName, { color: theme.text }]}>{currentClassroom.name}</Text>
                <Text style={[styles.myClassDesc, { color: theme.textSecondary }]}>{currentClassroom.description}</Text>
                <View style={styles.myClassStats}>
                  <Text style={[styles.myClassStat, { color: theme.textMuted }]}>
                    👥 {currentClassroom.members.length}人
                  </Text>
                  <Text style={[styles.myClassStat, { color: theme.textMuted }]}>
                    ⏱ {currentClassroom.todayFocusMinutes}分钟
                  </Text>
                  <Text style={[styles.myClassStat, { color: palette.primary }]}>
                    🔑 {currentClassroom.inviteCode}
                  </Text>
                </View>
                {/* 同桌状态 */}
                {deskMate ? (
                  <View style={[styles.mateCard, { backgroundColor: '#FFF' }]}>
                    <Text style={[styles.mateEmoji]}>📚</Text>
                    <View style={styles.mateInfo}>
                      <Text style={[styles.mateTitle, { color: theme.text }]}>同桌: {deskMate.userName}</Text>
                      <Text style={[styles.mateSub, { color: theme.textMuted }]}>一起学习了 {deskMate.totalStudyMinutes} 分钟</Text>
                    </View>
                    <TouchableOpacity style={[styles.mateEndBtn, { borderColor: '#E74C3C' }]} onPress={handleEndDeskMate}>
                      <Text style={[styles.mateEndText, { color: '#E74C3C' }]}>解散</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={[styles.findMateBtn, { borderColor: palette.primary }]} onPress={handleFindDeskMate}>
                    <FontAwesome6 name="user-group" size={16} color={palette.primary} />
                    <Text style={[styles.findMateText, { color: palette.primary }]}>寻找同桌</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* 操作按钮 */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: palette.primary }]}
                onPress={() => setShowCreateClass(true)}
              >
                <FontAwesome6 name="plus" size={16} color="#fff" />
                <Text style={styles.actionBtnLabel}>创建班级</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: theme.textSecondary, borderWidth: 0 }]}
                onPress={() => setShowJoinClass(true)}
              >
                <FontAwesome6 name="right-to-bracket" size={16} color="#fff" />
                <Text style={styles.actionBtnLabel}>加入班级</Text>
              </TouchableOpacity>
            </View>

            {/* 推荐班级列表 */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>🏫 推荐班级</Text>
            {classrooms.filter(c => !c.members.some(m => m.userId === userProfile.userId)).map(renderClassroomCard)}
            {classrooms.filter(c => !c.members.some(m => m.userId === userProfile.userId)).length === 0 && (
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>暂无可加入的班级，创建一个吧！</Text>
            )}
          </>
        )}

        {/* ====== 今日计划 Tab ====== */}
        {activeTab === 'plan' && (
          <View style={{ marginTop: 12 }}>
            <DailyPlanView
              onOpenAIWizard={() => setShowAIWizard(true)}
              refreshTrigger={planRefreshTrigger}
            />

            {/* 同桌公开计划 - 互相监督 */}
            {deskMate && (
              <DeskMatePlanCard
                deskMateName={deskMate.userName}
                deskMateId={deskMate.userId}
                classroomId={currentClassroom?.id}
              />
            )}
          </View>
        )}

        {/* ====== 排行榜 Tab ====== */}
        {activeTab === 'ranking' && (
          <>
            {/* 个人总览 */}
            <View style={[styles.overviewCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}>
              <Text style={[styles.overviewTitle, { color: theme.text }]}>📋 个人总览</Text>
              <View style={styles.overviewGrid}>
                <View style={styles.overviewItem}>
                  <Text style={[styles.overviewNum, { color: '#E74C3C' }]}>{totalStats.totalMinutes}</Text>
                  <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>累计分钟</Text>
                </View>
                <View style={styles.overviewItem}>
                  <Text style={[styles.overviewNum, { color: '#27AE60' }]}>{totalStats.totalSessions}</Text>
                  <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>完成番茄</Text>
                </View>
                <View style={styles.overviewItem}>
                  <Text style={[styles.overviewNum, { color: '#F39C12' }]}>{totalStats.streakDays}</Text>
                  <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>连续天数</Text>
                </View>
                <View style={styles.overviewItem}>
                  <Text style={[styles.overviewNum, { color: '#3498DB' }]}>{todayStats?.completedSessions || 0}</Text>
                  <Text style={[styles.overviewLabel, { color: theme.textMuted }]}>今日番茄</Text>
                </View>
              </View>
            </View>

            {/* 各班级排行 */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>🏆 班级排行</Text>
            {classrooms
              .sort((a, b) => b.todayFocusMinutes - a.todayFocusMinutes)
              .slice(0, 10)
              .map((cls, idx) => {
                const myRank = cls.members.findIndex((m) => m.userId === userProfile.userId) + 1;
                return (
                  <TouchableOpacity
                    key={cls.id}
                    style={[styles.rankCard, { backgroundColor: palette.backgroundDefault || '#FFF' }]}
                    onPress={() => handleViewClass(cls)}
                  >
                    <View style={[styles.rankBadge, {
                      backgroundColor: idx === 0 ? '#FFD700' : idx === 1 ? '#C0C0C0' : idx === 2 ? '#CD7F32' : theme.border,
                    }]}>
                      <Text style={styles.rankBadgeText}>{idx + 1}</Text>
                    </View>
                    <View style={styles.rankContent}>
                      <Text style={[styles.rankClassName, { color: theme.text }]}>{cls.name}</Text>
                      <Text style={[styles.rankClassSub, { color: theme.textMuted }]}>
                        {cls.members.length}人 · {cls.subject}
                        {myRank > 0 ? ` · 我排第${myRank}名` : ''}
                      </Text>
                    </View>
                    <View style={styles.rankScoreBox}>
                      <Text style={[styles.rankScoreNum, { color: '#E74C3C' }]}>{cls.todayFocusMinutes}</Text>
                      <Text style={[styles.rankScoreUnit, { color: theme.textMuted }]}>分钟</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
          </>
        )}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* ====== 弹窗：创建班级 ====== */}
      <Modal visible={showCreateClass} animationType="slide" transparent>
        <View style={modalStyles.overlay}>
          <View style={[modalStyles.container, { backgroundColor: palette.background }]}>
            <View style={modalStyles.header}>
              <Text style={[modalStyles.title, { color: theme.text }]}>创建班级</Text>
              <TouchableOpacity onPress={() => setShowCreateClass(false)}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={[modalStyles.label, { color: theme.textSecondary }]}>班级名称</Text>
              <TextInput
                style={[modalStyles.input, { backgroundColor: palette.backgroundDefault || '#FFF', color: theme.text, borderColor: theme.border }]}
                value={newClassName}
                onChangeText={setNewClassName}
                placeholder="例如：2024考研冲刺班"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[modalStyles.label, { color: theme.textSecondary }]}>学科/主题</Text>
              <TextInput
                style={[modalStyles.input, { backgroundColor: palette.backgroundDefault || '#FFF', color: theme.text, borderColor: theme.border }]}
                value={newClassSubject}
                onChangeText={setNewClassSubject}
                placeholder="例如：考研、英语、编程"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[modalStyles.label, { color: theme.textSecondary }]}>班级简介</Text>
              <TextInput
                style={[modalStyles.input, modalStyles.textArea, { backgroundColor: palette.backgroundDefault || '#FFF', color: theme.text, borderColor: theme.border }]}
                value={newClassDesc}
                onChangeText={setNewClassDesc}
                placeholder="介绍一下这个班级的目标和规则..."
                placeholderTextColor={theme.textMuted}
                multiline
                numberOfLines={3}
              />
              <Text style={[modalStyles.label, { color: theme.textSecondary }]}>最大人数</Text>
              <TextInput
                style={[modalStyles.input, { backgroundColor: palette.backgroundDefault || '#FFF', color: theme.text, borderColor: theme.border }]}
                value={newClassMax}
                onChangeText={setNewClassMax}
                keyboardType="number-pad"
                placeholder="30"
                placeholderTextColor={theme.textMuted}
              />
              <TouchableOpacity style={[modalStyles.submitBtn, { backgroundColor: palette.primary }]} onPress={handleCreateClass}>
                <Text style={modalStyles.submitBtnText}>创建班级</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ====== 弹窗：加入班级 ====== */}
      <Modal visible={showJoinClass} animationType="slide" transparent>
        <View style={modalStyles.overlay}>
          <View style={[modalStyles.container, { backgroundColor: palette.background }]}>
            <View style={modalStyles.header}>
              <Text style={[modalStyles.title, { color: theme.text }]}>加入班级</Text>
              <TouchableOpacity onPress={() => setShowJoinClass(false)}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>
            <Text style={[modalStyles.desc, { color: theme.textSecondary }]}>
              输入班级邀请码即可加入。邀请码可以向班级创建者或已加入的同学获取。
            </Text>
            <TextInput
              style={[modalStyles.input, modalStyles.codeInput, {
                backgroundColor: palette.backgroundDefault || '#FFF',
                color: theme.text,
                borderColor: theme.border,
                textAlign: 'center',
                fontSize: 24,
                letterSpacing: 6,
              }]}
              value={joinCode}
              onChangeText={(t) => setJoinCode(t.toUpperCase())}
              placeholder="输入6位邀请码"
              placeholderTextColor={theme.textMuted}
              maxLength={6}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={[modalStyles.submitBtn, { backgroundColor: palette.primary, opacity: joinCode.length >= 4 ? 1 : 0.5 }]}
              onPress={handleJoinClass}
              disabled={joinCode.length < 4}
            >
              <Text style={modalStyles.submitBtnText}>加入班级</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ====== 班级详情弹窗 ====== */}
      {renderClassDetail()}

      {/* ====== AI 计划向导弹窗 ====== */}
      <AIPlanWizard
        visible={showAIWizard}
        onClose={() => setShowAIWizard(false)}
        onPlanImported={(plan: DailyPlan) => {
          setPlanRefreshTrigger((prev) => prev + 1);
          setActiveTab('plan');
          Alert.alert('✅ 导入成功', `今日计划已导入！\n共 ${plan.items.length} 项任务，预计 ${plan.totalEstimatedMinutes} 分钟。`);
        }}
      />
    </ThemedView>
  );
}

// ==================== 样式 ====================

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16,
    borderBottomWidth: 1,
  },
  pageTitle: { fontSize: 26, fontWeight: '700' },
  pageSubtitle: { fontSize: 13, marginTop: 2 },
  userBadge: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'flex-end' },
  userName: { fontSize: 14, fontWeight: '600' },
  userStats: { fontSize: 11, marginTop: 2 },
  tabBar: {
    flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: '#eee',
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, gap: 6,
  },
  tabLabel: { fontSize: 14, fontWeight: '600' },
  scrollContent: { flex: 1, paddingHorizontal: 16 },
  // 状态横幅
  statusBanner: {
    marginTop: 12, borderRadius: 12, padding: 12,
    flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap',
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { fontSize: 13, fontWeight: '500' },
  // 鼓励语
  encourageBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: 12, padding: 14, borderRadius: 12, gap: 8,
  },
  encourageEmoji: { fontSize: 28 },
  encourageText: { fontSize: 14, fontWeight: '500', flex: 1 },
  // 本周统计
  weeklyCard: { marginTop: 16, borderRadius: 16, padding: 16 },
  weeklyTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  weeklySummary: { marginBottom: 12 },
  weeklySummaryText: { fontSize: 13, lineHeight: 20 },
  weeklyBars: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 120 },
  weeklyBarItem: { alignItems: 'center', flex: 1 },
  weeklyBarMinutes: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  weeklyBar: { width: 28, height: 75, borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end' },
  weeklyBarFill: { width: '100%', borderRadius: 14 },
  weeklyDay: { fontSize: 11, marginTop: 6 },
  // 我的班级
  myClassCard: { marginTop: 12, borderRadius: 16, padding: 16, borderWidth: 1 },
  myClassHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  myClassLabel: { fontSize: 14, fontWeight: '700' },
  leaveBtn: { fontSize: 13, fontWeight: '600' },
  myClassName: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  myClassDesc: { fontSize: 13, marginBottom: 8 },
  myClassStats: { flexDirection: 'row', gap: 16, marginBottom: 12 },
  myClassStat: { fontSize: 12 },
  // 同桌
  mateCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, gap: 10 },
  mateEmoji: { fontSize: 28 },
  mateInfo: { flex: 1 },
  mateTitle: { fontSize: 15, fontWeight: '600' },
  mateSub: { fontSize: 12, marginTop: 2 },
  mateEndBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  mateEndText: { fontSize: 12, fontWeight: '600' },
  findMateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    padding: 12, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', gap: 8,
  },
  findMateText: { fontSize: 14, fontWeight: '600' },
  // 操作按钮
  actionButtons: { flexDirection: 'row', gap: 12, marginTop: 16 },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, borderRadius: 12, gap: 8,
  },
  actionBtnLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 24, marginBottom: 12 },
  emptyText: { textAlign: 'center', marginTop: 20, fontSize: 14 },
  // 排行榜
  overviewCard: { marginTop: 12, borderRadius: 16, padding: 16 },
  overviewTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  overviewGrid: { flexDirection: 'row' },
  overviewItem: { flex: 1, alignItems: 'center' },
  overviewNum: { fontSize: 28, fontWeight: '700' },
  overviewLabel: { fontSize: 11, marginTop: 4 },
  rankCard: {
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12,
    marginBottom: 8, gap: 12,
  },
  rankBadge: {
    width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center',
  },
  rankBadgeText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  rankContent: { flex: 1 },
  rankClassName: { fontSize: 15, fontWeight: '600' },
  rankClassSub: { fontSize: 12, marginTop: 2 },
  rankScoreBox: { alignItems: 'center' },
  rankScoreNum: { fontSize: 20, fontWeight: '700' },
  rankScoreUnit: { fontSize: 11 },
});

// ==================== 番茄钟样式 ====================
const timerStyles = StyleSheet.create({
  container: { alignItems: 'center', marginTop: 12 },
  modeBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, gap: 6, marginBottom: 20,
  },
  modeEmoji: { fontSize: 18 },
  modeLabel: { fontSize: 16, fontWeight: '600' },
  ringOuter: { alignItems: 'center', justifyContent: 'center', marginVertical: 10 },
  ringTrack: {
    width: 240, height: 240, borderRadius: 120, borderWidth: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  ringProgress: {
    position: 'absolute', width: 240, height: 240, borderRadius: 120, borderWidth: 10,
  },
  ringInner: {
    width: 200, height: 200, borderRadius: 100, alignItems: 'center', justifyContent: 'center',
  },
  timeText: { fontSize: 50, fontWeight: '200', fontVariant: ['tabular-nums'] },
  timeSub: { fontSize: 13, marginTop: 4 },
  controls: { alignItems: 'center', marginTop: 16 },
  mainBtn: {
    width: 120, height: 120, borderRadius: 60,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  mainBtnText: { color: '#fff', fontSize: 14, fontWeight: '600', marginTop: 4 },
  subBtns: { flexDirection: 'row', gap: 16 },
  subBtn: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  subBtnText: { fontSize: 11, marginTop: 2 },
  statsRow: {
    flexDirection: 'row', marginTop: 20, borderRadius: 16,
    padding: 16, marginHorizontal: 0, width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 24, fontWeight: '700' },
  statLabel: { fontSize: 11, marginTop: 4 },
  statDivider: { width: 1, height: '80%' },
});

// ==================== 班级卡片样式 ====================
const classStyles = StyleSheet.create({
  card: {
    borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  emojiBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 22 },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: '700' },
  cardSubject: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  myBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  myBadgeText: { fontSize: 11, fontWeight: '700' },
  cardDesc: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardStatText: { fontSize: 12 },
  inviteCode: { fontSize: 12, fontWeight: '600', marginLeft: 'auto' },
});

// ==================== 弹窗样式 ====================
const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    maxHeight: '85%', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700' },
  desc: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 12 },
  input: {
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15,
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  codeInput: { paddingVertical: 16 },
  submitBtn: {
    borderRadius: 14, paddingVertical: 14, alignItems: 'center',
    marginTop: 20, marginBottom: 30,
  },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  // 班级详情弹窗
  infoRow: { flexDirection: 'row', marginBottom: 16, gap: 12 },
  infoItem: { flex: 1 },
  infoLabel: { fontSize: 11, marginBottom: 4 },
  infoVal: { fontSize: 15, fontWeight: '600' },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12, marginTop: 8 },
  rankItem: {
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12,
    marginBottom: 6, gap: 12,
  },
  rankNum: { fontSize: 18, fontWeight: '700', width: 28, textAlign: 'center' },
  rankInfo: { flex: 1 },
  rankName: { fontSize: 14, fontWeight: '600' },
  rankSub: { fontSize: 11, marginTop: 2 },
  rankScore: { fontSize: 16, fontWeight: '700' },
  actions: { marginTop: 16, marginBottom: 20 },
  actionBtn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  actionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ownerHint: { textAlign: 'center', fontSize: 14, fontWeight: '600', paddingVertical: 14 },
});
