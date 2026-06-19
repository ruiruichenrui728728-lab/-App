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
import { useGuestMode } from '@/contexts/GuestModeContext';

const getScreenWidth = (): number => {
  try {
    return Dimensions.get('window').width;
  } catch {
    return 375;
  }
};
const width = getScreenWidth();

export default function LoginPromptModal() {
  const router = useRouter();
  const { showLoginPrompt, closeLoginPrompt } = useGuestMode();

  const handleGoToLogin = () => {
    closeLoginPrompt();
    // 游客次数用完 → 引导到 Welcome 选择进入方式，而不是直接到登录页
    router.push('/welcome');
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
            <FontAwesome6 name="hourglass-end" size={40} color="#F59E0B" />
          </View>

          {/* 标题 */}
          <Text style={styles.title}>体验次数已用完</Text>

          {/* 描述 */}
          <Text style={styles.description}>
            游客体验次数已经用完，先前往登录再继续使用噢～
          </Text>

          {/* 按钮组 */}
          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={handleGoToLogin}
              activeOpacity={0.8}
            >
              <FontAwesome6 name="sign-in-alt" size={18} color="#fff" />
              <Text style={styles.primaryButtonText}>前往登录</Text>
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
