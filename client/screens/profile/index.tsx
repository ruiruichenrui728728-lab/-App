import React, { useState, useEffect, useRef, useCallback } from 'react';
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

  // 页面聚焦时重新加载头像和封面
  useFocusEffect(
    useCallback(() => {
      loadLocalMedia();
    }, [loadLocalMedia])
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
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!isMountedRef.current) return;

      if (response.ok) {
        const data = await response.json();
        if (isMountedRef.current) {
          setUserInfo(data?.data ?? data?.user ?? null);
        }
      }
    } catch (error) {
      console.error('获取用户信息失败:', error);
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

  // 最近动态
  const recentActivities = [
    { icon: '✅', text: '完成了「高数复习（第一章）」计划', time: '今天 21:05' },
    { icon: '📚', text: '在自习室专注学习了 120 分钟', time: '今天 19:30' },
    { icon: '🏅', text: '获得了「坚持不懈」成就', time: '昨天 22:10' },
  ];

  if (isLoading) {
    return (
      <Screen>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen backgroundColor="#F6F7FB">
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

        {/* ============ 顶部用户信息卡（橙色渐变） ============ */}
        <View style={styles.topSection}>
          <LinearGradient
            colors={['#FFF8DC', '#FFF1B8', '#FFE9A0']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.topGradient}
          />

          <View style={styles.topContent}>
            <View style={styles.userInfoRow}>
              {/* 头像 */}
              <View style={styles.avatarWrapper}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarPlaceholder]}>
                    <Text style={styles.avatarEmoji}>🧸</Text>
                  </View>
                )}
              </View>

              {/* 名字 / 描述 / 标签 */}
              <View style={styles.nameColumn}>
                <View style={styles.nameLine}>
                  <Text style={styles.username}>
                    {isAuthenticated ? (userInfo?.username || user?.username || '用户') : '游客'}
                  </Text>
                  <View style={styles.memberBadge}>
                    <Text style={styles.memberBadgeText}>StudyMate 学习伙伴 ⭐</Text>
                  </View>
                </View>
                <Text style={styles.userSubtitle}>
                  {isAuthenticated
                    ? '保持热爱，奔赴山海，未来可期！'
                    : '登录后享受完整功能'}
                </Text>
                <View style={styles.tagRow}>
                  <View style={styles.tag}><Text style={styles.tagText}>⚡ 高效学习者</Text></View>
                  <View style={styles.tag}><Text style={styles.tagText}>⭐ 持续进步中</Text></View>
                  {isAuthenticated && (
                    <View style={styles.tag}><Text style={styles.tagText}>📅 加入第 {joinDays} 天</Text></View>
                  )}
                </View>
              </View>
            </View>

            {/* 编辑资料 */}
            <TouchableOpacity
              style={styles.editProfileBtn}
              onPress={() => router.push('/edit-profile')}
              activeOpacity={0.7}
            >
              <FontAwesome6 name="pen-to-square" size={13} color="#8B5A1A" />
              <Text style={styles.editProfileText}>编辑资料</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ============ 统计三卡（录音记录 / 已复习 / 加入时间） ============ */}
        <View style={styles.statsRow}>
          {statCards.map((s) => (
            <TouchableOpacity
              key={s.key}
              style={styles.statCard}
              activeOpacity={0.85}
              onPress={() => s.linkable && router.push('/settings')}
            >
              <View style={[styles.statIconBox, { backgroundColor: '#F3E9FF' }]}>
                <FontAwesome6 name={s.icon as any} size={18} color="#A78BFA" />
              </View>
              <Text style={styles.statNumber} numberOfLines={1}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
              {s.subLabel && !s.linkable ? (
                <Text style={styles.statSubLabel}>{s.subLabel}</Text>
              ) : null}
              {s.linkable && s.linkText ? (
                <Text style={styles.statLink}>{s.linkText}</Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>

        {/* ============ 我的工具箱（左侧大块） ============ */}
        <View style={styles.toolboxCard}>
          <View style={styles.toolboxHeader}>
            <Text style={styles.toolboxTitle}>🧰 我的工具箱</Text>
          </View>
          {TOOLBOX_ITEMS.map((item, index) => (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.toolboxItem,
                index === TOOLBOX_ITEMS.length - 1 && styles.toolboxItemLast,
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
              <View style={[styles.toolboxIcon, { backgroundColor: `${item.color}22` }]}>
                <FontAwesome6 name={item.icon as any} size={16} color={item.color} />
              </View>
              <View style={styles.toolboxTextBox}>
                <Text style={styles.toolboxLabel}>{item.label}</Text>
                <Text style={styles.toolboxSub} numberOfLines={1}>{item.sub}</Text>
              </View>
              <FontAwesome6 name="chevron-right" size={12} color="#C7C9D2" />
            </TouchableOpacity>
          ))}
        </View>

        {/* ============ 最近动态 ============ */}
        <View style={styles.activityCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>📝 最近动态</Text>
            <TouchableOpacity>
              <Text style={styles.cardMore}>查看全部 &gt;</Text>
            </TouchableOpacity>
          </View>
          {recentActivities.map((a, i) => (
            <View key={i} style={[styles.activityItem, i === recentActivities.length - 1 && styles.activityItemLast]}>
              <Text style={styles.activityIcon}>{a.icon}</Text>
              <View style={styles.activityTextBox}>
                <Text style={styles.activityText}>{a.text}</Text>
                <Text style={styles.activityTime}>{a.time}</Text>
              </View>
            </View>
          ))}
          <View style={styles.encourageRow}>
            <Text style={styles.encourageText}>继续加油，优秀的你越来越棒！💪</Text>
          </View>
        </View>

        {/* ============ 分享我的成长 + 退出登录 ============ */}
        <View style={styles.shareCard}>
          <View style={styles.shareLeft}>
            <Text style={styles.shareEmoji}>🧸</Text>
            <View>
              <Text style={styles.shareTitle}>学习路上，你并不孤单</Text>
              <Text style={styles.shareSub}>StudyMate 陪你一起成长，见证每一个进步的瞬间 ✨</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.shareBtn}>
            <FontAwesome6 name="share-nodes" size={13} color="#fff" />
            <Text style={styles.shareBtnText}>分享我的成长</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSection}>
          {isAuthenticated ? (
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <FontAwesome6 name="right-from-bracket" size={15} color="#EF4444" />
              <Text style={styles.logoutText}>退出登录</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.logoutButton, styles.loginButton, { borderColor: palette.primary }]}
              onPress={() => router.replace('/welcome')}
            >
              <FontAwesome6 name="sign-in-alt" size={15} color={palette.primary} />
              <Text style={[styles.logoutText, { color: palette.primary }]}>登录 / 注册</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* ===== 退出登录确认弹窗 ===== */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowLogoutModal(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>退出登录</Text>
            <Text style={styles.modalMessage}>确定要退出当前账号吗？</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setShowLogoutModal(false)}
              >
                <Text style={styles.modalButtonCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={confirmLogout}
              >
                <Text style={styles.modalButtonConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F7FB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* ============ 顶部用户信息（橙渐变） ============ */
  topSection: {
    position: 'relative',
    paddingTop: 48,
    paddingBottom: 28,
    paddingHorizontal: 20,
  },
  topGradient: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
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
    marginRight: 12,
  },
  avatarWrapper: {
    marginRight: 12,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholder: {
    // 默认小熊头像
  },
  avatarEmoji: {
    fontSize: 30,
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
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5C3A1B',
    marginRight: 8,
  },
  memberBadge: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  memberBadgeText: {
    fontSize: 11,
    color: '#8B5A1A',
    fontWeight: '600',
  },
  userSubtitle: {
    fontSize: 12,
    color: 'rgba(90,58,27,0.85)',
    marginTop: 6,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  tagText: {
    fontSize: 11,
    color: '#8B5A1A',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  editProfileText: {
    fontSize: 12,
    color: '#8B5A1A',
    fontWeight: '600',
  },

  /* ============ 三卡统计 ============ */
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 14,
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  statIconBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 3,
  },
  statSubLabel: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 2,
  },
  statLink: {
    fontSize: 10,
    color: '#5B8FF9',
    marginTop: 2,
  },

  /* ============ 我的工具箱 ============ */
  toolboxCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  toolboxHeader: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  toolboxTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  toolboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  toolboxItemLast: {
    borderBottomWidth: 0,
  },
  toolboxIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  toolboxTextBox: {
    flex: 1,
  },
  toolboxLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  toolboxSub: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 3,
  },

  /* ============ 通用卡（成就/数据/动态） ============ */
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  cardMore: {
    fontSize: 12,
    color: '#9CA3AF',
  },

  /* ============ 最近动态 ============ */
  activityCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  activityItemLast: {
    borderBottomWidth: 0,
  },
  activityIcon: {
    fontSize: 18,
    marginRight: 12,
    marginTop: 2,
  },
  activityTextBox: {
    flex: 1,
  },
  activityText: {
    fontSize: 13,
    color: '#374151',
  },
  activityTime: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 4,
  },
  encourageRow: {
    alignItems: 'center',
    paddingTop: 10,
  },
  encourageText: {
    fontSize: 12,
    color: '#9CA3AF',
  },

  /* ============ 分享卡 ============ */
  shareCard: {
    backgroundColor: '#FFF5E6',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shareLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  shareEmoji: {
    fontSize: 32,
    marginRight: 10,
  },
  shareTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  shareSub: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 3,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F59E0B',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  shareBtnText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },

  /* ============ 底部退出登录 ============ */
  bottomSection: {
    marginHorizontal: 16,
    marginTop: 18,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFF',
    paddingVertical: 14,
    borderRadius: 14,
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
    fontSize: 14,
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
    fontSize: 17,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 12,
  },
  modalMessage: {
    fontSize: 14,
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
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  modalButtonConfirmText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
});
