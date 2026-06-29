import React, { useMemo, useState } from 'react';
import {
  View,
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
  const { theme } = useTheme();
  const [searchText, setSearchText] = useState('');
  const cal = useCalendarData();
  const dailyQuote = useDailyQuote();

  const cards = useMemo(() => [
    { icon: 'microphone-lines' as const, title: '会议记录', subtitle: '录音转文字 · AI总结 · 提取关键词', tag: 'AI记录', color: C.purple, bgColor: '#8B6DFF12', route: '/meeting-record', btnText: '开始记录' },
    { icon: 'magnifying-glass' as const, title: '智能搜题', subtitle: '拍照搜题 · AI解析', tag: 'AI解析', color: C.blue, bgColor: '#5EA9FF12', route: '/photo', btnText: '去搜题' },
    { icon: 'lightbulb' as const, title: '自习室', subtitle: '番茄钟 · 在线自习', tag: '沉浸学习', color: C.green, bgColor: '#63C96A12', route: '/study-room', btnText: '进入自习室' },
  ], []);

  const recents = [
    { icon: 'folder-open' as const, title: '录音记录', sub: '查看已保存的录音纪要', route: '/recording-records', color: palette.primary },
    { icon: 'microphone-lines' as const, title: '会议记录', sub: '今日 10:30', route: '/meeting-record', color: C.purple },
    { icon: 'lightbulb' as const, title: '自习室', sub: '昨天 21:40', route: '/study-room', color: C.green },
  ];

  const plans = [
    { title: '高数复习', time: '09:00~11:00', color: '#FF6B8A' },
    { title: '英语背诵', time: '14:00~15:00', color: C.blue },
    { title: '线代刷题', time: '19:00~20:30', color: C.green },
  ];

  const studyData = [
    { label: '一', hours: 2.5 }, { label: '二', hours: 3.2 }, { label: '三', hours: 1.8 },
    { label: '四', hours: 4.0 }, { label: '五', hours: 2.1 }, { label: '六', hours: 5.5 }, { label: '日', hours: 1.0 },
  ];
  const maxH = Math.max(...studyData.map(d => d.hours));
  const totalH = studyData.reduce((s, d) => s + d.hours, 0);

  const router = useSafeRouter();

  return (
    <View style={[webStyles.page, { backgroundColor: C.pageBg }]}>
      {/* ===== 顶部：欢迎 + 搜索 ===== */}
      <View style={webStyles.header}>
        <View style={{ flex: 1 }}>
          <ThemedText style={webStyles.hi}>Hi，欢迎回来 👋</ThemedText>
          <ThemedText style={webStyles.hiSub}>今天也要元气满满地学习哦！</ThemedText>
        </View>
        <View style={{ width: 220 }}>
          <SearchBar value={searchText} onChangeText={setSearchText} />
        </View>
      </View>

      {/* ===== 主体：双栏 ===== */}
      <View style={webStyles.body}>
        {/* ----- 左栏 ----- */}
        <View style={webStyles.leftCol}>
          {/* Hero Banner 紧凑版 */}
          <LinearGradient
            colors={[C.heroStart, C.heroEnd]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={webStyles.hero}
          >
            <View style={{ flex: 1 }}>
              <ThemedText style={webStyles.heroTitle}>StudyMate</ThemedText>
              <ThemedText style={webStyles.heroTagline}>你的专属学习伙伴</ThemedText>
              <View style={webStyles.heroTags}>
                <View style={webStyles.heroTag}><Ionicons name="flash" size={11} color={C.warmYellow} /><ThemedText style={webStyles.heroTagText}>高效学习</ThemedText></View>
                <View style={webStyles.heroTag}><Ionicons name="heart" size={11} color="#FF6B8A" /><ThemedText style={webStyles.heroTagText}>AI陪伴</ThemedText></View>
                <View style={webStyles.heroTag}><Ionicons name="star" size={11} color="#FFB84D" /><ThemedText style={webStyles.heroTagText}>共同成长</ThemedText></View>
              </View>
            </View>
            <Image source={require('@/assets/images/mascot-hero.jpg')} style={webStyles.heroImg} resizeMode="contain" />
          </LinearGradient>

          {/* 功能卡片：三列 */}
          <View style={webStyles.cardsRow}>
            {cards.map((c, i) => (
              <FeatureCard key={i} {...c} compact />
            ))}
          </View>

          {/* 最近使用 + 每日一句 */}
          <View style={webStyles.bottomLeft}>
            <View style={webStyles.sectionHeader}>
              <ThemedText style={webStyles.sectionTitle}>🕒 最近使用</ThemedText>
            </View>
            {recents.map((r, i) => (
              <TouchableOpacity key={i} style={webStyles.recentItem} activeOpacity={0.6} onPress={() => router.push(r.route)}>
                <View style={[webStyles.recentDot, { backgroundColor: r.color + '30' }]}>
                  <FontAwesome6 name={r.icon} size={12} color={r.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText style={webStyles.recentTitle}>{r.title}</ThemedText>
                  <ThemedText style={webStyles.recentSub}>{r.sub}</ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={14} color="#CCCCCC" />
              </TouchableOpacity>
            ))}
            {/* 每日一句 */}
            <View style={webStyles.quote}>
              <FontAwesome6 name="quote-left" size={12} color={C.warmYellow} style={{ marginRight: 8 }} />
              <ThemedText style={webStyles.quoteText} numberOfLines={1}>
                {dailyQuote}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* ----- 右栏 ----- */}
        <View style={webStyles.rightCol}>
          {/* 日历 */}
          <View style={webStyles.card}>
            <View style={webStyles.sectionHeader}>
              <ThemedText style={webStyles.sectionTitle}>📅 {cal.year}年{cal.monthName}</ThemedText>
            </View>
            <View style={webStyles.calWeekRow}>
              {cal.weekDays.map((d, i) => (
                <View key={i} style={webStyles.calCell}>
                  <ThemedText style={webStyles.calWeekLabel}>{d}</ThemedText>
                </View>
              ))}
            </View>
            {cal.weeks.map((week, wi) => (
              <View key={wi} style={webStyles.calWeekRow}>
                {week.map((day, di) => {
                  const isToday = day === cal.today;
                  return (
                    <View key={di} style={webStyles.calCell}>
                      {day !== null && (
                        <View style={[webStyles.calDay, isToday && webStyles.calToday]}>
                          <ThemedText style={[webStyles.calDayText, isToday && webStyles.calTodayText]}>{day}</ThemedText>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>

          {/* 今日计划 */}
          <View style={[webStyles.card, { flex: 1 }]}>
            <View style={webStyles.sectionHeader}>
              <ThemedText style={webStyles.sectionTitle}>📋 今日计划</ThemedText>
              <Ionicons name="add-circle-outline" size={16} color={C.warmYellow} />
            </View>
            {plans.map((p, i) => (
              <View key={i} style={webStyles.planItem}>
                <View style={[webStyles.planDot, { backgroundColor: p.color }]} />
                <View style={{ flex: 1 }}>
                  <ThemedText style={webStyles.planTitle}>{p.title}</ThemedText>
                  <ThemedText style={webStyles.planTime}>{p.time}</ThemedText>
                </View>
              </View>
            ))}
          </View>

          {/* 学习数据 */}
          <View style={webStyles.card}>
            <View style={webStyles.sectionHeader}>
              <ThemedText style={webStyles.sectionTitle}>📊 学习数据</ThemedText>
            </View>
            <View style={webStyles.statsRow}>
              <ThemedText style={webStyles.statsTotal}>{totalH.toFixed(1)}h</ThemedText>
              <View style={webStyles.statsBadge}>
                <Ionicons name="arrow-up" size={10} color={C.green} />
                <ThemedText style={webStyles.statsBadgeText}>+2.4h</ThemedText>
              </View>
            </View>
            <View style={webStyles.chart}>
              {studyData.map((d, i) => (
                <View key={i} style={webStyles.chartCol}>
                  <View style={[webStyles.chartBar, { height: `${(d.hours / maxH) * 100}%` as any, backgroundColor: d.hours === maxH ? C.warmYellow : '#FDE8B6' }]} />
                  <ThemedText style={webStyles.chartLabel}>{d.label}</ThemedText>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </View>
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
        <View style={{ marginBottom: 18 }}>
          <SearchBar value={searchText} onChangeText={setSearchText} />
        </View>

        {/* Hero */}
        <LinearGradient colors={[C.heroStart, C.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={mStyles.hero}>
          <View style={mStyles.heroLeft}>
            <ThemedText style={mStyles.heroTitle}>StudyMate</ThemedText>
            <ThemedText style={mStyles.heroTagline}>你的专属学习伙伴</ThemedText>
            <View style={mStyles.heroTags}>
              <View style={mStyles.heroTag}><Ionicons name="flash" size={14} color={C.warmYellow} /><ThemedText style={mStyles.heroTagText}>高效学习</ThemedText></View>
              <View style={mStyles.heroTag}><Ionicons name="heart" size={14} color="#FF6B8A" /><ThemedText style={mStyles.heroTagText}>AI智能陪伴</ThemedText></View>
              <View style={mStyles.heroTag}><Ionicons name="star" size={14} color="#FFB84D" /><ThemedText style={mStyles.heroTagText}>共同成长</ThemedText></View>
            </View>
            <TouchableOpacity style={mStyles.heroBtn} onPress={() => router.push('/meeting-record')} activeOpacity={0.8}>
              <ThemedText style={mStyles.heroBtnText}>开始学习</ThemedText>
              <Ionicons name="arrow-forward" size={18} color="#FFF" style={{ marginLeft: 6 }} />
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
            <FontAwesome6 name={mainCards[0].icon} size={32} color={mainCards[0].color} />
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText style={mStyles.fTitleLg}>{mainCards[0].title}</ThemedText>
            <ThemedText style={mStyles.fSubLg}>{mainCards[0].subtitle}</ThemedText>
            <View style={mStyles.fBtn}>
              <ThemedText style={[mStyles.fBtnText, { color: mainCards[0].color }]}>{mainCards[0].btnText}</ThemedText>
              <Ionicons name="arrow-forward" size={16} color={mainCards[0].color} style={{ marginLeft: 4 }} />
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
                <FontAwesome6 name={card.icon} size={24} color={card.color} />
              </View>
              <ThemedText style={mStyles.fTitleSm}>{card.title}</ThemedText>
              <ThemedText style={mStyles.fSubSm} numberOfLines={2}>{card.subtitle}</ThemedText>
              <View style={mStyles.fBtn}>
                <ThemedText style={[mStyles.fBtnText, { color: card.color }]}>{card.btnText}</ThemedText>
                <Ionicons name="arrow-forward" size={14} color={card.color} style={{ marginLeft: 3 }} />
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
          <Ionicons name="add-circle-outline" size={22} color={C.warmYellow} />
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
              <Ionicons name="ellipsis-horizontal" size={16} color="#CCCCCC" />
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
                <Ionicons name="arrow-up" size={10} color="#63C96A" />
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
          <FontAwesome6 name="quote-left" size={20} color={C.warmYellow} style={{ marginBottom: 10 }} />
          <ThemedText style={mStyles.quoteText}>{dailyQuote}</ThemedText>
          <View style={mStyles.quoteFooter}>
            <ThemedText style={mStyles.quoteAttr}>— 每日一句</ThemedText>
            <Ionicons name="heart-outline" size={16} color="#E88B8B" />
          </View>
        </View>
        <View style={{ height: 40 }} />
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
    flex: 1, padding: 20,
  },
  /* Header */
  header: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 14,
  },
  hi: { fontSize: 22, fontWeight: '800', color: C.headingText },
  hiSub: { fontSize: 13, color: C.bodyText, marginTop: 2 },

  /* Body */
  body: {
    flex: 1, flexDirection: 'row', gap: 12,
  },
  leftCol: {
    flex: 2.7, gap: 12,
  },
  rightCol: {
    flex: 1.3, gap: 10,
  },

  /* Hero */
  hero: {
    borderRadius: 20, padding: 24, flexDirection: 'row', alignItems: 'center',
    overflow: 'hidden',
  },
  heroTitle: { fontSize: 26, fontWeight: '800', color: C.headingText },
  heroTagline: { fontSize: 15, color: '#5A4A2A', marginTop: 6, fontWeight: '600' },
  heroTags: { flexDirection: 'row', marginTop: 12, gap: 8 },
  heroTag: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF80', paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 12, gap: 4,
  },
  heroTagText: { fontSize: 12, color: '#5A4A2A', fontWeight: '500' },
  heroImg: { width: 100, height: 100, borderRadius: 16 },

  /* Cards row */
  cardsRow: {
    flexDirection: 'row', gap: 10,
  },

  /* Bottom left */
  bottomLeft: {
    flex: 1, justifyContent: 'space-between',
  },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13, fontWeight: '700', color: C.headingText,
  },
  /* Recent */
  recentItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, paddingVertical: 10,
    marginBottom: 6,
  },
  recentDot: {
    width: 30, height: 30, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center', marginRight: 10,
  },
  recentTitle: { fontSize: 13, fontWeight: '600', color: C.headingText },
  recentSub: { fontSize: 11, color: C.bodyText, marginTop: 1 },
  /* Quote */
  quote: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 14,
    padding: 12, marginTop: 8,
  },
  quoteText: { fontSize: 13, color: '#5A5A5A', flex: 1 },

  /* Right cards */
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12,
  },

  /* Calendar */
  calWeekRow: { flexDirection: 'row' },
  calCell: {
    flex: 1, height: 24, justifyContent: 'center', alignItems: 'center',
  },
  calWeekLabel: { fontSize: 10, fontWeight: '600', color: '#AAAAAA' },
  calDay: {
    width: 20, height: 20, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
  },
  calToday: { backgroundColor: '#FFD86B' },
  calDayText: { fontSize: 11, color: C.headingText },
  calTodayText: { color: '#FFFFFF', fontWeight: '700' },

  /* Plans */
  planItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 6,
  },
  planDot: { width: 6, height: 6, borderRadius: 3, marginRight: 8 },
  planTitle: { fontSize: 12, fontWeight: '600', color: C.headingText },
  planTime: { fontSize: 10, color: C.bodyText, marginTop: 1 },

  /* Stats */
  statsRow: {
    flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 10,
  },
  statsTotal: { fontSize: 22, fontWeight: '800', color: '#FFD86B' },
  statsBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#63C96A15', paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 6, gap: 2,
  },
  statsBadgeText: { fontSize: 9, fontWeight: '600', color: '#63C96A' },
  chart: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', height: 60, paddingHorizontal: 2,
  },
  chartCol: {
    flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' as any,
  },
  chartBar: {
    width: 10, borderRadius: 5, marginBottom: 3, minHeight: 3,
  },
  chartLabel: { fontSize: 9, color: '#AAAAAA' },
});

// ==================== 移动端样式 ====================
const mStyles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  welcomeSection: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  welcomeHi: { fontSize: 26, fontWeight: '800', color: C.headingText },
  welcomeSub: { fontSize: 14, color: C.bodyText, marginTop: 4 },

  hero: {
    borderRadius: 24, paddingHorizontal: 22, paddingVertical: 24,
    marginBottom: 28, flexDirection: 'row', alignItems: 'center', overflow: 'hidden',
  },
  heroLeft: { flex: 1, paddingRight: 10 },
  heroTitle: { fontSize: 30, fontWeight: '800', color: C.headingText, letterSpacing: 0.5 },
  heroTagline: { fontSize: 16, color: '#5A4A2A', marginTop: 6, fontWeight: '600' },
  heroTags: { flexDirection: 'row', marginTop: 12, gap: 10 },
  heroTag: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF80',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, gap: 4,
  },
  heroTagText: { fontSize: 12, color: '#5A4A2A', fontWeight: '500' },
  heroBtn: {
    marginTop: 16, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    backgroundColor: '#FFD86B', paddingHorizontal: 22, paddingVertical: 12,
    borderRadius: 24,
  },
  heroBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  heroRight: { width: 130, height: 130, justifyContent: 'center', alignItems: 'center' },
  mascotImage: { width: 130, height: 130, borderRadius: 20 },

  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 14, marginTop: 6,
  },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: C.headingText },
  sectionTitleSm: { fontSize: 17, fontWeight: '700', color: C.headingText },
  seeMore: { fontSize: 13, color: '#BBBBBB', fontWeight: '500' },

  fCardLarge: {
    borderRadius: 22, padding: 20, marginBottom: 14,
    flexDirection: 'row', alignItems: 'center', position: 'relative',
  },
  cardTag: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  cardTagText: { fontSize: 11, fontWeight: '700' },
  fIconLg: { width: 62, height: 62, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  fTitleLg: { fontSize: 19, fontWeight: '700', color: C.headingText, marginBottom: 4 },
  fSubLg: { fontSize: 12, color: C.bodyText, lineHeight: 18, marginBottom: 8 },

  twoCol: { flexDirection: 'row', gap: 12, marginBottom: 28 },
  fCardSm: { flex: 1, borderRadius: 20, padding: 16, position: 'relative' },
  cardTagSm: { position: 'absolute', top: 10, right: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  cardTagTextSm: { fontSize: 10, fontWeight: '700' },
  fIconSm: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  fTitleSm: { fontSize: 15, fontWeight: '700', color: C.headingText, marginBottom: 4 },
  fSubSm: { fontSize: 11, color: C.bodyText, lineHeight: 16, marginBottom: 10 },

  recentCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, marginBottom: 8,
  },
  recentIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  recentTitle: { fontSize: 14, fontWeight: '600', color: C.headingText },
  recentSub: { fontSize: 11, color: C.bodyText, marginTop: 2 },

  calCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, marginBottom: 20 },
  calWeekRow: { flexDirection: 'row' },
  calCell: { flex: 1, height: 34, justifyContent: 'center', alignItems: 'center' },
  calWeekLbl: { fontSize: 12, fontWeight: '600', color: '#AAAAAA' },
  calDay: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  calToday: { backgroundColor: '#FFD86B' },
  calDayText: { fontSize: 14, color: C.headingText },
  calTodayText: { color: '#FFFFFF', fontWeight: '700' },

  planCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, marginBottom: 20 },
  planItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F0EDE8',
  },
  planDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  planTitle: { fontSize: 14, fontWeight: '600', color: C.headingText },
  planTime: { fontSize: 12, color: C.bodyText, marginTop: 2 },

  statsCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, marginBottom: 20 },
  statsHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  statsLabel: { fontSize: 14, color: C.bodyText },
  statsValue: { fontSize: 22, fontWeight: '800', color: '#FFD86B' },
  statsBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#63C96A15', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 8, marginTop: 4, gap: 3,
  },
  statsBadgeText: { fontSize: 10, fontWeight: '600', color: '#63C96A' },
  chartContainer: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', height: 110, paddingHorizontal: 4,
  },
  chartCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' as any },
  chartBar: { width: 18, borderRadius: 9, marginBottom: 6, minHeight: 4 },
  chartLabel: { fontSize: 11, color: '#AAAAAA' },

  quoteCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, marginBottom: 12 },
  quoteText: { fontSize: 16, fontWeight: '500', color: C.headingText, lineHeight: 26 },
  quoteFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  quoteAttr: { fontSize: 12, color: '#CCCCCC' },
});
