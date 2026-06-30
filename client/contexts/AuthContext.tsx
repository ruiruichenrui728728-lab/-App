import React, { createContext, useContext, ReactNode, useState, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";

interface User {
  id: number;
  username: string;
  email: string;
  phone: string | null;
  bio: string | null;
  gender: string | null;
  birthday: string | null;
  location: string | null;
  avatar_url: string | null;
  cover_url: string | null;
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

// 退出登录时清除的所有相关 key
// 注意：has_seen_guest_guide 不在此列表中，确保退出登录后不再弹出引导页
const LOGOUT_CLEAR_KEYS = [
  STORAGE_KEYS.TOKEN,
  STORAGE_KEYS.USER,
  'has_seen_welcome_v2',
  'user_avatar_uri',
];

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

      if (!response.ok) {
        let errorMsg = '请检查邮箱和密码';
        try {
          const errData = await response.json();
          errorMsg = errData?.message || errorMsg;
        } catch {}
        Toast.show({ type: 'error', text1: '登录失败', text2: errorMsg });
        return false;
      }

      const data: LoginResponse = await response.json();

      if (!data?.success) {
        Toast.show({
          type: 'error',
          text1: '登录失败',
          text2: data?.message || '请检查邮箱和密码',
        });
        return false;
      }

      // 保存 token 和用户信息
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data?.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data?.user)),
      ]);

      setToken(data?.token ?? null);
      setUser(data?.user ?? null);

      Toast.show({
        type: 'success',
        text1: '登录成功',
        text2: `欢迎回来，${data?.user?.username || ''}！`,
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
      // 只在有值时才发送对应字段，避免后端收到空串导致 422
      const body: Record<string, string> = { username, password };
      if (email && email.trim()) body.email = email.trim();
      if (phone && phone.trim()) body.phone = phone.trim();

      const response = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data: RegisterResponse = await response.json();

      if (!response.ok || !data?.success) {
        Toast.show({
          type: 'error',
          text1: '注册失败',
          text2: data?.message || '注册失败，请稍后重试',
        });
        return false;
      }

      // 保存 token 和用户信息
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data?.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data?.user)),
      ]);

      setToken(data?.token ?? null);
      setUser(data?.user ?? null);

      Toast.show({
        type: 'success',
        text1: '注册成功',
        text2: `欢迎加入，${data?.user?.username || ''}！`,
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

  // 用于在退出登录时中断依赖登录态的后续操作
  const logoutFlagRef = React.useRef(false);

  const logout = async () => {
    // 防止重复退出
    if (logoutFlagRef.current) return;
    logoutFlagRef.current = true;

    try {
      // 1. 立即清空内存状态，中断所有依赖 isAuthenticated/token 的逻辑
      setToken(null);
      setUser(null);

      // 2. 清除 AsyncStorage 中所有登录相关数据
      await AsyncStorage.multiRemove(LOGOUT_CLEAR_KEYS);

      Toast.show({
        type: 'success',
        text1: '已退出登录',
      });
    } catch (error) {
      console.error('退出登录失败:', error);
    } finally {
      // 重置标志，允许下次登录后再退出
      logoutFlagRef.current = false;
    }
  };

  const updateUser = (userData: Partial<User>) => {
    if (!user) return;
    const updatedUser = { ...user, ...userData };
    setUser(updatedUser);
    AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser)).catch(() => {});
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

      if (!response.ok || !data?.success) {
        Toast.show({
          type: 'error',
          text1: '登录失败',
          text2: data?.message || '第三方登录失败，请稍后重试',
        });
        return false;
      }

      // 保存 token 和用户信息
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data?.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data?.user)),
      ]);

      setToken(data?.token ?? null);
      setUser(data?.user ?? null);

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
