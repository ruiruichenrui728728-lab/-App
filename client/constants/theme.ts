export const Colors = {
  light: {
    text: "#2A2A2A",
    textPrimary: "#2A2A2A",
    textSecondary: "#5A7A72",
    secondaryText: "#5A7A72",
    textMuted: "#8CA89F",
    primary: "#79BD6E", // 薄荷绿 - 主色调
    accent: "#B3E6DB", // 薄荷蓝 - 辅助色
    success: "#34D399",
    error: "#EF4444",
    background: "#FFFCF7", // 奶白巧底色
    backgroundRoot: "#FFF8F0", // 暖奶白背景
    backgroundDefault: "#FFFFFF",
    backgroundTertiary: "#F0FAF8", // 薄荷白背景
    cardBackground: "#FFFFFF", // 卡片背景色
    buttonPrimaryText: "#FFFFFF",
    tabIconSelected: "#79BD6E",
    border: "#D8F0EC",
    borderLight: "#F0FAF8",
  },
  dark: {
    text: "#FAFAF9",
    textPrimary: "#FAFAF9",
    textSecondary: "#A8C4BE",
    secondaryText: "#A8C4BE",
    textMuted: "#6A8F87",
    primary: "#B3E6DB", // 薄荷蓝 - 暗色模式主色
    accent: "#79BD6E", // 薄荷绿
    success: "#34D399",
    error: "#F87171",
    background: "#1A1A1A",
    backgroundRoot: "#1C2826", // 深薄荷黑背景
    backgroundDefault: "#1A1A1A",
    backgroundTertiary: "#243330", // 暗色模式薄荷背景
    cardBackground: "#2C2C2E", // 暗色模式卡片背景
    buttonPrimaryText: "#1A1A1A",
    tabIconSelected: "#B3E6DB",
    border: "#2A4A45",
    borderLight: "#3D5A55",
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
