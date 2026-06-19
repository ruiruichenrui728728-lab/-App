/**
 * 登录注册选择页
 * 多种登录方式选择：手机号、微信、QQ、抖音、Apple
 * 风格统一为暖米棕色调，与引导页保持一致
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome6 } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';

// 统一配色 - 暖米棕风格
const COLORS = {
  primary: '#D4A574',
  primaryDark: '#B8956A',
  accent: '#FFF5E6',
  text: '#1C1917',
  textMuted: '#78716c',
  white: '#FFFFFF',
  bgLight: '#FFFDF8',
};

// 第三方登录配置 - 色调弱化适配暖米色页面
const SOCIAL_LOGIN_CONFIG = [
  { 
    id: 'wechat', 
    name: '微信', 
    icon: 'weixin', 
    color: '#07C160', 
    bgColor: '#E8F5E9',
  },
  { 
    id: 'qq', 
    name: 'QQ', 
    icon: 'qq', 
    color: '#5B8DEF', 
    bgColor: '#EDF2FC',
  },
  { 
    id: 'douyin', 
    name: '抖音', 
    icon: 'MusicalNote', 
    color: '#8B7355', 
    bgColor: '#F5F0EB',
  },
  { 
    id: 'apple', 
    name: 'Apple', 
    icon: 'apple', 
    color: '#6B5E53', 
    bgColor: '#F5F3F1',
  },
];

// 手机登录配置
const PHONE_LOGIN_CONFIG = [
  { id: '86', name: '+86 中国', flag: '🇨🇳' },
  { id: '886', name: '+886 台湾', flag: '🇹🇼' },
  { id: '852', name: '+852 香港', flag: '🇭🇰' },
  { id: '853', name: '+853 澳门', flag: '🇲🇴' },
];

export default function AuthSelectScreen() {
  const router = useRouter();
  const { login } = useAuth();

  // 手机登录弹窗状态
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [selectedCountry, setSelectedCountry] = useState('86');
  const [isLoading, setIsLoading] = useState(false);

  // 邮箱登录弹窗状态
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // 处理第三方登录 - 提示功能开发中
  const handleSocialLogin = (name: string) => {
    Alert.alert(
      `${name}登录`,
      `${name}登录正在接入中，请选择其他登录方式。`,
      [{ text: '我知道了' }]
    );
  };

  // 处理手机登录
  const handlePhoneLogin = () => {
    setShowPhoneModal(true);
  };

  // 发送验证码
  const handleSendCode = async () => {
    if (!phone.trim() || phone.length < 11) {
      Alert.alert('提示', '请输入正确的手机号');
      return;
    }

    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsLoading(false);
    
    Alert.alert('提示', '验证码已发送');
    setCodeSent(true);
    setCountdown(60);
    
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // 确认手机登录
  const handlePhoneLoginConfirm = async () => {
    if (!phone.trim() || !code.trim()) {
      Alert.alert('提示', '请输入手机号和验证码');
      return;
    }

    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsLoading(false);
    
    Alert.alert('提示', '手机登录功能演示中');
    setShowPhoneModal(false);
  };

  // 处理邮箱登录
  const handleEmailLogin = () => {
    setShowEmailModal(true);
  };

  // 确认邮箱登录
  const handleEmailLoginConfirm = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('提示', '请输入邮箱和密码');
      return;
    }

    setIsLoading(true);
    try {
      const success = await login(email.trim(), password.trim());
      if (success) {
        setShowEmailModal(false);
        router.replace('/(tabs)');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 处理注册
  const handleRegister = () => {
    router.push('/register');
  };

  // 跳过登录（访客模式）- 返回 Welcome 选择进入方式
  const handleSkip = () => {
    router.replace('/welcome');
  };

  return (
    <View style={styles.container}>
      {/* 顶部装饰 */}
      <View style={styles.headerDecor}>
        <View style={styles.decorCircle1} />
        <View style={styles.decorCircle2} />
      </View>

      {/* 顶部 Logo */}
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <FontAwesome6 name="microphone-lines" size={36} color="#fff" solid />
          </View>
        </View>
        <Text style={styles.appName}>StudyMate</Text>
        <Text style={styles.appDesc}>选择登录方式开始使用</Text>
      </View>

      {/* 登录方式列表 */}
      <View style={styles.content}>
        {/* 手机登录 - 暖棕色主按钮 */}
        <TouchableOpacity
          style={[styles.loginButton, styles.primaryButton]}
          onPress={handlePhoneLogin}
          activeOpacity={0.85}
        >
          <View style={[styles.buttonIcon, { backgroundColor: COLORS.primaryDark }]}>
            <FontAwesome6 name="phone" size={20} color="#fff" />
          </View>
          <Text style={styles.primaryButtonText}>手机号登录</Text>
          <FontAwesome6 name="chevron-right" size={16} color="rgba(255,255,255,0.6)" />
        </TouchableOpacity>

        {/* 邮箱登录 - 白底棕色边框 */}
        <TouchableOpacity
          style={[styles.loginButton, styles.secondaryButton]}
          onPress={handleEmailLogin}
          activeOpacity={0.85}
        >
          <View style={[styles.buttonIcon, { backgroundColor: COLORS.accent }]}>
            <FontAwesome6 name="envelope" size={18} color={COLORS.primaryDark} />
          </View>
          <Text style={styles.secondaryButtonText}>邮箱账号登录</Text>
          <FontAwesome6 name="chevron-right" size={16} color={COLORS.textMuted} />
        </TouchableOpacity>

        {/* 分隔线 */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>其他方式登录</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* 第三方登录 */}
        <View style={styles.socialContainer}>
          {SOCIAL_LOGIN_CONFIG.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.socialButton}
              onPress={() => handleSocialLogin(item.name)}
              activeOpacity={0.7}
            >
              <View style={[styles.socialIcon, { backgroundColor: item.bgColor }]}>
                <FontAwesome6
                  name={item.icon as any}
                  size={24}
                  color={item.color}
                  brand
                />
              </View>
              <Text style={styles.socialName}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* 底部 */}
      <View style={styles.footer}>
        <TouchableOpacity onPress={handleRegister}>
          <Text style={styles.registerText}>
            还没有账号？<Text style={styles.registerLink}>立即注册</Text>
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
          <Text style={styles.skipText}>先看看</Text>
        </TouchableOpacity>
      </View>

      {/* 手机登录弹窗 */}
      <Modal
        visible={showPhoneModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPhoneModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>手机号登录</Text>
                <TouchableOpacity onPress={() => setShowPhoneModal(false)}>
                  <FontAwesome6 name="times" size={20} color="#999" />
                </TouchableOpacity>
              </View>

              {/* 区号选择 */}
              <View style={styles.countryRow}>
                {PHONE_LOGIN_CONFIG.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.countryButton,
                      selectedCountry === item.id && styles.countryButtonActive,
                    ]}
                    onPress={() => setSelectedCountry(item.id)}
                  >
                    <Text style={styles.countryFlag}>{item.flag}</Text>
                    <Text
                      style={[
                        styles.countryCode,
                        selectedCountry === item.id && styles.countryCodeActive,
                      ]}
                    >
                      +{item.id}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 手机号输入 */}
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="请输入手机号"
                  placeholderTextColor="#999"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  maxLength={11}
                />
              </View>

              {/* 验证码 */}
              <View style={styles.inputContainer}>
                <View style={styles.codeRow}>
                  <TextInput
                    style={[styles.input, styles.codeInput]}
                    placeholder="请输入验证码"
                    placeholderTextColor="#999"
                    value={code}
                    onChangeText={setCode}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                  <TouchableOpacity
                    style={[styles.codeButton, countdown > 0 && styles.codeButtonDisabled]}
                    onPress={handleSendCode}
                    disabled={countdown > 0 || !phone.trim()}
                  >
                    <Text style={styles.codeButtonText}>
                      {countdown > 0 ? `${countdown}s` : '获取验证码'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 登录按钮 - 暖棕色 */}
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handlePhoneLoginConfirm}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitButtonText}>登录</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* 邮箱登录弹窗 */}
      <Modal
        visible={showEmailModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEmailModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>邮箱登录</Text>
                <TouchableOpacity onPress={() => setShowEmailModal(false)}>
                  <FontAwesome6 name="times" size={20} color="#999" />
                </TouchableOpacity>
              </View>

              {/* 邮箱输入 */}
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="请输入邮箱"
                  placeholderTextColor="#999"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              {/* 密码输入 */}
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="请输入密码"
                  placeholderTextColor="#999"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>

              {/* 登录按钮 - 暖棕色 */}
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleEmailLoginConfirm}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitButtonText}>登录</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgLight,
  },
  // 顶部装饰
  headerDecor: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    overflow: 'hidden',
  },
  decorCircle1: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: COLORS.primary + '15',
    top: -150,
    right: -100,
  },
  decorCircle2: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.primaryDark + '10',
    top: -50,
    left: -80,
  },
  // 顶部
  header: {
    alignItems: 'center',
    paddingTop: 80,
    paddingBottom: 40,
  },
  logoContainer: {
    marginBottom: 20,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  appDesc: {
    fontSize: 15,
    color: COLORS.textMuted,
  },
  // 内容区
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  // 登录按钮
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  secondaryButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.primary + '50',
  },
  buttonIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  primaryButtonText: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
  secondaryButtonText: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  // 分隔线
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.primary + '30',
  },
  dividerText: {
    color: COLORS.textMuted,
    fontSize: 13,
    marginHorizontal: 16,
  },
  // 第三方登录
  socialContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 40,
  },
  socialButton: {
    alignItems: 'center',
  },
  socialIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  socialName: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  // 底部
  footer: {
    paddingBottom: 40,
    alignItems: 'center',
  },
  registerText: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginBottom: 16,
  },
  registerLink: {
    color: '#5B8DEF',
    fontWeight: '600',
  },
  skipButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  skipText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  // 弹窗
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text,
  },
  countryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  countryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
  },
  countryButtonActive: {
    backgroundColor: COLORS.accent,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  countryFlag: {
    fontSize: 16,
    marginRight: 6,
  },
  countryCode: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  countryCodeActive: {
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  inputContainer: {
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: COLORS.text,
  },
  codeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  codeInput: {
    flex: 1,
  },
  codeButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  codeButtonDisabled: {
    backgroundColor: '#CCC',
  },
  codeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
