import React, { createContext, useContext, ReactNode, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";

interface User {
  id: number;
  username: string;
  email: string;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

interface RegisterResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  register: (username: string, email: string, password: string, phone?: string) => Promise<boolean>;
  updateUser: (userData: Partial<User>) => void;
  handleSocialAuth: (provider: string, code: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

const STORAGE_KEYS = {
  TOKEN: 'auth_token',
  USER: 'auth_user',
};

// 欢迎页状态 key
const HAS_SEEN_WELCOME_KEY = 'has_seen_welcome_v2';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 初始化：从 AsyncStorage 加载 token 和用户信息
  useEffect(() => {
    loadAuthData();
  }, []);

  const loadAuthData = async () => {
    try {
      const [storedToken, storedUser] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.TOKEN),
        AsyncStorage.getItem(STORAGE_KEYS.USER),
      ]);

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error('加载认证数据失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data: LoginResponse = await response.json();

      if (!response.ok || !data.success) {
        Toast.show({
          type: 'error',
          text1: '登录失败',
          text2: data.message || '请检查邮箱和密码',
        });
        return false;
      }

      // 保存 token 和用户信息
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user)),
      ]);

      setToken(data.token);
      setUser(data.user);

      Toast.show({
        type: 'success',
        text1: '登录成功',
        text2: `欢迎回来，${data.user.username}！`,
      });

      return true;
    } catch (error) {
      console.error('登录失败:', error);
      Toast.show({
        type: 'error',
        text1: '登录失败',
        text2: '网络错误，请稍后重试',
      });
      return false;
    }
  };

  const register = async (
    username: string,
    email: string,
    password: string,
    phone?: string
  ): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, email, password, phone }),
      });

      const data: RegisterResponse = await response.json();

      if (!response.ok || !data.success) {
        Toast.show({
          type: 'error',
          text1: '注册失败',
          text2: data.message || '注册失败，请稍后重试',
        });
        return false;
      }

      // 保存 token 和用户信息
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user)),
      ]);

      setToken(data.token);
      setUser(data.user);

      Toast.show({
        type: 'success',
        text1: '注册成功',
        text2: `欢迎加入，${data.user.username}！`,
      });

      return true;
    } catch (error) {
      console.error('注册失败:', error);
      Toast.show({
        type: 'error',
        text1: '注册失败',
        text2: '网络错误，请稍后重试',
      });
      return false;
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.multiRemove([STORAGE_KEYS.TOKEN, STORAGE_KEYS.USER]);
      // 清除欢迎页状态，这样退出登录后会重新显示欢迎页
      await AsyncStorage.removeItem(HAS_SEEN_WELCOME_KEY);
      setToken(null);
      setUser(null);

      Toast.show({
        type: 'success',
        text1: '已退出登录',
      });
    } catch (error) {
      console.error('退出登录失败:', error);
    }
  };

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
    }
  };

  // 处理第三方登录授权回调
  const handleSocialAuth = async (provider: string, code: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/social`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ provider, code }),
      });

      const data: LoginResponse = await response.json();

      if (!response.ok || !data.success) {
        Toast.show({
          type: 'error',
          text1: '登录失败',
          text2: data.message || '第三方登录失败，请稍后重试',
        });
        return false;
      }

      // 保存 token 和用户信息
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user)),
      ]);

      setToken(data.token);
      setUser(data.user);

      const providerName = {
        wechat: '微信',
        qq: 'QQ',
        douyin: '抖音',
        apple: 'Apple',
      }[provider] || provider;

      Toast.show({
        type: 'success',
        text1: '登录成功',
        text2: `欢迎使用${providerName}登录！`,
      });

      return true;
    } catch (error) {
      console.error('第三方登录失败:', error);
      Toast.show({
        type: 'error',
        text1: '登录失败',
        text2: '网络错误，请稍后重试',
      });
      return false;
    }
  };

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!token,
    isLoading,
    login,
    logout,
    register,
    updateUser,
    handleSocialAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
