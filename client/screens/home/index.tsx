import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  TextInput,
  Platform,
} from 'react-native';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useTheme } from '@/hooks/useTheme';
import { useSkin } from '@/contexts/SkinContext';
import { DailyPlanStorage, DailyPlan } from '@/utils/dailyPlanStorage';
import {
  SeedTreeStorage,
  SeedTreeState,
  claimCheckInSeeds,
  waterTree,
  getTodaySeedStatus,
  getTreeLevelInfo,
  getTreeProgressPercent,
  TREE_LEVELS,
} from '@/utils/seedTreeStorage';
import { CheckInStorage } from '@/utils/checkInStorage';
import dayjs from 'dayjs';



// ==================== 设计稿配色 ====================
const C = {
  purple: '#8B6DFF',
  blue: '#5EA9FF',
  green: '#63C96A',
  warmYellow: '#FFD86B',
  heroStart: '#FFF8D8',
  heroEnd: '#FFE9AE',
  headingText: '#2E2E2E',
  bodyText: '#7A7A7A',
  cardBg: '#FFFFFF',
  pageBg: '#FFFDF8',
};

// ==================== 日历数据 Hook ====================
function useCalendarData() {
  return useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const weeks: (number | null)[][] = [];
    let currentWeek: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) currentWeek.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      currentWeek.push(d);
      if (currentWeek.length === 7) { weeks.push(currentWeek); currentWeek = []; }
    }
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      weeks.push(currentWeek);
    }
    const monthNames = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    const weekDays = ['日','一','二','三','四','五','六'];
    return { year, monthName: monthNames[month], today, weeks, weekDays };
  }, []);
}

// ==================== 每日语录（随日期变化） ====================
const DAILY_QUOTES = [
  '未来的你，一定会感谢现在努力的自己。',
  '学如逆水行舟，不进则退。',
  '千里之行，始于足下。',
  '宝剑锋从磨砺出，梅花香自苦寒来。',
  '不积跬步，无以至千里；不积小流，无以成江海。',
  '书山有路勤为径，学海无涯苦作舟。',
  '业精于勤，荒于嬉；行成于思，毁于随。',
  '知之者不如好之者，好之者不如乐之者。',
  '温故而知新，可以为师矣。',
  '三人行，必有我师焉。',
  '少壮不努力，老大徒伤悲。',
  '黑发不知勤学早，白首方悔读书迟。',
  '莫等闲，白了少年头，空悲切。',
  '路漫漫其修远兮，吾将上下而求索。',
  '为中华之崛起而读书。',
  '天才就是百分之九十九的汗水加百分之一的灵感。',
  '成功没有捷径，唯有坚持与努力。',
  '今天的努力，是明天幸运的伏笔。',
  '你所热爱的，总有一天会反过来拥抱你。',
  '星光不问赶路人，时光不负有心人。',
  '人生没有白走的路，每一步都算数。',
  '每天进步一点点，坚持带来大改变。',
  '不是因为看到希望才坚持，而是坚持了才看到希望。',
  '自律即自由。',
  '乾坤未定，你我皆是黑马。',
  '只要肯努力，什么时候开始都不晚。',
  '你的时间花在哪里，成就就在哪里。',
  '种一棵树最好的时间是十年前，其次是现在。',
  '优于别人，并不高贵，真正的高贵是优于过去的自己。',
  '唯一能阻止你的，只有你自己。',
];

function useDailyQuote(): string {
  return useMemo(() => {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const diff = now.getTime() - startOfYear.getTime();
    const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
    return DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length];
  }, []);
}

