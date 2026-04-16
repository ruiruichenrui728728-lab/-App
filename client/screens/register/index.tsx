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
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // 切换注册方式
  const [registerMode, setRegisterMode] = useState<'email' | 'phone' | 'both'>('email');

  const handleRegister = async () => {
    setError('');

    // 验证用户名
    if (username.trim().length < 2) {
      setError('用户名至少需要2个字符');
      return;
    }

    // 验证至少填写了邮箱或手机号之一
    if (!email.trim() && !phone.trim()) {
      setError('请填写邮箱或手机号（至少填一项）');
      return;
    }

    // 验证邮箱格式（如果填写了邮箱）
    if (email.trim() && !email.includes('@')) {
      setError('请填写正确的邮箱格式');
      return;
    }

    // 验证手机号格式（如果填写了手机号）
    if (phone.trim() && phone.trim().length < 11) {
      setError('请填写正确的手机号');
      return;
    }

    // 验证密码
    if (password.trim().length < 6) {
      setError('密码至少需要6个字符');
      return;
    }

    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setIsLoading(true);
    try {
      const success = await register(
        username.trim(),
        email.trim() || undefined,
        password.trim(),
        phone.trim() || undefined
      );
      
      if (success) {
        router.replace('/(tabs)');
      }
    } catch (err) {
      setError('注册失败，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid =
    username.trim().length >= 2 &&
    (email.trim() || phone.trim()) &&
    password.trim().length >= 6 &&
    password === confirmPassword;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>StudyMate</Text>
            <Text style={styles.subtitle}>创建账号</Text>
          </View>

          <View style={styles.form}>
            {/* 用户名 */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>用户名</Text>
              <TextInput
                style={styles.input}
                placeholder="请输入用户名"
                placeholderTextColor="#999"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                editable={!isLoading}
              />
            </View>

            {/* 选择注册方式 */}
            <View style={styles.modeContainer}>
              <Text style={styles.label}>选择注册方式（至少选一项）</Text>
              <View style={styles.modeButtons}>
                <TouchableOpacity
                  style={[
                    styles.modeButton,
                    (registerMode === 'email' || registerMode === 'both') && styles.modeButtonActive
                  ]}
                  onPress={() => {
                    if (registerMode === 'phone') {
                      setRegisterMode('both');
                    } else if (registerMode === 'both') {
                      setRegisterMode('phone');
                    } else {
                      setRegisterMode('email');
                    }
                  }}
                >
                  <Text style={[
                    styles.modeButtonText,
                    (registerMode === 'email' || registerMode === 'both') && styles.modeButtonTextActive
                  ]}>
                    📧 邮箱 {registerMode === 'both' ? '✓' : ''}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modeButton,
                    (registerMode === 'phone' || registerMode === 'both') && styles.modeButtonActive
                  ]}
                  onPress={() => {
                    if (registerMode === 'email') {
                      setRegisterMode('both');
                    } else if (registerMode === 'both') {
                      setRegisterMode('email');
                    } else {
                      setRegisterMode('phone');
                    }
                  }}
                >
                  <Text style={[
                    styles.modeButtonText,
                    (registerMode === 'phone' || registerMode === 'both') && styles.modeButtonTextActive
                  ]}>
                    📱 手机 {registerMode === 'both' ? '✓' : ''}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.modeHint}>
                {registerMode === 'email' && '使用邮箱注册'}
                {registerMode === 'phone' && '使用手机号注册'}
                {registerMode === 'both' && '邮箱和手机号都填写'}
              </Text>
            </View>

            {/* 邮箱输入 */}
            {(registerMode === 'email' || registerMode === 'both') && (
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
            )}

            {/* 手机号输入 */}
            {(registerMode === 'phone' || registerMode === 'both') && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>手机号</Text>
                <TextInput
                  style={styles.input}
                  placeholder="请输入手机号"
                  placeholderTextColor="#999"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  editable={!isLoading}
                />
              </View>
            )}

            {/* 密码 */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>密码</Text>
              <TextInput
                style={styles.input}
                placeholder="请输入密码（至少6个字符）"
                placeholderTextColor="#999"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                editable={!isLoading}
              />
            </View>

            {/* 确认密码 */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>确认密码</Text>
              <TextInput
                style={styles.input}
                placeholder="请再次输入密码"
                placeholderTextColor="#999"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoCapitalize="none"
                editable={!isLoading}
              />
            </View>

            {/* 错误提示 */}
            {error ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* 注册按钮 */}
            <TouchableOpacity
              style={[styles.button, isLoading && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={isLoading || !isFormValid}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>注册</Text>
              )}
            </TouchableOpacity>

            {/* 登录链接 */}
            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>已有账号？</Text>
              <TouchableOpacity
                onPress={() => router.push('/login-form')}
                disabled={isLoading}
              >
                <Text style={styles.loginLink}>立即登录</Text>
              </TouchableOpacity>
            </View>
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
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 40,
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
    fontSize: 16,
    color: '#666',
  },
  form: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 5,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    height: 50,
    backgroundColor: '#FFF9F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#F5E6D3',
  },
  modeContainer: {
    marginBottom: 16,
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modeButton: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#F5E6D3',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeButtonActive: {
    borderColor: '#D4A574',
    backgroundColor: '#FFF9F0',
  },
  modeButtonText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },
  modeButtonTextActive: {
    color: '#D4A574',
  },
  modeHint: {
    fontSize: 12,
    color: '#D4A574',
    marginTop: 8,
    textAlign: 'center',
  },
  errorContainer: {
    backgroundColor: '#FFE5E5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#E53935',
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    height: 50,
    backgroundColor: '#D4A574',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#D4A574',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  loginText: {
    fontSize: 14,
    color: '#666',
  },
  loginLink: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D4A574',
    marginLeft: 4,
  },
});
