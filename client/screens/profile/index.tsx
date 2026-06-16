import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Dimensions,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';
import { useAuth } from '@/contexts/AuthContext';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';

const getScreenWidth = (): number => {
  try {
    return Dimensions.get('window').width;
  } catch {
    return 375;
  }
};
const width = getScreenWidth();

// 装饰粒子
const DECOR_PARTICLES = [
  { x: 0.1, y: 0.2, size: 6, opacity: 0.4 },
  { x: 0.85, y: 0.15, size: 8, opacity: 0.3 },
  { x: 0.2, y: 0.7, size: 5, opacity: 0.5 },
  { x: 0.9, y: 0.65, size: 7, opacity: 0.35 },
  { x: 0.5, y: 0.85, size: 6, opacity: 0.4 },
  { x: 0.75, y: 0.35, size: 4, opacity: 0.3 },
  { x: 0.15, y: 0.5, size: 5, opacity: 0.45 },
  { x: 0.65, y: 0.8, size: 6, opacity: 0.35 },
];

// 浮动光圈
const FLOATING_RINGS = [
  { size: 200, opacity: 0.08, top: -80, right: -80 },
  { size: 150, opacity: 0.1, bottom: -60, left: -60 },
  { size: 120, opacity: 0.06, top: 40, right: 20 },
];

// 根据用户名生成浅紫色系渐变颜色
const generateUserGradient = (username: string): string[] => {
  // 浅紫色系配色方案
  const purpleGradients = [
    ['#E8D5F2', '#D4B8E8', '#C09ADE', '#A87CD0'], // 薰衣草紫
    ['#E0D4F5', '#C9B8EC', '#B39BE3', '#9D7EDA'], // 淡紫藤
    ['#F0E6FA', '#DCD0F5', '#C8BAF0', '#B4A4EB'], // 浅丁香
    ['#EBE0F8', '#D5C4F2', '#BFA8EC', '#A98CE6'], // 梦幻紫
    ['#F5EDF9', '#E5D5F4', '#D5BDEF', '#C5A5EA'], // 藤蔓紫
    ['#EDE4F8', '#D4C2EE', '#BCA0E4', '#A47EDA'], // 温柔紫
    ['#F2E8FA', '#DED0F5', '#CAB8F0', '#B6A0EB'], // 薄荷紫
    ['#E9E0F6', '#D1C2ED', '#B9A4E4', '#A186DB'], // 藕荷紫
  ];
  
  // 使用用户名生成哈希索引
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = ((hash << 5) - hash) + username.charCodeAt(i);
    hash = hash & hash;
  }
  const index = Math.abs(hash) % purpleGradients.length;
  return purpleGradients[index];
};

// 头像存储 key
const AVATAR_STORAGE_KEY = 'user_avatar_uri';

interface UserInfo {
  id: number;
  username: string;
  email: string;
  phone: string | null;
  createdAt: string;
  recordingCount: number;
}

