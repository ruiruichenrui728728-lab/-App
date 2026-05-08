/**
 * 登录提示弹窗
 * 当游客尝试使用需要登录的功能时显示
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { useGuestMode, FEATURE_LIST } from '@/contexts/GuestModeContext';
import { useAuth } from '@/contexts/AuthContext';

const { width } = Dimensions.get('window');

export default function LoginPromptModal() {
  const router = useRouter();
  const { showLoginPrompt, pendingFeatureId, closeLoginPrompt } = useGuestMode();
  const { logout } = useAuth();

  // 获取功能名称
  const featureName = FEATURE_LIST.find((f) => f.id === pendingFeatureId)?.name || '该功能';

  // 跳转到登录页
  const handleGoToLogin = () => {
    closeLoginPrompt();
    router.push('/auth');
  };

  // 继续游客模式（只允许查看，不能保存）
  const handleContinueAsGuest = () => {
    closeLoginPrompt();
    // 可以跳转到功能页面，但数据不会保存
    if (pendingFeatureId === 'recording') {
      router.push('/recording-records');
    }
  };

  // 退出应用
  const handleExit = () => {
    closeLoginPrompt();
    // 清除游客数据
    logout();
  };

  return (
    <Modal
      visible={showLoginPrompt}
      transparent
      animationType="fade"
      onRequestClose={closeLoginPrompt}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* 图标 */}
          <View style={styles.iconContainer}>
            <FontAwesome6 name="user-lock" size={40} color="#667eea" />
          </View>

          {/* 标题 */}
          <Text style={styles.title}>登录后可继续使用</Text>

          {/* 描述 */}
          <Text style={styles.description}>
            您已用完 <Text style={styles.highlight}>{featureName}</Text> 的免费体验次数
          </Text>
          <Text style={styles.description}>
            登录后可完整使用所有功能，数据也会自动保存
          </Text>

          {/* 功能列表提示 */}
          <View style={styles.featureList}>
            <Text style={styles.featureTitle}>游客可免费体验以下功能：</Text>
            {FEATURE_LIST.slice(0, 4).map((feature) => (
              <View key={feature.id} style={styles.featureItem}>
                <FontAwesome6 name="check" size={14} color="#52c41a" />
                <Text style={styles.featureText}>{feature.name}</Text>
              </View>
            ))}
            <Text style={styles.featureMore}>等全部功能...</Text>
          </View>

          {/* 按钮组 */}
          <View style={styles.buttonGroup}>
            {/* 登录按钮 */}
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={handleGoToLogin}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="sign-in-alt" size={18} color="#fff" />
              <Text style={styles.primaryButtonText}>立即登录 / 注册</Text>
            </TouchableOpacity>

            {/* 继续游客模式 */}
            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={handleContinueAsGuest}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryButtonText}>继续浏览（不保存数据）</Text>
            </TouchableOpacity>

            {/* 退出按钮 */}
            <TouchableOpacity
              style={styles.exitButton}
              onPress={handleExit}
              activeOpacity={0.8}
            >
              <Text style={styles.exitText}>退出</Text>
            </TouchableOpacity>
          </View>

          {/* 关闭按钮 */}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={closeLoginPrompt}
            activeOpacity={0.8}
          >
            <FontAwesome6 name="times" size={20} color="#999" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: width - 60,
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 4,
  },
  highlight: {
    color: '#667eea',
    fontWeight: '600',
  },
  featureList: {
    width: '100%',
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    marginBottom: 8,
  },
  featureTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  featureText: {
    fontSize: 14,
    color: '#333',
    marginLeft: 8,
  },
  featureMore: {
    fontSize: 13,
    color: '#999',
    marginTop: 4,
  },
  buttonGroup: {
    width: '100%',
    marginTop: 16,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  primaryButton: {
    backgroundColor: '#667eea',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  secondaryButton: {
    backgroundColor: '#f5f5f5',
  },
  secondaryButtonText: {
    color: '#666',
    fontSize: 15,
  },
  exitButton: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  exitText: {
    color: '#999',
    fontSize: 14,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
