import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  Pressable,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { FontAwesome6 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useSkin } from '@/contexts/SkinContext';
import { useFontSize } from '@/contexts/FontSizeContext';
import { CheckInApi, CardsApi, WrongQuestionsApi } from '@/utils/learningApi';
import { GoalStorage, RecordStorage } from '@/utils/habitGoalStorage';



// 头像存储 key
const AVATAR_STORAGE_KEY = 'user_avatar_uri';
const COVER_STORAGE_KEY = 'user_cover_uri';

interface UserInfo {
  id: number;
  username: string;
  email: string;
  phone: string | null;
  createdAt: string;
  recordingCount: number;
}

// 顶部三个统计卡（录音记录 / 已复习 / 加入时间）
interface StatItem {
  key: string;
  icon: string;
  value: string;
  label: string;
  subLabel?: string;
  linkText?: string;
  linkable?: boolean;
}

// 最近动态项
interface Activity {
  id: string;
  icon: string;
  text: string;
  time: string;
  timestamp: number;
}


// 我的工具箱菜单（左侧大卡）
const TOOLBOX_ITEMS = [
  { key: 'records', icon: 'folder-open', label: '录音记录', sub: '查看和管理你的所有课堂录音', color: '#5B8FF9' },
  { key: 'ai-model', icon: 'robot', label: 'AI模型设置', sub: '选择适合你的 AI 助手和模型偏好', color: '#7C3AED' },
  { key: 'backup', icon: 'cloud-arrow-up', label: '数据备份', sub: '备份和恢复你的学习数据', color: '#10B981' },
  { key: 'help', icon: 'circle-question', label: '帮助中心', sub: '使用指南、常见问题解答', color: '#F59E0B' },
  { key: 'about', icon: 'circle-info', label: '关于我们', sub: '了解 StudyMate 团队与产品故事', color: '#06B6D4' },
  { key: 'settings', icon: 'gear', label: '设置', sub: '通用设置、隐私设置、通知管理', color: '#6B7280' },
];

