import { View, Text, TouchableOpacity, StyleSheet, Platform, Image } from 'react-native';
import { Slot, usePathname } from 'expo-router';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSkin } from '@/contexts/SkinContext';

/* ==================== Web 端左侧边栏 ==================== */
function WebSidebar() {
  const { palette } = useSkin();
  const pathname = usePathname();
  const router = useSafeRouter();

  const tabs = [
    { name: 'index', title: '首页', icon: 'house' as const, href: '/(tabs)' },
    { name: 'growth', title: '成长日记', icon: 'seedling' as const, href: '/(tabs)/growth' },
    { name: 'review', title: '复习记录', icon: 'brain' as const, href: '/(tabs)/review' },
    { name: 'profile', title: '我的', icon: 'user' as const, href: '/(tabs)/profile' },
  ];

  const isActive = (tab: typeof tabs[0]) => {
    if (tab.name === 'index') {
      return pathname === '/(tabs)' || pathname === '/(tabs)/' || pathname === '/';
    }
    return pathname.startsWith(tab.href);
  };

  return (
    <View style={sidebarStyles.container}>
      {/* Logo */}
      <View style={sidebarStyles.logoArea}>
        <Image
          source={require('@/assets/images/mascot-hero.jpg')}
          style={sidebarStyles.logoImg}
          resizeMode="cover"
        />
        <Text style={sidebarStyles.logoText}>StudyMate</Text>
      </View>

      {/* 导航项 */}
      <View style={sidebarStyles.navList}>
        {tabs.map((tab) => {
          const active = isActive(tab);
          return (
            <TouchableOpacity
              key={tab.name}
              style={[sidebarStyles.navItem, active && sidebarStyles.navItemActive]}
              activeOpacity={0.7}
              onPress={() => router.replace(tab.href)}
            >
              <FontAwesome6
                name={tab.icon}
                size={20}
                color={active ? '#D4A574' : '#AAAAAA'}
              />
              <Text
                style={[
                  sidebarStyles.navLabel,
                  { color: active ? '#D4A574' : '#888888' },
                ]}
              >
                {tab.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 吉祥物 */}
      <View style={sidebarStyles.mascotArea}>
        <Image
          source={require('@/assets/images/mascot-hero.jpg')}
          style={sidebarStyles.mascotImg}
          resizeMode="cover"
        />
      </View>

      {/* 底部用户 */}
      <View style={sidebarStyles.userArea}>
        <View style={sidebarStyles.avatar}>
          <FontAwesome6 name="user" size={18} color="#D4A574" />
        </View>
        <Text style={sidebarStyles.userName} numberOfLines={1}>
          学习用户
        </Text>
      </View>
    </View>
  );
}

const sidebarStyles = StyleSheet.create({
  container: {
    width: 200,
    height: '100vh' as any,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderRightColor: '#F5E6D3',
    paddingVertical: 24,
    justifyContent: 'space-between' as any,
    shadowColor: '#D4A574',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  logoArea: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  logoImg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    marginRight: 10,
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2E2E2E',
  },
  navList: {
    flex: 1,
    paddingHorizontal: 12,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 6,
    gap: 12,
  },
  navItemActive: {
    backgroundColor: '#FFF9F0',
  },
  navLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  userArea: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F5E6D3',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFF9F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  userName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666666',
  },
  mascotArea: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  mascotImg: {
    width: 144,
    height: 144,
    borderRadius: 16,
    backgroundColor: '#FFF9F0',
  },
});

/* ==================== Tab 布局 ==================== */
export default function TabLayout() {
  // Web 端：左侧边栏 + 内容区
  if (Platform.OS === 'web') {
    return (
      <View style={{ flexDirection: 'row', flex: 1, height: '100vh' as any }}>
        <WebSidebar />
        <View style={{ flex: 1 }}>
          <Slot />
        </View>
      </View>
    );
  }

  // Mobile：底部 Tab（原有代码不变）
  const { palette } = useSkin();
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { useSafeAreaInsets } = require('react-native-safe-area-context');
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const insets = useSafeAreaInsets();
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Tabs } = require('expo-router');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: palette.borderLight,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          height: 50 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 12,
          shadowColor: palette.primary,
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
          elevation: 6,
        },
        tabBarActiveTintColor: palette.tabActive,
        tabBarInactiveTintColor: palette.tabInactive,
        tabBarItemStyle: {
          height: undefined,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '首页',
          tabBarIcon: ({ color }: { color: string }) => (
            <FontAwesome6 name="house" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="growth"
        options={{
          title: '成长日记',
          tabBarIcon: ({ color }: { color: string }) => (
            <FontAwesome6 name="seedling" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="review"
        options={{
          title: '复习记录',
          tabBarIcon: ({ color }: { color: string }) => (
            <FontAwesome6 name="brain" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '我的',
          tabBarIcon: ({ color }: { color: string }) => (
            <FontAwesome6 name="user" size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
