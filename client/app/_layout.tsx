import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
import Toast from 'react-native-toast-message';
import { AuthProvider } from "@/contexts/AuthContext";
import { GuestModeProvider } from "@/contexts/GuestModeContext";
import LoginPromptModal from '@/components/LoginPromptModal';
import { ColorSchemeProvider } from '@/hooks/useColorScheme';
import { LanguageProvider } from '@/i18n';
import { SkinProvider } from '@/contexts/SkinContext';
import { FontSizeProvider } from '@/contexts/FontSizeContext';

LogBox.ignoreLogs([
  "TurboModuleRegistry.getEnforcing(...): 'RNMapsAirModule' could not be found",
]);

// 禁用 Expo 在 Coze 环境下的自动刷新保活机制
// 该机制每 30 秒检查服务器状态并在存活时自动刷新页面
if (typeof window !== 'undefined') {
  try {
    // 不断清除保活定时器，防止自动刷新
    setInterval(() => {
      try {
        const w = window as any;
        if (w.__updateTimeoutId) {
          clearTimeout(w.__updateTimeoutId);
          w.__updateTimeoutId = null;
        }
      } catch { /* 忽略 keepalive 清理错误 */ }
    }, 10000);
  } catch { /* 忽略 keepalive 初始化错误 */ }
}

// 安全的 Toast 包装器，防止 Toast 组件内部报错导致页面崩溃
function SafeToast() {
  try {
    return <Toast />;
  } catch {
    return null;
  }
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <GuestModeProvider>
        <ColorSchemeProvider>
          <LanguageProvider>
            <SkinProvider>
              <FontSizeProvider>
              <GestureHandlerRootView style={{ flex: 1 }}>
                <StatusBar style="dark"></StatusBar>
                <Stack 
                  screenOptions={{
                    animation: 'slide_from_right',
                    gestureEnabled: true,
                    gestureDirection: 'horizontal',
                    headerShown: false
                  }}
                >
                  <Stack.Screen name="index" options={{ title: "欢迎" }} />
                  <Stack.Screen name="onboarding" options={{ title: "功能介绍" }} />
                  
                  <Stack.Screen name="register" options={{ title: "注册" }} />
                  <Stack.Screen name="settings" options={{ title: "设置" }} />
                  <Stack.Screen name="auth" options={{ title: "登录注册" }} />
                  <Stack.Screen name="welcome" options={{ title: "欢迎" }} />
                  <Stack.Screen name="(tabs)" options={{ title: "" }} />
                  <Stack.Screen name="recording-records" options={{ title: "录音记录" }} />
                  <Stack.Screen name="recording-record" options={{ title: "记录详情" }} />
                  <Stack.Screen name="ai-builder" options={{ title: "AI 建构" }} />
                  <Stack.Screen name="wrong-summary" options={{ title: "错题总结" }} />
                  <Stack.Screen name="ai-settings" options={{ title: "AI模型设置" }} />
                  <Stack.Screen name="backup" options={{ title: "数据备份" }} />
                  <Stack.Screen name="help" options={{ title: "帮助中心" }} />
                  <Stack.Screen name="about" options={{ title: "关于我们" }} />

                </Stack>
                <SafeToast />
                {/* 登录提示弹窗 */}
                <LoginPromptModal />
              </GestureHandlerRootView>
              </FontSizeProvider>
            </SkinProvider>
          </LanguageProvider>
        </ColorSchemeProvider>
      </GuestModeProvider>
    </AuthProvider>
  );
}