export default function ProfileScreen() {
  const router = useSafeRouter();
  const { user, token, logout, isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const { skin, palette } = useSkin();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // 最近动态
  const [recentActivities, setRecentActivities] = useState<Activity[]>([]);



  // 弹窗状态
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);

  // 加载保存的头像和封面（每次页面聚焦时重新加载）
  const loadLocalMedia = useCallback(async () => {
    try {
      const [savedAvatar, savedCover] = await Promise.all([
        AsyncStorage.getItem(AVATAR_STORAGE_KEY),
        AsyncStorage.getItem(COVER_STORAGE_KEY),
      ]);
      setAvatarUri(savedAvatar);
      setCoverUri(savedCover);
    } catch (error) {
      console.error('加载头像/封面失败:', error);
    }
  }, []);

  // 相对时间格式化（今天/昨天/N天前）
  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const dayDiff = Math.floor((today - d) / (1000 * 60 * 60 * 24));
    const timeStr = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

    if (dayDiff === 0) return `今天 ${timeStr}`;
    if (dayDiff === 1) return `昨天 ${timeStr}`;
    if (dayDiff < 7) return `${dayDiff} 天前 ${timeStr}`;
    return `${date.getMonth() + 1}月${date.getDate()}日 ${timeStr}`;
  };

  // 加载最近动态：后端学习数据 + 本地成长日记数据
  const loadRecentActivities = useCallback(async () => {
    if (!isMountedRef.current) return;
    try {
      const activities: Activity[] = [];
      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

      // 1. 后端打卡记录
      try {
        const history = await CheckInApi.getHistory(7);
        history.forEach((h) => {
          const ts = new Date(h.date).getTime();
          if (ts >= sevenDaysAgo) {
            activities.push({
              id: `checkin-${h.id}`,
              icon: '✅',
              text: `完成今日学习打卡，复习 ${h.cards_reviewed} 张卡片、${h.questions_solved} 道错题`,
              time: formatRelativeTime(h.date),
              timestamp: ts,
            });
          }
        });
      } catch { /* 忽略后端失败 */ }

      // 2. 后端知识卡片
      try {
        const cards = await CardsApi.getList(0, 10);
        cards.forEach((c) => {
          const ts = new Date(c.created_at).getTime();
          if (ts >= sevenDaysAgo) {
            activities.push({
              id: `card-${c.id}`,
              icon: '📚',
              text: `新增知识卡片「${c.title}」`,
              time: formatRelativeTime(c.created_at),
              timestamp: ts,
            });
          }
        });
      } catch { /* 忽略后端失败 */ }

      // 3. 后端错题本
      try {
        const questions = await WrongQuestionsApi.getList(0, 10);
        questions.forEach((q) => {
          const ts = new Date(q.created_at).getTime();
          if (ts >= sevenDaysAgo) {
            const qText = q.question.length > 20 ? `${q.question.slice(0, 20)}...` : q.question;
            activities.push({
              id: `wrong-${q.id}`,
              icon: '📝',
              text: `记录错题「${qText}」`,
              time: formatRelativeTime(q.created_at),
              timestamp: ts,
            });
          }
        });
      } catch { /* 忽略后端失败 */ }

      // 4. 本地成长日记 - 习惯打卡
      try {
        const [goals, records] = await Promise.all([
          GoalStorage.getAll(),
          RecordStorage.getAll(),
        ]);
        const goalMap = new Map(goals.map((g) => [g.id, g]));
        records.forEach((r) => {
          r.completedDates.forEach((date) => {
            const ts = new Date(date).getTime();
            if (ts >= sevenDaysAgo) {
              const goal = goalMap.get(r.goalId);
              activities.push({
                id: `habit-${r.id}-${date}`,
                icon: '🔥',
                text: `完成习惯打卡「${r.name}」${goal ? `（${goal.title}）` : ''}`,
                time: formatRelativeTime(date),
                timestamp: ts,
              });
            }
          });
        });
      } catch { /* 忽略本地读取失败 */ }

      // 按时间倒序，取前 10 条
      activities.sort((a, b) => b.timestamp - a.timestamp);
      if (isMountedRef.current) {
        setRecentActivities(activities.slice(0, 10));
      }
    } catch (error) {
      console.error('加载最近动态失败:', error);
    }
  }, []);

  // 页面聚焦时重新加载头像、封面和最近动态

  useFocusEffect(
    useCallback(() => {
      loadLocalMedia();
      loadRecentActivities();
    }, [loadLocalMedia, loadRecentActivities])
  );

  const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

  // 组件挂载状态引用
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchUserInfo = useCallback(async () => {
    if (!token || !isMountedRef.current) return;

    setIsLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!isMountedRef.current) return;

      if (response.ok) {
        const data = await response.json();
        if (isMountedRef.current) {
          setUserInfo(data?.data ?? data?.user ?? null);
        }
      }
    } catch (error: any) {
      if (error?.name === 'AbortError' || error?.message?.includes('abort')) {
        console.warn('获取用户信息超时，后端服务可能未启动');
      } else {
        console.error('获取用户信息失败:', error);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [token]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      return;
    }
    fetchUserInfo();
  }, [isAuthenticated, token, fetchUserInfo]);

  useEffect(() => {
    loadRecentActivities();
  }, [loadRecentActivities]);



  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await logout();
    router.replace('/welcome');
  };

  const handleMenuPress = (route: string, key: string) => {
    const implementedRoutes = ['/growth', '/settings', '/theme-settings', '/recording-records', '/ai-settings', '/backup', '/help', '/about'];
    if (implementedRoutes.includes(route)) {
      router.push(route);
    } else {
      Toast.show({ type: 'info', text1: '功能开发中', text2: '敬请期待' });
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '--';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '--';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  // 加入时间的天数（如 "加入第 24 天"）

  const joinDays = (() => {
    if (!userInfo?.createdAt) return 0;
    const start = new Date(userInfo.createdAt);
    if (isNaN(start.getTime())) return 0;
    const diff = Date.now() - start.getTime();
    return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
  })();

  // 顶部三个统计卡
  const statCards: StatItem[] = [
    { key: 'records', icon: 'microphone', value: String(userInfo?.recordingCount ?? 0), label: '录音记录', subLabel: '今日 0 条' },
    { key: 'review', icon: 'brain', value: '--', label: '已复习', subLabel: '今日 -- 条' },
    {
      key: 'joined',
      icon: 'calendar-check',
      value: formatDate(userInfo?.createdAt || user?.createdAt || ''),
      label: '加入时间',
      linkText: '去设置 >',
      linkable: true,
    },
  ];

  // 最近动态（从成长日记 + 复习记录动态聚合）
  const fallbackActivities: Activity[] = [
    { id: 'empty', icon: '🌱', text: '还没有学习动态，去成长日记或学习流开启第一步吧', time: '刚刚', timestamp: Date.now() },
  ];
  const displayActivities = recentActivities.length > 0 ? recentActivities : fallbackActivities;


  if (isLoading) {
    return (
      <Screen>
        <View style={s.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen backgroundColor="#F6F7FB">
      <ScrollView style={s.container} showsVerticalScrollIndicator={false}>

        {/* ============ 顶部用户信息卡（橙色渐变） ============ */}
        <View style={s.topSection}>
          <LinearGradient
            colors={['#FFF8DC', '#FFF1B8', '#FFE9A0']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.topGradient}
          />

          <View style={s.topContent}>
            <View style={s.userInfoRow}>
              {/* 头像 */}
              <View style={s.avatarWrapper}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={s.avatar} />
                ) : (
                  <View style={[s.avatar, s.avatarPlaceholder]}>
                    <Text style={s.avatarEmoji}>🧸</Text>
                  </View>
                )}
              </View>

              {/* 名字 / 描述 / 标签 */}
              <View style={s.nameColumn}>
                <View style={s.nameLine}>
                  <Text style={s.username}>
                    {isAuthenticated ? (userInfo?.username || user?.username || '用户') : '游客'}
                  </Text>
                  <View style={s.memberBadge}>
                    <Text style={s.memberBadgeText}>StudyMate 学习伙伴 ⭐</Text>
                  </View>
                </View>
                <Text style={s.userSubtitle}>
                  {isAuthenticated
                    ? '保持热爱，奔赴山海，未来可期！'
                    : '登录后享受完整功能'}
                </Text>
                <View style={s.tagRow}>
                  <View style={s.tag}><Text style={s.tagText}>⚡ 高效学习者</Text></View>
                  <View style={s.tag}><Text style={s.tagText}>⭐ 持续进步中</Text></View>
                  {isAuthenticated && (
                    <View style={s.tag}><Text style={s.tagText}>📅 加入第 {joinDays} 天</Text></View>
                  )}
                </View>
              </View>
            </View>

            {/* 编辑资料 */}
            <TouchableOpacity
              style={s.editProfileBtn}
              onPress={() => router.push('/edit-profile')}
              activeOpacity={0.7}
            >
              <FontAwesome6 name="pen-to-square" size={11} color="#8B5A1A" />
              <Text style={s.editProfileText}>编辑资料</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ============ 统计三卡（录音记录 / 已复习 / 加入时间） ============ */}
        <View style={s.statsRow}>
          {statCards.map((s) => (
            <TouchableOpacity
              key={s.key}
              style={s.statCard}
              activeOpacity={0.85}
              onPress={() => s.linkable && router.push('/settings')}
            >
              <View style={[s.statIconBox, { backgroundColor: '#F3E9FF' }]}>
                <FontAwesome6 name={s.icon as any} size={14} color="#A78BFA" />
              </View>
              <Text style={s.statNumber} numberOfLines={1}>{s.value}</Text>
              <Text style={s.statLabel}>{s.label}</Text>
              {s.subLabel && !s.linkable ? (
                <Text style={s.statSubLabel}>{s.subLabel}</Text>
              ) : null}
              {s.linkable && s.linkText ? (
                <Text style={s.statLink}>{s.linkText}</Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>

        {/* ============ 我的工具箱（左侧大块） ============ */}
        <View style={s.toolboxCard}>
          <View style={s.toolboxHeader}>
            <Text style={s.toolboxTitle}>🧰 我的工具箱</Text>
          </View>
          {TOOLBOX_ITEMS.map((item, index) => (
            <TouchableOpacity
              key={item.key}
              style={[
                s.toolboxItem,
                index === TOOLBOX_ITEMS.length - 1 && s.toolboxItemLast,
              ]}
              onPress={() => handleMenuPress(
                item.key === 'records' ? '/recording-records'
                : item.key === 'ai-model' ? '/ai-settings'
                : item.key === 'backup' ? '/backup'
                : item.key === 'help' ? '/help'
                : item.key === 'about' ? '/about'
                : '/settings',
                item.key
              )}
              activeOpacity={0.7}
            >
              <View style={[s.toolboxIcon, { backgroundColor: `${item.color}22` }]}>
                <FontAwesome6 name={item.icon as any} size={13} color={item.color} />
              </View>
              <View style={s.toolboxTextBox}>
                <Text style={s.toolboxLabel}>{item.label}</Text>
                <Text style={s.toolboxSub} numberOfLines={1}>{item.sub}</Text>
              </View>
              <FontAwesome6 name="chevron-right" size={10} color="#C7C9D2" />
            </TouchableOpacity>
          ))}
        </View>

        {/* ============ 最近动态 ============ */}
        <View style={s.activityCard}>
          <View style={s.cardHeaderRow}>
            <Text style={s.cardTitle}>📝 最近动态</Text>
            <TouchableOpacity>
              <Text style={s.cardMore}>查看全部 &gt;</Text>
            </TouchableOpacity>
          </View>
          {displayActivities.map((a, i) => (
            <View key={a.id} style={[s.activityItem, i === displayActivities.length - 1 && s.activityItemLast]}>
              <Text style={s.activityIcon}>{a.icon}</Text>
              <View style={s.activityTextBox}>
                <Text style={s.activityText}>{a.text}</Text>
                <Text style={s.activityTime}>{a.time}</Text>
              </View>
            </View>
          ))}
          <View style={s.encourageRow}>
            <Text style={s.encourageText}>继续加油，优秀的你越来越棒！💪</Text>
          </View>
        </View>

        {/* ============ 分享我的成长 + 退出登录 ============ */}
        <View style={s.shareCard}>
          <View style={s.shareLeft}>
            <Text style={s.shareEmoji}>🧸</Text>
            <View>
              <Text style={s.shareTitle}>学习路上，你并不孤单</Text>
              <Text style={s.shareSub}>StudyMate 陪你一起成长，见证每一个进步的瞬间 ✨</Text>
            </View>
          </View>
          <TouchableOpacity style={s.shareBtn}>
            <FontAwesome6 name="share-nodes" size={11} color="#fff" />
            <Text style={s.shareBtnText}>分享我的成长</Text>
          </TouchableOpacity>
        </View>

        <View style={s.bottomSection}>
          {isAuthenticated ? (
            <TouchableOpacity style={s.logoutButton} onPress={handleLogout}>
              <FontAwesome6 name="right-from-bracket" size={13} color="#EF4444" />
              <Text style={s.logoutText}>退出登录</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[s.logoutButton, s.loginButton, { borderColor: palette.primary }]}
              onPress={() => router.replace('/welcome')}
            >
              <FontAwesome6 name="sign-in-alt" size={13} color={palette.primary} />
              <Text style={[s.logoutText, { color: palette.primary }]}>登录 / 注册</Text>
            </TouchableOpacity>
          )}
        </View>

      </ScrollView>

      {/* ===== 退出登录确认弹窗 ===== */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <Pressable style={s.modalOverlay} onPress={() => setShowLogoutModal(false)}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>退出登录</Text>
            <Text style={s.modalMessage}>确定要退出当前账号吗？</Text>
            <View style={s.modalButtons}>
              <TouchableOpacity
                style={[s.modalButton, s.modalButtonCancel]}
                onPress={() => setShowLogoutModal(false)}
              >
                <Text style={s.modalButtonCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalButton, s.modalButtonConfirm]}
                onPress={confirmLogout}
              >
                <Text style={s.modalButtonConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const makeStyles = (scale: number) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F7FB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* ============ 顶部用户信息（橙渐变·紧凑版） ============ */
  topSection: {
    position: 'relative',
    paddingTop: 36,
    paddingBottom: 18,
    paddingHorizontal: 16,
  },
  topGradient: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  topContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    marginRight: 10,
  },
  avatarWrapper: {
    marginRight: 10,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholder: {
    // 默认小熊头像
  },
  avatarEmoji: {
    fontSize: Math.round(24 * scale),
  },
  nameColumn: {
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  username: {
    fontSize: Math.round(18 * scale),
    fontWeight: 'bold',
    color: '#5C3A1B',
    marginRight: 6,
  },
  memberBadge: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  memberBadgeText: {
    fontSize: Math.round(10 * scale),
    color: '#8B5A1A',
    fontWeight: '600',
  },
  userSubtitle: {
    fontSize: Math.round(10 * scale),
    color: 'rgba(90,58,27,0.85)',
    marginTop: 3,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 5,
    gap: 4,
  },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagText: {
    fontSize: Math.round(10 * scale),
    color: '#8B5A1A',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  editProfileText: {
    fontSize: Math.round(11 * scale),
    color: '#8B5A1A',
    fontWeight: '600',
  },

  /* ============ 三卡统计（紧凑版） ============ */
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginTop: 10,
    gap: 6,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  statIconBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  statNumber: {
    fontSize: Math.round(14 * scale),
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 1,
  },
  statLabel: {
    fontSize: Math.round(10 * scale),
    color: '#6B7280',
    marginTop: 2,
  },
  statSubLabel: {
    fontSize: Math.round(9 * scale),
    color: '#9CA3AF',
    marginTop: 1,
  },
  statLink: {
    fontSize: Math.round(9 * scale),
    color: '#5B8FF9',
    marginTop: 1,
  },

  /* ============ 我的工具箱（紧凑版） ============ */
  toolboxCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 12,
    marginTop: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  toolboxHeader: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  toolboxTitle: {
    fontSize: Math.round(13 * scale),
    fontWeight: '700',
    color: '#1F2937',
  },
  toolboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  toolboxItemLast: {
    borderBottomWidth: 0,
  },
  toolboxIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  toolboxTextBox: {
    flex: 1,
  },
  toolboxLabel: {
    fontSize: Math.round(12 * scale),
    fontWeight: '600',
    color: '#1F2937',
  },
  toolboxSub: {
    fontSize: Math.round(10 * scale),
    color: '#9CA3AF',
    marginTop: 2,
  },

  /* ============ 通用卡（成就/数据/动态·紧凑版） ============ */
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  cardTitle: {
    fontSize: Math.round(13 * scale),
    fontWeight: '700',
    color: '#1F2937',
  },
  cardMore: {
    fontSize: Math.round(11 * scale),
    color: '#9CA3AF',
  },

  /* ============ 最近动态（紧凑版） ============ */
  activityCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 12,
    marginTop: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  activityItemLast: {
    borderBottomWidth: 0,
  },
  activityIcon: {
    fontSize: Math.round(15 * scale),
    marginRight: 10,
    marginTop: 1,
  },
  activityTextBox: {
    flex: 1,
  },
  activityText: {
    fontSize: Math.round(11 * scale),
    color: '#374151',
  },
  activityTime: {
    fontSize: Math.round(10 * scale),
    color: '#9CA3AF',
    marginTop: 2,
  },
  encourageRow: {
    alignItems: 'center',
    paddingTop: 6,
  },
  encourageText: {
    fontSize: Math.round(10 * scale),
    color: '#9CA3AF',
  },

  /* ============ 分享卡（紧凑版） ============ */
  shareCard: {
    backgroundColor: '#FFF5E6',
    marginHorizontal: 12,
    marginTop: 10,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shareLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 6,
  },
  shareEmoji: {
    fontSize: Math.round(26 * scale),
    marginRight: 8,
  },
  shareTitle: {
    fontSize: Math.round(12 * scale),
    fontWeight: '700',
    color: '#92400E',
  },
  shareSub: {
    fontSize: Math.round(10 * scale),
    color: '#B45309',
    marginTop: 2,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  shareBtnText: {
    fontSize: Math.round(11 * scale),
    color: '#fff',
    fontWeight: '600',
  },

  /* ============ 底部退出登录（紧凑版） ============ */
  bottomSection: {
    marginHorizontal: 12,
    marginTop: 12,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFF',
    paddingVertical: 10,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  loginButton: {
    borderWidth: 1,
  },
  logoutText: {
    fontSize: Math.round(12 * scale),
    color: '#EF4444',
    fontWeight: '500',
  },

  /* ============ Modal 弹窗 ============ */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: Math.round(17 * scale),
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 12,
  },
  modalMessage: {
    fontSize: Math.round(14 * scale),
    color: '#666',
    textAlign: 'center',
    marginBottom: 18,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#f5f5f5',
  },
  modalButtonConfirm: {
    backgroundColor: '#EF4444',
  },
  modalButtonCancelText: {
    fontSize: Math.round(14 * scale),
    color: '#666',
    fontWeight: '500',
  },
  modalButtonConfirmText: {
    fontSize: Math.round(14 * scale),
    color: '#fff',
    fontWeight: '500',
  },
});
