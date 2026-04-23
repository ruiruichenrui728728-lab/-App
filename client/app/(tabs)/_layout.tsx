import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontAwesome6 } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';

export default function TabLayout() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#F0F0F3',
          borderTopColor: 'transparent',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          height: Platform.OS === 'web' ? 60 : 50 + insets.bottom,
          paddingBottom: Platform.OS === 'web' ? 0 : insets.bottom,
          paddingTop: 12,
          shadowColor: '#D1D9E6',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.5,
          shadowRadius: 8,
          elevation: 6,
        },
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: '#B2BEC3',
        tabBarItemStyle: {
          height: Platform.OS === 'web' ? 60 : undefined,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '会议记录',
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="microphone-lines" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="study"
        options={{
          title: '学习任务',
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="book-open" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="checkin"
        options={{
          title: '每日打卡',
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="calendar-check" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="review"
        options={{
          title: '复习提醒',
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="brain" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="photo"
        options={{
          title: '智能搜题',
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="camera" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '我的',
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="user" size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