export default function ProfileScreen() {
  const router = useSafeRouter();
  const { user, token, logout, isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // 自定义弹窗状态
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // 加载保存的头像
  const loadAvatar = useCallback(async () => {
    try {
      const savedUri = await AsyncStorage.getItem(AVATAR_STORAGE_KEY);
      if (savedUri) {
        setAvatarUri(savedUri);
      }
    } catch (error) {
      console.error('加载头像失败:', error);
    }
  }, []);

  // 选择头像
  const pickImage = useCallback(async (useCamera: boolean) => {
    setShowAvatarModal(false);
    
    try {
      // 请求权限
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('提示', '需要相机权限才能拍照');
          return;
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('提示', '需要相册权限才能选择照片');
          return;
        }
      }

      setIsUploading(true);

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          });

      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setAvatarUri(uri);
        await AsyncStorage.setItem(AVATAR_STORAGE_KEY, uri);
        Toast.show({ type: 'success', text1: '头像更新成功' });
      }
    } catch (error) {
      console.error('选择头像失败:', error);
      Alert.alert('错误', '选择头像失败，请重试');
    } finally {
      setIsUploading(false);
    }
  }, []);

  // 根据用户名生成渐变颜色
  const username = userInfo?.username || user?.username || '';
  const gradientColors = React.useMemo(() => generateUserGradient(username), [username]);
  const accentColor = gradientColors[3]; // 使用渐变最后一个颜色作为强调色

  // 动画值
  const floatAnim1 = useRef(new Animated.Value(0)).current;
  const floatAnim2 = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // 启动动画
  useEffect(() => {
    const floatLoop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim1, { toValue: 1, duration: 3000, useNativeDriver: true }),
        Animated.timing(floatAnim1, { toValue: 0, duration: 3000, useNativeDriver: true }),
      ])
    );
    const floatLoop2 = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim2, { toValue: 1, duration: 4000, useNativeDriver: true }),
        Animated.timing(floatAnim2, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 2000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
      ])
    );
    floatLoop1.start();
    floatLoop2.start();
    pulseLoop.start();
    return () => {
      floatLoop1.stop();
      floatLoop2.stop();
      pulseLoop.stop();
    };
  }, []);

  const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

  // 组件挂载状态引用，用于在异步操作中判断组件是否已卸载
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
    // 游客模式 / 未登录：不请求用户信息
    if (!isAuthenticated || !token) {
      return;
    }
    fetchUserInfo();
    loadAvatar();
  }, [isAuthenticated, token, fetchUserInfo, loadAvatar]);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await logout();
    // 退出登录后跳转到 Welcome 页面（选择进入方式），而不是直接到登录页
    router.replace('/welcome');
  };

  const handleSettings = () => {
    router.push('/settings');
  };

  const handleFeedback = () => {
    setShowFeedbackModal(true);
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
    <Screen>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* 头部背景 */}
        <LinearGradient
          colors={gradientColors}
          locations={[0, 0.3, 0.7, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          {/* 装饰性背景元素 */}
          <View style={styles.headerDecorations}>
            {/* 浮动光圈 */}
            <Animated.View 
              style={[
                styles.floatingRing, 
                styles.ring1,
                { 
                  transform: [{ 
                    translateY: floatAnim1.interpolate({ inputRange: [0, 1], outputRange: [0, -15] })
                  }]
                }
              ]} 
            />
            <Animated.View 
              style={[
                styles.floatingRing, 
                styles.ring2,
                { 
                  transform: [{ 
                    translateY: floatAnim2.interpolate({ inputRange: [0, 1], outputRange: [0, 10] })
                  }]
                }
              ]} 
            />
            <Animated.View 
              style={[
                styles.floatingRing, 
                styles.ring3,
                { 
                  opacity: pulseAnim.interpolate({ inputRange: [1, 1.1], outputRange: [0.15, 0.25] })
                }
              ]} 
            />
            
            {/* 装饰粒子 */}
            {DECOR_PARTICLES.map((particle, index) => (
              <View
                key={`particle-${index}`}
                style={[
                  styles.decorParticle,
                  {
                    left: particle.x * width,
                    top: particle.y * 180,
                    width: particle.size,
                    height: particle.size,
                    opacity: particle.opacity,
                  },
                ]}
              />
            ))}
            
            {/* 顶部光晕 */}
            <View style={styles.topGlow} />
            
            {/* 底部渐变遮罩 */}
            <View style={[styles.bottomFade, { backgroundColor: gradientColors[2] + '80' }]} />
          </View>

          <View style={styles.headerContent}>
            {/* 右上角邀请好友 */}
            <TouchableOpacity 
              style={styles.inviteButton} 
              onPress={() => {
                // TODO: 实现邀请好友逻辑
                Toast.show({ type: 'info', text1: '邀请好友功能开发中' });
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.inviteIconText}>) </Text>
              <Text style={styles.inviteText}>邀请好友</Text>
              <FontAwesome6 name="chevron-right" size={12} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>

            {/* 用户头像 */}
            <Animated.View 
              style={[
                styles.avatarContainer,
                { transform: [{ scale: pulseAnim }] }
              ]}
            >
              <TouchableOpacity onPress={() => setShowAvatarModal(true)} activeOpacity={0.8}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatar} />
                ) : (
                  <Image
                    source={require('@/assets/images/default-avatar.png')}
                    style={styles.avatar}
                  />
                )}
                {isUploading && (
                  <View style={styles.uploadingOverlay}>
                    <ActivityIndicator size="small" color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.avatarBadge, { backgroundColor: accentColor }]}
                onPress={() => setShowAvatarModal(true)}
              >
                <FontAwesome6 name="camera" size={12} color="#fff" />
              </TouchableOpacity>
              {/* 头像光晕 */}
              <View style={styles.avatarGlow} />
            </Animated.View>

            {/* 用户名 */}
            <Text style={styles.username}>
              {isAuthenticated ? (userInfo?.username || user?.username || '用户') : '游客'}
            </Text>
            <Text style={styles.email}>
              {isAuthenticated ? (userInfo?.email || user?.email || '') : '登录后享受完整功能'}
            </Text>
          </View>
        </LinearGradient>

        {/* 统计卡片 — 仅登录用户显示 */}
        {isAuthenticated && (
          <View style={styles.statsCard}>
            <View style={styles.statItem}>
              <FontAwesome6 name="microphone-lines" size={24} color={theme.primary} />
              <Text style={styles.statNumber}>{userInfo?.recordingCount || 0}</Text>
              <Text style={styles.statLabel}>录音记录</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <FontAwesome6 name="calendar" size={24} color={theme.primary} />
              <Text style={styles.statNumber}>{formatDate(userInfo?.createdAt || '')}</Text>
              <Text style={styles.statLabel}>加入时间</Text>
            </View>
          </View>
        )}

        {/* 个人信息 — 仅登录用户显示详细资料 */}
        {isAuthenticated && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>个人信息</Text>
            
            <View style={styles.infoItem}>
              <View style={styles.infoLeft}>
                <FontAwesome6 name="user" size={18} color="#666" />
                <Text style={styles.infoLabel}>用户名</Text>
              </View>
              <Text style={styles.infoValue}>{userInfo?.username || user?.username || '-'}</Text>
            </View>

            <View style={styles.infoItem}>
              <View style={styles.infoLeft}>
                <FontAwesome6 name="envelope" size={18} color="#666" />
                <Text style={styles.infoLabel}>邮箱</Text>
              </View>
              <Text style={styles.infoValue}>{userInfo?.email || user?.email || '-'}</Text>
            </View>

            <View style={styles.infoItem}>
              <View style={styles.infoLeft}>
                <FontAwesome6 name="phone" size={18} color="#666" />
                <Text style={styles.infoLabel}>手机号</Text>
              </View>
              <Text style={styles.infoValue}>{userInfo?.phone || '未绑定'}</Text>
            </View>
          </View>
        )}

        {/* 功能菜单 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>功能</Text>
          
          {isAuthenticated && (
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/recording-records')}>
              <View style={styles.menuLeft}>
                <FontAwesome6 name="clock-rotate-left" size={20} color={theme.primary} />
                <Text style={styles.menuText}>我的录音记录</Text>
              </View>
              <FontAwesome6 name="chevron-right" size={16} color="#ccc" />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.menuItem} onPress={handleSettings}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="gear" size={20} color={theme.primary} />
              <Text style={styles.menuText}>设置</Text>
            </View>
            <FontAwesome6 name="chevron-right" size={16} color="#ccc" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleFeedback}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="circle-question" size={20} color={theme.primary} />
              <Text style={styles.menuText}>帮助与反馈</Text>
            </View>
            <FontAwesome6 name="chevron-right" size={16} color="#ccc" />
          </TouchableOpacity>
        </View>

        {/* 退出按钮 / 游客登录入口 */}
        {isAuthenticated ? (
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <FontAwesome6 name="right-from-bracket" size={18} color="#EF4444" />
            <Text style={styles.logoutText}>退出登录</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            style={[styles.logoutButton, { borderColor: theme.primary, borderWidth: 1 }]} 
            onPress={() => router.replace('/welcome')}
          >
            <FontAwesome6 name="sign-in-alt" size={18} color={theme.primary} />
            <Text style={[styles.logoutText, { color: theme.primary }]}>登录 / 注册</Text>
          </TouchableOpacity>
        )}

        {/* 底部留白 */}
        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* 退出登录确认弹窗 */}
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

      {/* 帮助与反馈弹窗 */}
      <Modal
        visible={showFeedbackModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFeedbackModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowFeedbackModal(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>帮助与反馈</Text>
            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => {
                setShowFeedbackModal(false);
                Linking.openURL('mailto:support@example.com?subject=StudyMate-用户反馈').catch(() => {
                  Toast.show({ type: 'error', text1: '错误', text2: '无法打开邮件应用' });
                });
              }}
            >
              <FontAwesome6 name="envelope" size={18} color="#666" />
              <Text style={styles.modalOptionText}>发送邮件</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => {
                setShowFeedbackModal(false);
                Toast.show({ type: 'info', text1: '常见问题', text2: '录音: 点击首页按钮开始' });
              }}
            >
              <FontAwesome6 name="circle-question" size={18} color="#666" />
              <Text style={styles.modalOptionText}>常见问题</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.modalOption, styles.modalOptionLast]} 
              onPress={() => setShowFeedbackModal(false)}
            >
              <Text style={[styles.modalOptionText, { color: '#999' }]}>关闭</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* 头像选择弹窗 */}
      <Modal
        visible={showAvatarModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAvatarModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowAvatarModal(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>更换头像</Text>
            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => pickImage(true)}
            >
              <FontAwesome6 name="camera" size={20} color="#666" />
              <Text style={styles.modalOptionText}>拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => pickImage(false)}
            >
              <FontAwesome6 name="image" size={20} color="#666" />
              <Text style={styles.modalOptionText}>从相册选择</Text>
            </TouchableOpacity>
            {avatarUri && (
              <TouchableOpacity 
                style={[styles.modalOption, styles.modalOptionLast]} 
                onPress={async () => {
                  setShowAvatarModal(false);
                  setAvatarUri(null);
                  await AsyncStorage.removeItem(AVATAR_STORAGE_KEY);
                  Toast.show({ type: 'success', text1: '头像已移除' });
                }}
              >
                <FontAwesome6 name="trash" size={20} color="#EF4444" />
                <Text style={[styles.modalOptionText, { color: '#EF4444' }]}>移除头像</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity 
              style={[styles.modalOption, styles.modalOptionLast]} 
              onPress={() => setShowAvatarModal(false)}
            >
              <Text style={[styles.modalOptionText, { color: '#999' }]}>取消</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
  },
  headerDecorations: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  floatingRing: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#fff',
  },
  ring1: {
    width: 200,
    height: 200,
    top: -80,
    right: -80,
    opacity: 0.08,
  },
  ring2: {
    width: 150,
    height: 150,
    bottom: -50,
    left: -60,
    opacity: 0.1,
  },
  ring3: {
    width: 120,
    height: 120,
    top: 50,
    right: 30,
    opacity: 0.15,
  },
  decorParticle: {
    position: 'absolute',
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  topGlow: {
    position: 'absolute',
    top: -50,
    left: width / 2 - 100,
    width: 200,
    height: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 100,
  },
  bottomFade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  headerContent: {
    alignItems: 'center',
    zIndex: 10,
  },
  inviteButton: {
    position: 'absolute',
    top: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
  },
  inviteIconText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },
  inviteText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: '#fff',
  },
  avatarGlow: {
    position: 'absolute',
    top: -10,
    left: -10,
    right: -10,
    bottom: -10,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    zIndex: -1,
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 45,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF6B8A',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  username: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  email: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 16,
    paddingVertical: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#eee',
    marginVertical: 10,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontSize: 14,
    color: '#999',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    fontSize: 15,
    color: '#666',
  },
  infoValue: {
    fontSize: 15,
    color: '#333',
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuText: {
    fontSize: 15,
    color: '#333',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 16,
    borderRadius: 16,
  },
  logoutText: {
    fontSize: 16,
    color: '#EF4444',
    fontWeight: '500',
  },
  bottomSpace: {
    height: 40,
  },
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
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  modalOptionLast: {
    borderBottomWidth: 0,
    justifyContent: 'center',
    marginTop: 8,
  },
  modalOptionText: {
    fontSize: 15,
    color: '#333',
  },
});