// ==================== 共享组件：搜索框 ====================
function SearchBar({ value, onChangeText }: { value: string; onChangeText: (t: string) => void }) {
  return (
    <View style={s.searchBox}>
      <Ionicons name="search" size={16} color="#BBBBBB" style={{ marginRight: 6 }} />
      <TextInput
        style={s.searchInput}
        placeholder="搜索课程、笔记、题目..."
        placeholderTextColor="#BBBBBB"
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

// ==================== 共享组件：Feature Card ====================
function FeatureCard({
  icon, title, subtitle, tag, color, bgColor, route, btnText, compact,
}: {
  icon: any; title: string; subtitle: string; tag: string;
  color: string; bgColor: string; route: string; btnText: string;
  compact?: boolean;
}) {
  const router = useSafeRouter();
  return (
    <TouchableOpacity
      style={[
        compact ? s.fCardCompact : s.fCard,
        { backgroundColor: bgColor },
      ]}
      activeOpacity={0.85}
      onPress={() => router.push(route)}
    >
      <View style={[s.fTag, { backgroundColor: color + '25' }]}>
        <ThemedText style={[s.fTagText, { color }]}>{tag}</ThemedText>
      </View>
      <View style={[s.fIcon, { backgroundColor: color + '20', width: compact ? 40 : 42, height: compact ? 40 : 42, borderRadius: compact ? 14 : 14 }]}>
        <FontAwesome6 name={icon} size={compact ? 20 : 20} color={color} />
      </View>
      <ThemedText style={[s.fTitle, compact && s.fTitleSm]}>{title}</ThemedText>
      <ThemedText style={s.fSubtitle} numberOfLines={2}>{subtitle}</ThemedText>
      <View style={s.fBtn}>
        <ThemedText style={[s.fBtnText, { color }]}>{btnText}</ThemedText>
        <Ionicons name="arrow-forward" size={12} color={color} style={{ marginLeft: 3 }} />
      </View>
    </TouchableOpacity>
  );
}

// ==================== Web 端紧凑布局 ====================
function WebHomeLayout() {
  const { palette } = useSkin();
  const router = useSafeRouter();
  const [askText, setAskText] = useState('');

  // === 今日打卡·收种子 ===
  const [streakDays, setStreakDays] = useState(0);
  const [claimedToday, setClaimedToday] = useState(false);
  const [seedCount, setSeedCount] = useState(0);
  const [waterDropCount, setWaterDropCount] = useState(0);
  const [completedFlags, setCompletedFlags] = useState<boolean[]>([false, false, false, false, false, false, false]);
  const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '今天'];

  // === 学习能量·种小树 ===
  const [treeState, setTreeState] = useState<SeedTreeState | null>(null);
  const [learnedMinutes, setLearnedMinutes] = useState(120);
  const [targetMinutes] = useState(180);
  const treeLevelInfo = treeState ? getTreeLevelInfo(treeState.treeLevel) : TREE_LEVELS[0];
  const treeProgressPercent = treeState ? getTreeProgressPercent(treeState) : 0;

  const loadSeedTreeData = async () => {
    const status = await getTodaySeedStatus();
    setStreakDays(status.streakDays);
    setClaimedToday(status.claimedToday);
    setSeedCount(status.seeds);
    setWaterDropCount(status.waterDrops);

    const state = await SeedTreeStorage.getState();
    setTreeState(state);

    // 根据真实打卡记录计算本周完成情况（周一到今天）
    const calendar = await CheckInStorage.getCheckInCalendar();
    const today = dayjs();
    const monday = today.startOf('week').add(1, 'day'); // 周一
    const flags = weekDays.map((_, i) => {
      const date = monday.add(i, 'day').format('YYYY-MM-DD');
      return calendar.has(date);
    });
    setCompletedFlags(flags);
  };

  const handleClaimSeeds = async () => {
    const result = await claimCheckInSeeds();
    if (result.earned > 0) {
      setStreakDays(result.streakDays);
      setClaimedToday(true);
      setSeedCount(result.state.seeds);
      setWaterDropCount(result.state.waterDrops);
      setTreeState(result.state);
      // 刷新今日标记
      const flags = [...completedFlags];
      flags[6] = true;
      setCompletedFlags(flags);
    }
  };

  const handleWaterTree = async () => {
    const result = await waterTree();
    if (result.success) {
      const state = await SeedTreeStorage.getState();
      setTreeState(state);
      setWaterDropCount(state.waterDrops);
    }
  };

  // === 今日计划（从统一计划数据源读取） ===
  const [todayPlan, setTodayPlan] = useState<DailyPlan | null>(null);

  const loadTodayPlan = async () => {
    const plan = await DailyPlanStorage.getTodayPlan();
    setTodayPlan(plan);
  };

  useEffect(() => {
    loadSeedTreeData();
    loadTodayPlan();
  }, []);


  const getPlanStatus = (item: DailyPlan['items'][number]) => {
    if (item.completed) return { status: 'done' as const, tag: '已完成' };

    let status: 'doing' | 'todo' = 'todo';
    let tag = '待开始';

    if (item.timeSlot) {
      const [start, end] = item.timeSlot.split('-');
      if (start && end) {
        const [startH, startM] = start.split(':').map(Number);
        const [endH, endM] = end.split(':').map(Number);
        const startMin = startH * 60 + (startM || 0);
        const endMin = endH * 60 + (endM || 0);
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        if (nowMin >= startMin && nowMin <= endMin) {
          status = 'doing';
          tag = '进行中';
        }
      }
    }

    return { status, tag };
  };

  // === 四大场景 ===
  const scenes = [
    { title: '线上课堂', subtitle: '课前·课中学习', icon: 'microphone' as const, btnText: '去学习', bg: '#F3E8FF', color: '#7C3AED' },
    { title: '自习室', subtitle: '专注自习·沉浸学习', icon: 'seedling' as const, btnText: '去自习', bg: '#DCFCE7', color: '#16A34A' },
    { title: '课后学习', subtitle: '刷题巩固·智能复习', icon: 'magnifying-glass' as const, btnText: '去学习', bg: '#DBEAFE', color: '#2563EB' },
    { title: '成长中心', subtitle: '计划管理·习惯养成', icon: 'chart-line' as const, btnText: '去看看', bg: '#FEF3C7', color: '#D97706' },
  ];

  // === 今日学习数据 ===
  const todayStats = [
    { label: '学习时长', value: '4.8', unit: 'h', compare: '较昨日 ↑ 1.2 h', color: '#8B6DFF', icon: 'clock' as const },
    { label: '任务完成度', value: '6', unit: '/8', compare: '较昨日 6 个', color: '#5EA9FF', icon: 'circle-check' as const },
    { label: '专注时长', value: '3.6', unit: 'h', compare: '番茄钟 6 次', color: '#FFB84D', icon: 'hourglass-half' as const },
    { label: '笔记数量', value: '2', unit: '篇', compare: '较昨日 ↑ 1 篇', color: '#63C96A', icon: 'bookmark' as const },
  ];

  return (
    <ScrollView style={[webStyles.page, { backgroundColor: '#FFFDF8' }]} contentContainerStyle={webStyles.pageContent} showsVerticalScrollIndicator={false}>
      {/* ===== 顶部：欢迎 + 操作区 ===== */}
      <View style={webStyles.header}>
        <View style={{ flex: 1 }}>
          <View style={webStyles.hiRow}>
            <ThemedText style={webStyles.hi}>Hi，欢迎回来 </ThemedText>
            <Text style={webStyles.hiEmoji}>👋</Text>
          </View>
          <ThemedText style={webStyles.hiSub}>今天也要元气满满地学习哦！</ThemedText>
        </View>

        <View style={webStyles.headerRight}>
          <TouchableOpacity style={webStyles.headerIconBtn} activeOpacity={0.7}>
            <Ionicons name="search" size={20} color="#666" />
          </TouchableOpacity>
          <TouchableOpacity style={webStyles.headerIconBtn} activeOpacity={0.7}>
            <Ionicons name="notifications-outline" size={20} color="#666" />
            <View style={webStyles.badge}><Text style={webStyles.badgeText}>3</Text></View>
          </TouchableOpacity>
          <TouchableOpacity style={webStyles.headerIconBtn} activeOpacity={0.7}>
            <Ionicons name="calendar-clear-outline" size={20} color="#666" />
          </TouchableOpacity>
          <View style={webStyles.streakPill}>
            <Text style={webStyles.streakEmoji}>🌱</Text>
            <ThemedText style={webStyles.streakText}>连续学习 {streakDays} 天</ThemedText>
          </View>
        </View>
      </View>

      {/* ===== 第一行：今日打卡 + 学习能量 ===== */}
      <View style={webStyles.row}>
        {/* 🌱 今日打卡·收种子 */}
        <View style={[webStyles.card, webStyles.streakCard]}>
          <View style={webStyles.cardHeader}>
            <View style={webStyles.cardTitleRow}>
              <Text style={webStyles.cardIconEmoji}>🌱</Text>
              <ThemedText style={webStyles.cardTitle}>今日打卡·收种子</ThemedText>
              <View style={webStyles.infoDot}><Text style={webStyles.infoDotText}>i</Text></View>
            </View>
            <TouchableOpacity><ThemedText style={webStyles.cardMore}>打卡日历 &gt;</ThemedText></TouchableOpacity>
          </View>

          <View style={webStyles.seedRow}>
            {weekDays.map((d, i) => {
              const isToday = i === 6;
              const done = completedFlags[i];
              return (
                <View key={d} style={webStyles.seedItem}>
                  <View style={[
                    webStyles.seedCircle,
                    isToday && webStyles.seedCircleToday,
                    done && !isToday && webStyles.seedCircleDone,
                  ]}>
                    <Text style={[
                      webStyles.seedEmoji,
                      isToday ? webStyles.seedEmojiToday : (done ? webStyles.seedEmojiDone : webStyles.seedEmojiOff)
                    ]}>
                      {isToday ? (claimedToday ? '🌱' : '🌰') : (done ? '🌱' : '·')}
                    </Text>
                    {isToday && !claimedToday && (
                      <View style={webStyles.seedDot} />
                    )}
                  </View>
                  <ThemedText style={[
                    webStyles.seedLabel,
                    isToday && webStyles.seedLabelToday,
                  ]}>{d}</ThemedText>
                </View>
              );
            })}
          </View>

          <ThemedText style={webStyles.streakTip}>
            已连续学习 <Text style={webStyles.streakDaysText}>{streakDays} 天</Text>，累计收获 <Text style={webStyles.streakDaysText}>{seedCount}</Text> 颗种子
          </ThemedText>
          <ThemedText style={webStyles.streakSubTip}>10 颗种子 = 1 次浇水，让小树快快长大～</ThemedText>

          <TouchableOpacity
            style={[webStyles.streakBtn, claimedToday && { backgroundColor: '#A7F3D0' }]}
            activeOpacity={0.85}
            onPress={handleClaimSeeds}
            disabled={claimedToday}
          >
            <ThemedText style={webStyles.streakBtnText}>
              {claimedToday ? '今日种子已领取' : '去学习，领取今日种子！'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        {/* 🌳 学习能量·种小树 */}
        <View style={[webStyles.card, webStyles.treeCard]}>
          <View style={webStyles.cardHeader}>
            <View style={webStyles.cardTitleRow}>
              <Text style={webStyles.cardIconEmoji}>🌳</Text>
              <ThemedText style={webStyles.cardTitle}>学习能量·种小树</ThemedText>
              <View style={webStyles.infoDot}><Text style={webStyles.infoDotText}>i</Text></View>
            </View>
            <TouchableOpacity><ThemedText style={webStyles.cardMore}>我的森林 &gt;</ThemedText></TouchableOpacity>
          </View>

          <View style={webStyles.treeBody}>
            {/* 左侧树苗插图 */}
            <View style={webStyles.treeLeft}>
              <View style={webStyles.treeIllustration}>
                <Text style={webStyles.treeEmoji}>{treeLevelInfo.emoji}</Text>
              </View>
              <View style={webStyles.treeLvBadge}>
                <ThemedText style={webStyles.treeLvText}>Lv.{treeState?.treeLevel || 1}</ThemedText>
                <ThemedText style={webStyles.treeLvName}>{treeLevelInfo.name}</ThemedText>
              </View>
              <View style={webStyles.waterDrop}>
                <Text style={webStyles.waterEmoji}>💧</Text>
                <ThemedText style={webStyles.waterText}>{waterDropCount}</ThemedText>
              </View>
            </View>

            {/* 右侧进度区 */}
            <View style={webStyles.treeRight}>
              <ThemedText style={webStyles.treeTimeText}>
                今日已学习 <Text style={webStyles.treeTimeNum}>{learnedMinutes}</Text> 分钟
              </ThemedText>
              <ThemedText style={webStyles.treeTimeText}>
                还需 <Text style={webStyles.treeTimeNum}>{Math.max(0, targetMinutes - learnedMinutes)}</Text> 分钟可再获种子
              </ThemedText>

              <View style={webStyles.treeProgressOuter}>
                <View style={[webStyles.treeProgressInner, { width: `${treeProgressPercent}%` }]} />
              </View>
              <ThemedText style={webStyles.treeProgressLabel}>{treeLevelInfo.desc}</ThemedText>

              <ThemedText style={webStyles.treeWaterText}>
                已有 <Text style={webStyles.treeWaterNum}>{waterDropCount}</Text> 滴水，可用来浇水升级
              </ThemedText>

              <TouchableOpacity
                style={[webStyles.treeBtn, waterDropCount <= 0 && { backgroundColor: '#D1D5DB' }]}
                activeOpacity={0.85}
                onPress={handleWaterTree}
                disabled={waterDropCount <= 0}
              >
                <ThemedText style={webStyles.treeBtnText}>
                  {waterDropCount > 0 ? '💧 给小树浇水' : '水滴不足，先去打卡'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* ===== 第二行：今日计划 + 四大场景 ===== */}
      <View style={webStyles.row}>
        {/* 📋 今日计划 */}
        <View style={[webStyles.card, webStyles.planCard]}>
          <View style={webStyles.cardHeader}>
            <View style={webStyles.cardTitleRow}>
              <Text style={webStyles.cardIconEmoji}>📋</Text>
              <ThemedText style={webStyles.cardTitle}>今日计划</ThemedText>
            </View>
            <TouchableOpacity onPress={() => router.push('/study-room')}><ThemedText style={webStyles.cardMore}>查看全部 &gt;</ThemedText></TouchableOpacity>

          </View>

          {todayPlan && todayPlan.items.length > 0 ? (
            todayPlan.items.map((item, i) => {
              const { status, tag } = getPlanStatus(item);
              const dotColors = ['#FF6B8A', '#5EA9FF', '#63C96A', '#FFB84D', '#8B6DFF', '#F59E0B'];
              const color = dotColors[i % dotColors.length];
              return (
                <View key={item.id} style={[webStyles.planItem, i === todayPlan.items.length - 1 && webStyles.planItemLast]}>
                  <View style={[webStyles.planDot, { backgroundColor: color }]} />
                  <ThemedText style={webStyles.planTimeText}>{item.timeSlot || '全天'}</ThemedText>
                  <ThemedText style={webStyles.planTitle}>{item.title}</ThemedText>
                  <View style={[
                    webStyles.planTag,
                    status === 'done' && webStyles.planTagDone,
                    status === 'doing' && webStyles.planTagDoing,
                    status === 'todo' && webStyles.planTagTodo,
                  ]}>
                    <ThemedText style={[
                      webStyles.planTagText,
                      status === 'done' && webStyles.planTagTextDone,
                      status === 'doing' && webStyles.planTagTextDoing,
                      status === 'todo' && webStyles.planTagTextTodo,
                    ]}>{tag}</ThemedText>
                  </View>
                  {status === 'done' ? (
                    <Ionicons name="checkmark-circle" size={22} color="#63C96A" />
                  ) : (
                    <View style={webStyles.planCheckEmpty} />
                  )}
                </View>
              );
            })
          ) : (
            <View style={webStyles.emptyPlanHint}>
              <ThemedText style={webStyles.emptyPlanText}>还没有今日计划，去添加一个吧～</ThemedText>
            </View>
          )}

          <TouchableOpacity style={webStyles.addPlanRow} activeOpacity={0.7} onPress={() => router.push('/growth/plan-import')}>
            <Ionicons name="add" size={16} color="#8B5A1A" />
            <ThemedText style={webStyles.addPlanText}>添加计划</ThemedText>
          </TouchableOpacity>

        </View>

        {/* 🎯 四大学习场景 */}
        <View style={[webStyles.card, webStyles.sceneCard]}>
          <View style={webStyles.cardHeader}>
            <View style={webStyles.cardTitleRow}>
              <Text style={webStyles.cardIconEmoji}>🎯</Text>
              <ThemedText style={webStyles.cardTitle}>四大学习场景</ThemedText>
            </View>
            <TouchableOpacity><ThemedText style={webStyles.cardMore}>全部功能 &gt;</ThemedText></TouchableOpacity>
          </View>

          <View style={webStyles.sceneGrid}>
            {scenes.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={[webStyles.sceneItem, { backgroundColor: s.bg }]}
                activeOpacity={0.85}
                onPress={() => {
                  if (i === 0) router.push('/meeting-record');
                  else if (i === 1) router.push('/study-room');
                  else if (i === 2) router.push('/photo');
                  else router.push('/(tabs)/growth');
                }}
              >
                <View style={[webStyles.sceneIconBox, { backgroundColor: '#FFFFFFCC' }]}>
                  <FontAwesome6 name={s.icon} size={20} color={s.color} />
                </View>
                <ThemedText style={[webStyles.sceneTitle, { color: s.color }]}>{s.title}</ThemedText>
                <ThemedText style={webStyles.sceneSubtitle}>{s.subtitle}</ThemedText>
                <View style={webStyles.sceneBtn}>
                  <ThemedText style={[webStyles.sceneBtnText, { color: s.color }]}>{s.btnText}</ThemedText>
                  <Ionicons name="arrow-forward" size={11} color={s.color} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* ===== 第三行：今日学习数据 + 学习助手 ===== */}
      <View style={webStyles.row}>
        {/* ⏱ 今日学习数据 */}
        <View style={[webStyles.card, webStyles.statsCard]}>
          <View style={webStyles.cardHeader}>
            <View style={webStyles.cardTitleRow}>
              <Text style={webStyles.cardIconEmoji}>⏱</Text>
              <ThemedText style={webStyles.cardTitle}>今日学习数据</ThemedText>
            </View>
          </View>

          <View style={webStyles.statsGrid}>
            {todayStats.map((s, i) => (
              <View key={i} style={webStyles.statsItem}>
                <View style={[webStyles.statsIconCircle, { backgroundColor: s.color + '15' }]}>
                  <FontAwesome6 name={s.icon} size={18} color={s.color} />
                </View>
                <ThemedText style={webStyles.statsLabel}>{s.label}</ThemedText>
                <View style={webStyles.statsValueRow}>
                  <ThemedText style={[webStyles.statsValue, { color: s.color }]}>{s.value}</ThemedText>
                  <ThemedText style={webStyles.statsUnit}>{s.unit}</ThemedText>
                </View>
                <ThemedText style={webStyles.statsCompare}>{s.compare}</ThemedText>
              </View>
            ))}
          </View>
        </View>

        {/* 🤖 学习助手 */}
        <View style={[webStyles.card, webStyles.assistantCard]}>
          <View style={webStyles.cardHeader}>
            <View style={webStyles.cardTitleRow}>
              <Text style={webStyles.cardIconEmoji}>🤖</Text>
              <ThemedText style={webStyles.cardTitle}>学习助手</ThemedText>
            </View>
          </View>

          <View style={webStyles.assistantBody}>
            <View style={webStyles.assistantAvatar}>
              <Text style={webStyles.assistantEmoji}>🌱</Text>
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText style={webStyles.assistantQ}>有什么学习问题，随时问我吧～</ThemedText>
              <View style={webStyles.assistantInputRow}>
                <TextInput
                  style={webStyles.assistantInput}
                  placeholder="请输入你的问题..."
                  placeholderTextColor="#BBBBBB"
                  value={askText}
                  onChangeText={setAskText}
                />
                <TouchableOpacity style={webStyles.assistantBtn} activeOpacity={0.85}>
                  <Ionicons name="paper-plane" size={14} color="#FFF" />
                  <ThemedText style={webStyles.assistantBtnText}>去提问</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </View>

      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

// ==================== 移动端滚动布局（原有逻辑） ====================
function MobileHomeLayout() {
  const { palette } = useSkin();
  const { theme } = useTheme();
  const router = useSafeRouter();
  const [searchText, setSearchText] = useState('');
  const cal = useCalendarData();
  const dailyQuote = useDailyQuote();

  const mainCards = useMemo(() => [
    { icon: 'microphone-lines' as const, title: '会议记录', subtitle: '录音转文字 · AI总结 · 提取关键词 · 生成学习笔记', tag: 'AI记录', color: C.purple, bgColor: '#8B6DFF12', route: '/meeting-record', btnText: '开始记录' },
    { icon: 'magnifying-glass' as const, title: '智能搜题', subtitle: '拍照搜题 · AI解析 · 举一反三 · 知识点讲解', tag: 'AI解析', color: C.blue, bgColor: '#5EA9FF12', route: '/photo', btnText: '去搜题' },
    { icon: 'lightbulb' as const, title: '自习室', subtitle: '番茄钟 · 在线自习 · 学习伙伴', tag: '沉浸学习', color: C.green, bgColor: '#63C96A12', route: '/study-room', btnText: '进入自习室' },
  ], []);

  const recentItems = [
    { icon: 'folder-open' as const, title: '录音记录', subtitle: '查看已保存的录音纪要', route: '/recording-records', color: palette.primary },
    { icon: 'microphone-lines' as const, title: '会议记录', subtitle: '今日 10:30', route: '/meeting-record', color: C.purple },
    { icon: 'lightbulb' as const, title: '自习室 · 专注时长', subtitle: '昨天 21:40', route: '/study-room', color: C.green },
  ];

  const studyData = [
    { label: '一', hours: 2.5 }, { label: '二', hours: 3.2 }, { label: '三', hours: 1.8 },
    { label: '四', hours: 4.0 }, { label: '五', hours: 2.1 }, { label: '六', hours: 5.5 }, { label: '日', hours: 1.0 },
  ];
  const maxHours = Math.max(...studyData.map(d => d.hours));
  const totalHours = studyData.reduce((s, d) => s + d.hours, 0);

  return (
    <ThemedView style={[mStyles.container, { backgroundColor: C.pageBg }]}>
      <ScrollView contentContainerStyle={mStyles.scroll} showsVerticalScrollIndicator={false}>
        {/* 欢迎 */}
        <View style={mStyles.welcomeSection}>
          <View style={{ flex: 1 }}>
            <ThemedText style={mStyles.welcomeHi}>Hi，欢迎回来 👋</ThemedText>
            <ThemedText style={mStyles.welcomeSub}>今天也要元气满满地学习哦！</ThemedText>
          </View>
        </View>
        <View style={{ marginBottom: 10 }}>
          <SearchBar value={searchText} onChangeText={setSearchText} />
        </View>

        {/* Hero */}
        <LinearGradient colors={[C.heroStart, C.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={mStyles.hero}>
          <View style={mStyles.heroLeft}>
            <ThemedText style={mStyles.heroTitle}>StudyMate</ThemedText>
            <ThemedText style={mStyles.heroTagline}>你的专属学习伙伴</ThemedText>
            <View style={mStyles.heroTags}>
              <View style={mStyles.heroTag}><Ionicons name="flash" size={10} color={C.warmYellow} /><ThemedText style={mStyles.heroTagText}>高效学习</ThemedText></View>
              <View style={mStyles.heroTag}><Ionicons name="heart" size={10} color="#FF6B8A" /><ThemedText style={mStyles.heroTagText}>AI智能陪伴</ThemedText></View>
              <View style={mStyles.heroTag}><Ionicons name="star" size={10} color="#FFB84D" /><ThemedText style={mStyles.heroTagText}>共同成长</ThemedText></View>
            </View>
            <TouchableOpacity style={mStyles.heroBtn} onPress={() => router.push('/meeting-record')} activeOpacity={0.8}>
              <ThemedText style={mStyles.heroBtnText}>开始学习</ThemedText>
              <Ionicons name="arrow-forward" size={14} color="#FFF" style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          </View>
          <View style={mStyles.heroRight}>
            <Image source={require('@/assets/images/mascot-hero.jpg')} style={mStyles.mascotImage} resizeMode="contain" />
          </View>
        </LinearGradient>

        {/* 分区标题 */}
        <View style={mStyles.sectionHeader}>
          <ThemedText style={mStyles.sectionTitle}>✨ 一站式学习服务</ThemedText>
        </View>

        {/* 会议记录大卡片 */}
        <TouchableOpacity style={[mStyles.fCardLarge, { backgroundColor: mainCards[0].bgColor }]} activeOpacity={0.85} onPress={() => router.push(mainCards[0].route)}>
          <View style={[mStyles.cardTag, { backgroundColor: mainCards[0].color + '25' }]}>
            <ThemedText style={[mStyles.cardTagText, { color: mainCards[0].color }]}>{mainCards[0].tag}</ThemedText>
          </View>
          <View style={[mStyles.fIconLg, { backgroundColor: mainCards[0].color + '20' }]}>
            <FontAwesome6 name={mainCards[0].icon} size={24} color={mainCards[0].color} />
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText style={mStyles.fTitleLg}>{mainCards[0].title}</ThemedText>
            <ThemedText style={mStyles.fSubLg}>{mainCards[0].subtitle}</ThemedText>
              <View style={mStyles.fBtn}>
                <ThemedText style={[mStyles.fBtnText, { color: mainCards[0].color }]}>{mainCards[0].btnText}</ThemedText>
                <Ionicons name="arrow-forward" size={12} color={mainCards[0].color} style={{ marginLeft: 3 }} />
              </View>
          </View>
        </TouchableOpacity>

        {/* 双列卡片 */}
        <View style={mStyles.twoCol}>
          {mainCards.slice(1).map((card, idx) => (
            <TouchableOpacity key={idx} style={[mStyles.fCardSm, { backgroundColor: card.bgColor }]} activeOpacity={0.85} onPress={() => router.push(card.route)}>
              <View style={[mStyles.cardTagSm, { backgroundColor: card.color + '25' }]}>
                <ThemedText style={[mStyles.cardTagTextSm, { color: card.color }]}>{card.tag}</ThemedText>
              </View>
              <View style={[mStyles.fIconSm, { backgroundColor: card.color + '20' }]}>
                <FontAwesome6 name={card.icon} size={18} color={card.color} />
              </View>
              <ThemedText style={mStyles.fTitleSm}>{card.title}</ThemedText>
              <ThemedText style={mStyles.fSubSm} numberOfLines={2}>{card.subtitle}</ThemedText>
              <View style={mStyles.fBtn}>
                <ThemedText style={[mStyles.fBtnText, { color: card.color }]}>{card.btnText}</ThemedText>
                <Ionicons name="arrow-forward" size={11} color={card.color} style={{ marginLeft: 2 }} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* 最近使用 */}
        <View style={mStyles.sectionHeader}>
          <ThemedText style={mStyles.sectionTitleSm}>🕒 最近使用</ThemedText>
          <TouchableOpacity activeOpacity={0.6}>
            <ThemedText style={mStyles.seeMore}>查看更多 ›</ThemedText>
          </TouchableOpacity>
        </View>
        {recentItems.map((item, idx) => (
          <TouchableOpacity key={idx} style={mStyles.recentCard} activeOpacity={0.7} onPress={() => router.push(item.route)}>
            <View style={[mStyles.recentIcon, { backgroundColor: item.color + '15' }]}>
              <FontAwesome6 name={item.icon} size={16} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText style={mStyles.recentTitle}>{item.title}</ThemedText>
              <ThemedText style={mStyles.recentSub}>{item.subtitle}</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#CCCCCC" />
          </TouchableOpacity>
        ))}

        {/* 日历 */}
        <View style={mStyles.sectionHeader}>
          <ThemedText style={mStyles.sectionTitleSm}>{cal.year}年{cal.monthName}</ThemedText>
        </View>
        <View style={mStyles.calCard}>
          <View style={mStyles.calWeekRow}>
            {cal.weekDays.map((d, i) => (
              <View key={i} style={mStyles.calCell}><ThemedText style={mStyles.calWeekLbl}>{d}</ThemedText></View>
            ))}
          </View>
          {cal.weeks.map((week, wi) => (
            <View key={wi} style={mStyles.calWeekRow}>
              {week.map((day, di) => {
                const isToday = day === cal.today;
                return (
                  <View key={di} style={mStyles.calCell}>
                    {day !== null && (
                      <View style={[mStyles.calDay, isToday && mStyles.calToday]}>
                        <ThemedText style={[mStyles.calDayText, isToday && mStyles.calTodayText]}>{day}</ThemedText>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        {/* 今日计划 */}
        <View style={mStyles.sectionHeader}>
          <ThemedText style={mStyles.sectionTitleSm}>今日计划</ThemedText>
          <Ionicons name="add-circle-outline" size={16} color={C.warmYellow} />
        </View>
        <View style={mStyles.planCard}>
          {[
            { title: '高数复习', time: '09:00~11:00', color: '#FF6B8A' },
            { title: '英语背诵', time: '14:00~15:00', color: C.blue },
            { title: '线代刷题', time: '19:00~20:30', color: C.green },
          ].map((plan, idx) => (
            <View key={idx} style={mStyles.planItem}>
              <View style={[mStyles.planDot, { backgroundColor: plan.color }]} />
              <View style={{ flex: 1 }}>
                <ThemedText style={mStyles.planTitle}>{plan.title}</ThemedText>
                <ThemedText style={mStyles.planTime}>{plan.time}</ThemedText>
              </View>
              <Ionicons name="ellipsis-horizontal" size={12} color="#CCCCCC" />
            </View>
          ))}
        </View>

        {/* 学习数据 */}
        <View style={mStyles.sectionHeader}>
          <ThemedText style={mStyles.sectionTitleSm}>学习数据</ThemedText>
        </View>
        <View style={mStyles.statsCard}>
          <View style={mStyles.statsHeaderRow}>
            <ThemedText style={mStyles.statsLabel}>本周学习</ThemedText>
            <View style={{ alignItems: 'flex-end' }}>
              <ThemedText style={mStyles.statsValue}>{totalHours.toFixed(1)}小时</ThemedText>
              <View style={mStyles.statsBadge}>
                <Ionicons name="arrow-up" size={8} color="#63C96A" />
                <ThemedText style={mStyles.statsBadgeText}>较上周 +2.4h</ThemedText>
              </View>
            </View>
          </View>
          <View style={mStyles.chartContainer}>
            {studyData.map((d, idx) => (
              <View key={idx} style={mStyles.chartCol}>
                <View style={[mStyles.chartBar, { height: `${(d.hours / maxHours) * 100}%` as any, backgroundColor: d.hours === maxHours ? C.warmYellow : '#FDE8B6' }]} />
                <ThemedText style={mStyles.chartLabel}>{d.label}</ThemedText>
              </View>
            ))}
          </View>
        </View>

        {/* 每日一句 */}
        <View style={mStyles.quoteCard}>
          <FontAwesome6 name="quote-left" size={14} color={C.warmYellow} style={{ marginBottom: 6 }} />
          <ThemedText style={mStyles.quoteText}>{dailyQuote}</ThemedText>
          <View style={mStyles.quoteFooter}>
            <ThemedText style={mStyles.quoteAttr}>— 每日一句</ThemedText>
            <Ionicons name="heart-outline" size={12} color="#E88B8B" />
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

// ==================== 主页入口 ====================
export default function HomeScreen() {
  if (Platform.OS === 'web') {
    return <WebHomeLayout />;
  }
  return <MobileHomeLayout />;
}

// ==================== 共享样式 ====================
const s = StyleSheet.create({
  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 20,
    paddingHorizontal: 14, height: 40,
    borderWidth: 1, borderColor: '#F0EDE8',
  },
  searchInput: {
    flex: 1, fontSize: 13, color: '#2E2E2E', paddingVertical: 0,
  },
  /* Feature Card */
  fCard: {
    borderRadius: 18, padding: 16, position: 'relative',
  },
  fCardCompact: {
    flex: 1, borderRadius: 16, padding: 18, position: 'relative',
    minHeight: 160,
  },
  fTag: {
    position: 'absolute', top: 12, right: 12,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
  },
  fTagText: { fontSize: 12, fontWeight: '700' },
  fIcon: {
    justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  fTitle: { fontSize: 16, fontWeight: '700', color: '#2E2E2E', marginBottom: 4 },
  fTitleSm: { fontSize: 15, fontWeight: '700', color: '#2E2E2E', marginBottom: 4 },
  fSubtitle: { fontSize: 11, color: '#7A7A7A', lineHeight: 15, marginBottom: 10 },
  fBtn: { flexDirection: 'row', alignItems: 'center' },
  fBtnText: { fontSize: 12, fontWeight: '600' },
});

// ==================== Web 端样式 ====================
const webStyles = StyleSheet.create({
  page: {
    flex: 1,
  },
  pageContent: {
    padding: 20,
    paddingBottom: 40,
  },

  /* ===== Header ===== */
  header: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 18,
  },
  hiRow: { flexDirection: 'row', alignItems: 'center' },
  hi: { fontSize: 22, fontWeight: '800', color: C.headingText },
  hiEmoji: { fontSize: 22 },
  hiSub: { fontSize: 13, color: C.bodyText, marginTop: 2 },
  headerRight: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  headerIconBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center',
    position: 'relative',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  badge: {
    position: 'absolute', top: 4, right: 4,
    backgroundColor: '#EF4444',
    minWidth: 16, height: 16, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  streakPill: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF4E0',
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 18, gap: 4,
  },
  streakEmoji: { fontSize: 14 },
  streakText: { fontSize: 12, color: '#8B5A1A', fontWeight: '600' },

  /* ===== Row / Card 基础 ===== */
  row: {
    flexDirection: 'row', gap: 14, marginBottom: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 14,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardIconEmoji: { fontSize: 16 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.headingText },
  cardMore: { fontSize: 12, color: '#AAAAAA', fontWeight: '500' },
  infoDot: {
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: '#E0E0E0',
    justifyContent: 'center', alignItems: 'center',
    marginLeft: 2,
  },
  infoDotText: { fontSize: 9, color: '#888', fontWeight: '700' },

  /* ===== 🌱 今日打卡 ===== */
  streakCard: { flex: 1.05 },
  seedRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginBottom: 14, paddingHorizontal: 4,
  },
  seedItem: { alignItems: 'center', gap: 6 },
  seedCircle: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center', alignItems: 'center',
    position: 'relative',
  },
  seedCircleDone: { backgroundColor: '#DCFCE7' },
  seedCircleToday: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#FEF3C7',
    borderWidth: 2, borderColor: '#D97706',
  },
  seedEmoji: { fontSize: 18 },
  seedEmojiOff: { opacity: 0.3, fontSize: 14 },
  seedEmojiDone: { opacity: 1 },
  seedEmojiToday: { fontSize: 22 },
  seedDot: {
    position: 'absolute', top: 2, right: 2,
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  seedLabel: { fontSize: 11, color: '#888' },
  seedLabelToday: { color: '#D97706', fontWeight: '700' },
  streakTip: {
    fontSize: 13, color: C.headingText, textAlign: 'center', marginBottom: 4,
  },
  streakDaysText: { color: '#16A34A', fontWeight: '800' },
  streakPctText: { color: '#F59E0B', fontWeight: '800' },
  streakSubTip: { fontSize: 11, color: '#B45309', textAlign: 'center', marginBottom: 12 },
  streakBtn: {
    backgroundColor: '#F59E0B',
    paddingVertical: 10, borderRadius: 22,
    alignItems: 'center',
  },
  streakBtnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },

  /* ===== 🌱 学习能量·种小树 ===== */
  treeCard: { flex: 1 },
  treeBody: { flexDirection: 'row', alignItems: 'stretch' },
  treeLeft: {
    width: 130,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    marginRight: 14,
    paddingVertical: 12,
    position: 'relative',
  },
  treeIllustration: {
    width: 80, height: 80,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 6,
  },
  treeEmoji: { fontSize: 56 },
  treeLvBadge: {
    backgroundColor: '#A0826D',
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 8,
    alignItems: 'center',
  },
  treeLvText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  treeLvName: { color: '#FFF', fontSize: 9 },
  waterDrop: {
    position: 'absolute', top: 10, right: 10,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 8,
    flexDirection: 'row', alignItems: 'center', gap: 2,
  },
  waterEmoji: { fontSize: 10 },
  waterText: { color: '#2563EB', fontSize: 9, fontWeight: '700' },
  treeRight: { flex: 1, justifyContent: 'space-between' },
  treeTimeText: { fontSize: 12, color: '#374151', marginBottom: 2 },
  treeTimeNum: { color: '#16A34A', fontWeight: '800' },
  treeProgressOuter: {
    height: 8, backgroundColor: '#E5E7EB',
    borderRadius: 4, marginTop: 6, marginBottom: 4, overflow: 'hidden',
  },
  treeProgressInner: {
    height: 8, backgroundColor: '#22C55E', borderRadius: 4,
  },
  treeProgressLabel: {
    fontSize: 10, color: '#9CA3AF', textAlign: 'right', marginBottom: 6,
  },
  treeWaterText: { fontSize: 11, color: '#374151', marginBottom: 8 },
  treeWaterNum: { color: '#16A34A', fontWeight: '800' },
  treeBtn: {
    backgroundColor: '#22C55E',
    paddingVertical: 9, borderRadius: 20,
    alignItems: 'center',
  },
  treeBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },

  /* ===== 📋 今日计划 ===== */
  planCard: { flex: 1.1 },
  planItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  planItemLast: { borderBottomWidth: 0 },
  planDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  planTimeText: { fontSize: 11, color: '#6B7280', width: 88, fontWeight: '500' },
  planTitle: { flex: 1, fontSize: 13, color: C.headingText, fontWeight: '600' },
  planTag: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10,
    marginRight: 8,
  },
  planTagDone: { backgroundColor: '#DCFCE7' },
  planTagDoing: { backgroundColor: '#DBEAFE' },
  planTagTodo: { backgroundColor: '#F3F4F6' },
  planTagText: { fontSize: 10, fontWeight: '600' },
  planTagTextDone: { color: '#16A34A' },
  planTagTextDoing: { color: '#2563EB' },
  planTagTextTodo: { color: '#6B7280' },
  planCheckEmpty: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: '#D1D5DB',
  },
  addPlanRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, gap: 4,
    marginTop: 6,
  },
  addPlanText: { fontSize: 13, color: '#8B5A1A', fontWeight: '600' },
  emptyPlanHint: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyPlanText: { fontSize: 13, color: '#9CA3AF' },

  /* ===== 🎯 四大学习场景 ===== */
  sceneCard: { flex: 1 },
  sceneGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
  },
  sceneItem: {
    width: ((typeof Platform !== 'undefined' && Platform.OS === 'web') ? 'calc(50% - 5px)' : '48.5%') as any,
    borderRadius: 14,
    padding: 12,
    minHeight: 140,
  },
  sceneIconBox: {
    width: 40, height: 40, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 8,
  },
  sceneTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  sceneSubtitle: { fontSize: 10, color: '#6B7280', marginBottom: 10 },
  sceneBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  sceneBtnText: { fontSize: 11, fontWeight: '600' },

  /* ===== ⏱ 今日学习数据 ===== */
  statsCard: { flex: 1.3 },
  statsGrid: {
    flexDirection: 'row', gap: 8,
  },
  statsItem: {
    flex: 1, alignItems: 'center',
    paddingVertical: 4,
  },
  statsIconCircle: {
    width: 36, height: 36, borderRadius: 18,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 6,
  },
  statsLabel: { fontSize: 11, color: '#6B7280', marginBottom: 4 },
  statsValueRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
  statsValue: { fontSize: 22, fontWeight: '800' },
  statsUnit: { fontSize: 12, color: '#6B7280', marginLeft: 2 },
  statsCompare: { fontSize: 10, color: '#9CA3AF' },

  /* ===== 🤖 学习助手 ===== */
  assistantCard: { flex: 1, backgroundColor: '#F0FDF4' },
  assistantBody: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  assistantAvatar: {
    width: 70, height: 70, borderRadius: 35,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#22C55E',
  },
  assistantEmoji: { fontSize: 36 },
  assistantQ: { fontSize: 12, color: '#374151', marginBottom: 8 },
  assistantInputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  assistantInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 12, paddingVertical: 7,
    fontSize: 12, color: C.headingText,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  assistantBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#22C55E',
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 18, gap: 3,
  },
  assistantBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
});

// ==================== 移动端样式（紧凑版·一屏填满） ====================
const mStyles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 20 },
  welcomeSection: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  welcomeHi: { fontSize: 20, fontWeight: '800', color: C.headingText },
  welcomeSub: { fontSize: 11, color: C.bodyText, marginTop: 2 },

  hero: {
    borderRadius: 18, paddingHorizontal: 16, paddingVertical: 16,
    marginBottom: 14, flexDirection: 'row', alignItems: 'center', overflow: 'hidden',
  },
  heroLeft: { flex: 1, paddingRight: 8 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: C.headingText, letterSpacing: 0.5 },
  heroTagline: { fontSize: 13, color: '#5A4A2A', marginTop: 3, fontWeight: '600' },
  heroTags: { flexDirection: 'row', marginTop: 8, gap: 6 },
  heroTag: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF80',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, gap: 3,
  },
  heroTagText: { fontSize: 10, color: '#5A4A2A', fontWeight: '500' },
  heroBtn: {
    marginTop: 10, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    backgroundColor: '#FFD86B', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 18,
  },
  heroBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  heroRight: { width: 90, height: 90, justifyContent: 'center', alignItems: 'center' },
  mascotImage: { width: 90, height: 90, borderRadius: 14 },

  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 8, marginTop: 2,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.headingText },
  sectionTitleSm: { fontSize: 14, fontWeight: '700', color: C.headingText },
  seeMore: { fontSize: 11, color: '#BBBBBB', fontWeight: '500' },

  fCardLarge: {
    borderRadius: 16, padding: 14, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', position: 'relative',
  },
  cardTag: { position: 'absolute', top: 8, right: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  cardTagText: { fontSize: 10, fontWeight: '700' },
  fIconLg: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  fTitleLg: { fontSize: 15, fontWeight: '700', color: C.headingText, marginBottom: 2 },
  fSubLg: { fontSize: 10, color: C.bodyText, lineHeight: 14, marginBottom: 4 },

  twoCol: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  fCardSm: { flex: 1, borderRadius: 14, padding: 12, position: 'relative' },
  cardTagSm: { position: 'absolute', top: 8, right: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  cardTagTextSm: { fontSize: 9, fontWeight: '700' },
  fIconSm: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  fTitleSm: { fontSize: 13, fontWeight: '700', color: C.headingText, marginBottom: 2 },
  fSubSm: { fontSize: 10, color: C.bodyText, lineHeight: 14, marginBottom: 6 },

  recentCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 10, marginBottom: 6,
  },
  recentIcon: { width: 30, height: 30, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  recentTitle: { fontSize: 12, fontWeight: '600', color: C.headingText },
  recentSub: { fontSize: 10, color: C.bodyText, marginTop: 1 },

  calCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, marginBottom: 12 },
  calWeekRow: { flexDirection: 'row' },
  calCell: { flex: 1, height: 28, justifyContent: 'center', alignItems: 'center' },
  calWeekLbl: { fontSize: 10, fontWeight: '600', color: '#AAAAAA' },
  calDay: { width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  calToday: { backgroundColor: '#FFD86B' },
  calDayText: { fontSize: 12, color: C.headingText },
  calTodayText: { color: '#FFFFFF', fontWeight: '700' },

  planCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, marginBottom: 12 },
  planItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F0EDE8',
  },
  planDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  planTitle: { fontSize: 12, fontWeight: '600', color: C.headingText },
  planTime: { fontSize: 10, color: C.bodyText, marginTop: 1 },

  statsCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12 },
  statsHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  statsLabel: { fontSize: 12, color: C.bodyText },
  statsValue: { fontSize: 18, fontWeight: '800', color: '#FFD86B' },
  statsBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#63C96A15', paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 6, marginTop: 3, gap: 2,
  },
  statsBadgeText: { fontSize: 9, fontWeight: '600', color: '#63C96A' },
  chartContainer: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', height: 80, paddingHorizontal: 2,
  },
  chartCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' as any },
  chartBar: { width: 14, borderRadius: 7, marginBottom: 4, minHeight: 3 },
  chartLabel: { fontSize: 10, color: '#AAAAAA' },

  quoteCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 0 },
  quoteText: { fontSize: 13, fontWeight: '500', color: C.headingText, lineHeight: 20 },
  quoteFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  quoteAttr: { fontSize: 10, color: '#CCCCCC' },
});
