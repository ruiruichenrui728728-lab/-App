export const Colors = {
  light: {
    text: "#1C1917",
    textPrimary: "#1C1917",
    textSecondary: "#78716c",
    secondaryText: "#78716c",
    textMuted: "#9CA3AF",
    primary: "#D4A574", // 柔和黄棕色 - 主色调
    accent: "#C4956A", // 深一度黄棕色 - 辅助色
    success: "#10B981", // Emerald-500
    error: "#EF4444",
    background: "#FFFDF8", // 米白底色
    backgroundRoot: "#FFF9F0", // 暖白色背景
    backgroundDefault: "#FFFFFF",
    backgroundTertiary: "#FFF9F0", // 暖白色背景
    cardBackground: "#FFFFFF", // 卡片背景色
    buttonPrimaryText: "#FFFFFF",
    tabIconSelected: "#D4A574",
    border: "#F5E6D3",
    borderLight: "#FFF9F0",
  },
  dark: {
    text: "#FAFAF9",
    textPrimary: "#FAFAF9",
    textSecondary: "#A8A29E",
    secondaryText: "#A8A29E",
    textMuted: "#6F767E",
    primary: "#E8C4A0", // 暖米色 - 暗色模式主色
    accent: "#D4A574", // 黄棕色
    success: "#34D399",
    error: "#F87171",
    background: "#1C1C1E",
    backgroundRoot: "#2A2420", // 深暖棕色背景
    backgroundDefault: "#1C1C1E",
    backgroundTertiary: "#2A2420", // 暗色模式暖色背景
    cardBackground: "#2C2C2E", // 暗色模式卡片背景
    buttonPrimaryText: "#1C1C1E",
    tabIconSelected: "#E8C4A0",
    border: "#4A3F35",
    borderLight: "#3D342C",
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  "6xl": 64,
};

export const BorderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 28,
  "4xl": 32,
  full: 9999,
};

export const Typography = {
  display: {
    fontSize: 112,
    lineHeight: 112,
    fontWeight: "200" as const,
    letterSpacing: -4,
  },
  displayLarge: {
    fontSize: 112,
    lineHeight: 112,
    fontWeight: "200" as const,
    letterSpacing: -2,
  },
  displayMedium: {
    fontSize: 48,
    lineHeight: 56,
    fontWeight: "200" as const,
  },
  h1: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700" as const,
  },
  h2: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700" as const,
  },
  h3: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "300" as const,
  },
  h4: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "600" as const,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700" as const,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  bodyMedium: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500" as const,
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
  },
  smallMedium: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500" as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400" as const,
  },
  captionMedium: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500" as const,
    letterSpacing: 2,
    textTransform: "uppercase" as const,
  },
  labelSmall: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
    letterSpacing: 1,
    textTransform: "uppercase" as const,
  },
  labelTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700" as const,
    letterSpacing: 2,
    textTransform: "uppercase" as const,
  },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  stat: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "300" as const,
  },
  tiny: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "400" as const,
  },
  navLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "500" as const,
  },
};

export type Theme = typeof Colors.light;
