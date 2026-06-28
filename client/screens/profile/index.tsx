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

// 菜单项配置
const MENU_ITEMS = [
  { key: 'records', icon: 'folder-open', label: '录音记录', route: '/recording-records' },
  { key: 'ai-model', icon: 'robot', label: 'AI模型设置', route: '/ai-settings' },
  { key: 'theme', icon: 'palette', label: '主题换肤', route: '/theme-settings' },
  { key: 'backup', icon: 'cloud-arrow-up', label: '数据备份', route: '/backup' },
  { key: 'help', icon: 'circle-question', label: '帮助中心', route: '/help' },
  { key: 'about', icon: 'circle-info', label: '关于我们', route: '/about' },
  { key: 'settings', icon: 'gear', label: '设置', route: '/settings' },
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

  const username = userInfo?.username || user?.username || '';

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
          setUserInfo(data?.user ?? null);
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

  const handleMenuPress = (route: string) => {
    // 对于尚未实现的页面，给出提示
    const implementedRoutes = ['/growth', '/settings', '/theme-settings'];
    if (implementedRoutes.includes(route)) {
      router.push(route);
    } else {
      Toast.show({ type: 'info', text1: '功能开发中', text2: '敬请期待' });
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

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
    <Screen backgroundColor={palette.background}>
      <ScrollView style={[styles.container, { backgroundColor: palette.background }]} showsVerticalScrollIndicator={false}>
        {/* ===== 顶部用户信息区：头像左上角 + 名字在头像旁 ===== */}
        <View style={styles.topSection}>
          {/* 封面背景 - 使用换肤配置 */}
          {skin.type === 'custom' && skin.customImageUri ? (
            <>
              <Image
                source={{ uri: skin.customImageUri }}
                style={styles.topCover}
                blurRadius={skin.blurRadius}
              />
              {skin.blurRadius > 0 && Platform.OS === 'ios' && (
                <BlurView intensity={skin.blurRadius} style={styles.topCover} tint="light" />
              )}
            </>
          ) : coverUri ? (
            <Image source={{ uri: coverUri }} style={styles.topCover} />
          ) : (
            <LinearGradient
              colors={skin.customColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.topGradient}
            />
          )}

          <View style={styles.topContent}>
            {/* 左侧：头像 + 名字 */}
            <View style={styles.userInfoRow}>
              <View style={styles.avatarWrapper}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: palette.accentLight }]}>
                    <FontAwesome6 name="user" size={30} color={palette.primary} />
                  </View>
                )}
              </View>

              <View style={styles.nameColumn}>
                <Text style={styles.username}>
                  {isAuthenticated ? (userInfo?.username || user?.username || '用户') : '游客'}
                </Text>
                <Text style={styles.userSubtitle}>
                  {isAuthenticated ? '' : '登录后享受完整功能'}
                </Text>
              </View>
            </View>

            {/* 右侧：编辑资料按钮 */}
            <TouchableOpacity
              style={styles.editProfileBtn}
              onPress={() => router.push('/edit-profile')}
              activeOpacity={0.7}
            >
              <FontAwesome6 name="pen-to-square" size={14} color="#fff" />
              <Text style={styles.editProfileText}>编辑资料</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ===== 统计卡片（仅登录用户） ===== */}
        {isAuthenticated && (
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <FontAwesome6 name="microphone-lines" size={22} color={palette.primary} />
              <Text style={[styles.statNumber, { color: palette.textPrimary }]}>{userInfo?.recordingCount || 0}</Text>
              <Text style={styles.statLabel}>录音记录</Text>
            </View>
            <View style={[styles.statCard, styles.statCardMiddle]}>
              <FontAwesome6 name="brain" size={22} color={palette.primary} />
              <Text style={[styles.statNumber, { color: palette.textPrimary }]}>--</Text>
              <Text style={styles.statLabel}>已复习</Text>
            </View>
            <View style={styles.statCard}>
              <FontAwesome6 name="calendar-check" size={22} color={palette.primary} />
              <Text style={[styles.statNumber, { color: palette.textPrimary }]}>{formatDate(userInfo?.createdAt || '')}</Text>
              <Text style={styles.statLabel}>加入时间</Text>
            </View>
          </View>
        )}

        {/* ===== 菜单列表 ===== */}
        <View style={styles.menuSection}>
          {MENU_ITEMS.map((item, index) => (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.menuItem,
                index === MENU_ITEMS.length - 1 && styles.menuItemLast,
              ]}
              onPress={() => handleMenuPress(item.route)}
              activeOpacity={0.6}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconBox, { backgroundColor: getMenuIconBg(item.key, palette) }]}>
                  <FontAwesome6 name={item.icon} size={16} color={getMenuIconColor(item.key, palette)} />
                </View>
                <Text style={[styles.menuLabel, { color: palette.textPrimary }]}>{item.label}</Text>
              </View>
              <FontAwesome6 name="chevron-right" size={14} color="#C0C0C0" />
            </TouchableOpacity>
          ))}
        </View>

        {/* ===== 退出登录 / 游客登录入口 ===== */}
        <View style={styles.bottomSection}>
          {isAuthenticated ? (
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <FontAwesome6 name="right-from-bracket" size={16} color="#EF4444" />
              <Text style={styles.logoutText}>退出登录</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.logoutButton, styles.loginButton, { borderColor: palette.primary }]}
              onPress={() => router.replace('/welcome')}
            >
              <FontAwesome6 name="sign-in-alt" size={16} color={palette.primary} />
              <Text style={[styles.logoutText, { color: palette.primary }]}>登录 / 注册</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 底部留白 */}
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

// 菜单图标背景色 - 跟随主题
function getMenuIconBg(_key: string, palette: import('@/contexts/SkinContext').SkinPalette): string {
  return palette.accentLight;
}

// 菜单图标颜色 - 跟随主题
function getMenuIconColor(_key: string, palette: import('@/contexts/SkinContext').SkinPalette): string {
  return palette.primary;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ===== 顶部区域 =====
  topSection: {
    position: 'relative',
    paddingTop: 50,
    paddingBottom: 50,
    paddingHorizontal: 20,
  },
  topCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    resizeMode: 'cover',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameColumn: {
    flexDirection: 'column',
  },
  username: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  userSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  editProfileText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '500',
  },

  // ===== 统计卡片 =====
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statCardMiddle: {
    // 中间卡片无特殊样式
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 4,
  },

  // ===== 菜单列表 =====
  menuSection: {
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuLabel: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '500',
  },

  // ===== 底部退出按钮 =====
  bottomSection: {
    marginHorizontal: 20,
    marginTop: 24,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFF',
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  loginButton: {
    borderWidth: 1,
  },
  logoutText: {
    fontSize: 15,
    color: '#EF4444',
    fontWeight: '500',
  },

  // ===== Modal 弹窗 =====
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
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalMessage: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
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
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  modalButtonConfirmText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: '500',
  },
});
