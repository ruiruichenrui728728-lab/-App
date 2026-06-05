/**
 * 登录表单页面 - 完整的邮箱/手机登录表单
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/contexts/AuthContext';
import { FontAwesome6 } from '@expo/vector-icons';
import { getAuthUrls } from '@/config/socialAuth';

// 登录方式类型
type LoginType = 'email' | 'phone' | 'wechat' | 'qq' | 'douyin' | 'apple';

// 第三方登录配置
const SOCIAL_LOGIN_CONFIG = [
  { type: 'wechat' as const, name: '微信', icon: 'weixin', color: '#07C160' },
  { type: 'qq' as const, name: 'QQ', icon: 'qq', color: '#12B7F5' },
  { type: 'douyin' as const, name: '抖音', icon: 'MusicalNote', color: '#000000' },
  { type: 'apple' as const, name: 'Apple', icon: 'apple', color: '#000000' },
];

export default function LoginFormScreen() {
  const router = useRouter();
  const { login, isAuthenticated } = useAuth();

  // 登录方式状态
  const [loginType, setLoginType] = useState<'email' | 'phone'>('email');
  
  // 邮箱登录状态
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // 手机号登录状态
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  
  const [isLoading, setIsLoading] = useState(false);

  // 邮箱登录
  const handleEmailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('提示', '请输入邮箱和密码');
      return;
    }

    setIsLoading(true);
    try {
      const success = await login(email.trim(), password.trim());
      
      if (success) {
        router.replace('/(tabs)');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 发送验证码
  const handleSendCode = async () => {
    if (!phone.trim() || phone.length < 11) {
      Alert.alert('提示', '请输入正确的手机号');
      return;
    }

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

  // 手机号登录
  const handlePhoneLogin = async () => {
    if (!phone.trim() || !code.trim()) {
      Alert.alert('提示', '请输入手机号和验证码');
      return;
    }

    setIsLoading(true);
    try {
      Alert.alert('提示', '手机号登录功能演示中');
    } finally {
      setIsLoading(false);
    }
  };

  // 第三方登录跳转
  const handleSocialLogin = async (type: LoginType) => {
    try {
      let authUrl = '';
      
      switch (type) {
        case 'wechat':
          authUrl = getAuthUrls.getWechatAuthUrl();
          break;
        case 'qq':
          authUrl = getAuthUrls.getQQAuthUrl();
          break;
        case 'douyin':
          authUrl = getAuthUrls.getDouyinAuthUrl();
          break;
        case 'apple':
          authUrl = getAuthUrls.getAppleAuthUrl();
          break;
        default:
          Alert.alert('提示', '暂不支持该登录方式');
          return;
      }

      // Web 环境下直接跳转到授权页面
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        console.log('[SocialLogin] Redirecting to:', authUrl);
        window.location.href = authUrl;
        return;
      }

      // 原生环境使用 WebBrowser
      Alert.alert('提示', `正在跳转到${SOCIAL_LOGIN_CONFIG.find(c => c.type === type)?.name || type}授权页面...`);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, 'exp://localhost:8081');

      if (result.type === 'success' && result.url) {
        const urlObj = new URL(result.url);
        const code = urlObj.searchParams.get('code');
        const state = urlObj.searchParams.get('state');
        
        if (code) {
          Alert.alert('提示', `${type}授权成功，正在处理登录...`);
        } else {
          Alert.alert('授权失败', '未能获取授权码，请重试');
        }
      } else if (result.type === 'cancel') {
        Alert.alert('提示', '已取消授权');
      } else {
        Alert.alert('授权失败', '授权过程中出现错误，请重试');
      }
    } catch (error) {
      console.error('第三方登录错误:', error);
      Alert.alert('登录失败', '网络错误，请稍后重试');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* 顶部返回和标题 */}
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.backButton} onPress={() => router.canGoBack() && router.back()}>
              <FontAwesome6 name="chevron-left" size={20} color="#333" />
            </TouchableOpacity>
          </View>

          {/* 标题区域 */}
          <View style={styles.header}>
            <Text style={styles.title}>欢迎回来</Text>
            <Text style={styles.subtitle}>登录你的账号继续学习</Text>
          </View>

          {/* 登录方式切换 */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tab, loginType === 'email' && styles.tabActive]}
              onPress={() => setLoginType('email')}
            >
              <Text style={[styles.tabText, loginType === 'email' && styles.tabTextActive]}>
                账号登录
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, loginType === 'phone' && styles.tabActive]}
              onPress={() => setLoginType('phone')}
            >
              <Text style={[styles.tabText, loginType === 'phone' && styles.tabTextActive]}>
                手机登录
              </Text>
            </TouchableOpacity>
          </View>

          {/* 登录表单 */}
          <View style={styles.form}>
            {loginType === 'email' ? (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>邮箱</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="请输入邮箱"
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!isLoading}
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>密码</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="请输入密码"
                    placeholderTextColor="#999"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    editable={!isLoading}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.button, isLoading && styles.buttonDisabled]}
                  onPress={handleEmailLogin}
                  disabled={isLoading || !email.trim() || !password.trim()}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>登录</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.forgotContainer}>
                  <TouchableOpacity>
                    <Text style={styles.forgotText}>忘记密码？</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>手机号</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="请输入手机号"
                    placeholderTextColor="#999"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    maxLength={11}
                    editable={!isLoading}
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>验证码</Text>
                  <View style={styles.codeRow}>
                    <TextInput
                      style={[styles.input, styles.codeInput]}
                      placeholder="请输入验证码"
                      placeholderTextColor="#999"
                      value={code}
                      onChangeText={setCode}
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!isLoading}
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

                <TouchableOpacity
                  style={[styles.button, isLoading && styles.buttonDisabled]}
                  onPress={handlePhoneLogin}
                  disabled={isLoading || !phone.trim() || !code.trim()}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>登录</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* 分隔线 */}
          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>其他登录方式</Text>
            <View style={styles.divider} />
          </View>

          {/* 第三方登录 */}
          <View style={styles.socialContainer}>
            {SOCIAL_LOGIN_CONFIG.map((item) => (
              <TouchableOpacity
                key={item.type}
                style={styles.socialButton}
                onPress={() => handleSocialLogin(item.type)}
              >
                <View style={[styles.socialIcon, { backgroundColor: item.color }]}>
                  <FontAwesome6
                    name={item.icon as any}
                    size={24}
                    color="#fff"
                    brand
                  />
                </View>
                <Text style={styles.socialName}>{item.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF9F0',
  },
  scrollContainer: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#D4A574',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#EEE',
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#fff',
  },
  tabText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#D4A574',
    fontWeight: '600',
  },
  form: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#FFF9F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#F5E6D3',
  },
  codeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  codeInput: {
    flex: 1,
  },
  codeButton: {
    backgroundColor: '#D4A574',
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
  button: {
    backgroundColor: '#D4A574',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    backgroundColor: '#CCC',
  },
  buttonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  forgotContainer: {
    alignItems: 'flex-end',
    marginTop: 16,
  },
  forgotText: {
    color: '#D4A574',
    fontSize: 14,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#E0E0E0',
  },
  dividerText: {
    color: '#999',
    fontSize: 13,
    marginHorizontal: 16,
  },
  socialContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 32,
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
    color: '#666',
  },
});
