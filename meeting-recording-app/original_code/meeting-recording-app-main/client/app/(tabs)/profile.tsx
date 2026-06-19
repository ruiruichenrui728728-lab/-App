import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useAuth } from '@/contexts/AuthContext';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';

interface UserInfo {
  id: number;
  username: string;
  email: string;
  phone: string | null;
  createdAt: string;
  recordingCount: number;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, token, logout, isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // 自定义弹窗状态
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    if (token) {
      fetchUserInfo();
    }
  }, [isAuthenticated, token]);

  const fetchUserInfo = async () => {
    if (!token) return;

    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setUserInfo(data.user);
      }
    } catch (error) {
      console.error('获取用户信息失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await logout();
    router.replace('/');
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
          colors={['#667eea', '#764ba2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          <View style={styles.headerContent}>
            {/* 用户头像 */}
            <View style={styles.avatarContainer}>
              <Image
                source={require('@/assets/images/default-avatar.png')}
                style={styles.avatar}
              />
              <View style={styles.avatarBadge}>
                <FontAwesome6 name="camera" size={12} color="#fff" />
              </View>
            </View>

            {/* 用户名 */}
            <Text style={styles.username}>{userInfo?.username || user?.username || '用户'}</Text>
            <Text style={styles.email}>{userInfo?.email || user?.email || ''}</Text>
          </View>
        </LinearGradient>

        {/* 统计卡片 */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <FontAwesome6 name="microphone-lines" size={24} color={theme.primary} />
            <Text style={styles.statNumber}>{userInfo?.recordingCount || 0}</Text>
            <Text style={styles.statLabel}>录音记录</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <FontAwesome6 name="calendar" size={24} color={theme.primary} />
            <Text style={styles.statNumber}>{formatDate(userInfo?.createdAt || user?.createdAt || '')}</Text>
            <Text style={styles.statLabel}>加入时间</Text>
          </View>
        </View>

        {/* 个人信息 */}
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

        {/* 功能菜单 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>功能</Text>
          
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/recording-records')}>
            <View style={styles.menuLeft}>
              <FontAwesome6 name="clock-rotate-left" size={20} color={theme.primary} />
              <Text style={styles.menuText}>我的录音记录</Text>
            </View>
            <FontAwesome6 name="chevron-right" size={16} color="#ccc" />
          </TouchableOpacity>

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

        {/* 退出按钮 */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <FontAwesome6 name="right-from-bracket" size={18} color="#EF4444" />
          <Text style={styles.logoutText}>退出登录</Text>
        </TouchableOpacity>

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
                Linking.openURL('mailto:support@example.com?subject=会议录音助手-用户反馈').catch(() => {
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
  },
  headerContent: {
    alignItems: 'center',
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
  avatarBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#667eea',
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
  },
  email: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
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
  // Modal 样式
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
