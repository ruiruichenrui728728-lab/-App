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
import { useEffect } from 'react';

LogBox.ignoreLogs([
  "TurboModuleRegistry.getEnforcing(...): 'RNMapsAirModule' could not be found",
]);

// 禁用 Expo 在 Coze 环境下的自动刷新保活机制
// 该机制每 30 秒检查服务器状态并在存活时自动刷新页面
if (typeof window !== 'undefined') {
  // 不断清除保活定时器，防止自动刷新
  setInterval(() => {
    if ((window as any).__updateTimeoutId) {
      clearTimeout((window as any).__updateTimeoutId);
      (window as any).__updateTimeoutId = null;
    }
  }, 10000);
}

export default function RootLayout() {
  return (
    <FontSizeProvider>
      <SkinProvider>
        <AuthProvider>
          <GuestModeProvider>
            <ColorSchemeProvider>
              <LanguageProvider>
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
                    
                    <Stack.Screen name="register" options={{ title: "注册" }} />
                    <Stack.Screen name="settings" options={{ title: "设置" }} />
                    <Stack.Screen name="auth" options={{ title: "登录注册" }} />
                    <Stack.Screen name="welcome" options={{ title: "欢迎" }} />
                    <Stack.Screen name="(tabs)" options={{ title: "" }} />
                    <Stack.Screen name="recording-records" options={{ title: "录音记录" }} />
                    <Stack.Screen name="recording-record" options={{ title: "记录详情" }} />
                    <Stack.Screen name="ai-builder" options={{ title: "AI 建构" }} />
                    <Stack.Screen name="wrong-summary" options={{ title: "错题总结" }} />
                    <Stack.Screen name="growth/plan-import" options={{ title: "计划导入" }} />
                    <Stack.Screen name="growth/habit-tracker" options={{ title: "习惯追踪" }} />
                    <Stack.Screen name="growth/diary" options={{ title: "日记" }} />
                    <Stack.Screen name="growth/tools" options={{ title: "学习工具" }} />
                    <Stack.Screen name="growth/ai-assistant" options={{ title: "AI 助手" }} />
                    <Stack.Screen name="growth/review-plan" options={{ title: "复习记录" }} />
                    <Stack.Screen name="growth/review-pdca" options={{ title: "PDCA 复盘" }} />
                    <Stack.Screen name="growth/review-feynman" options={{ title: "费曼学习法" }} />
                    <Stack.Screen name="growth/review-ai" options={{ title: "AI 自定义板块" }} />
                    <Stack.Screen name="growth/review-ebbinghaus" options={{ title: "艾宾浩斯记忆曲线" }} />
                    <Stack.Screen name="growth/companion-progress" options={{ title: "陪伴式任务跟进" }} />
                  </Stack>
                  <Toast />
                  {/* 登录提示弹窗 */}
                  <LoginPromptModal />
                </GestureHandlerRootView>
              </LanguageProvider>
            </ColorSchemeProvider>
          </GuestModeProvider>
        </AuthProvider>
      </SkinProvider>
    </FontSizeProvider>
  );
}
