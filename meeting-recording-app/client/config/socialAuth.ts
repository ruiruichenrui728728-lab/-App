/**
 * 第三方登录配置
 * 
 * 配置说明：
 * 1. 需要在各平台申请对应的 AppID 和 AppSecret
 * 2. redirectUri 需要在平台配置并保持一致
 * 3. 微信和 QQ 需要在开放平台申请，抖音需要在开发者平台申请
 */

// 微信登录配置
export const WECHAT_CONFIG = {
  appId: process.env.EXPO_PUBLIC_WECHAT_APP_ID || 'YOUR_WECHAT_APP_ID',
  appSecret: process.env.EXPO_PUBLIC_WECHAT_APP_SECRET || 'YOUR_WECHAT_APP_SECRET',
  redirectUri: process.env.EXPO_PUBLIC_WECHAT_REDIRECT_URI || 'https://your-app.com/auth/wechat/callback',
  scope: 'snsapi_userinfo',
  state: 'wechat_login',
};

// QQ 登录配置
export const QQ_CONFIG = {
  appId: process.env.EXPO_PUBLIC_QQ_APP_ID || 'YOUR_QQ_APP_ID',
  appSecret: process.env.EXPO_PUBLIC_QQ_APP_SECRET || 'YOUR_QQ_APP_SECRET',
  redirectUri: process.env.EXPO_PUBLIC_QQ_REDIRECT_URI || 'https://your-app.com/auth/qq/callback',
  scope: 'get_user_info',
  state: 'qq_login',
};

// 抖音登录配置
export const DOUYIN_CONFIG = {
  clientKey: process.env.EXPO_PUBLIC_DOUYIN_CLIENT_KEY || 'YOUR_DOUYIN_CLIENT_KEY',
  clientSecret: process.env.EXPO_PUBLIC_DOUYIN_CLIENT_SECRET || 'YOUR_DOUYIN_CLIENT_SECRET',
  redirectUri: process.env.EXPO_PUBLIC_DOUYIN_REDIRECT_URI || 'https://your-app.com/auth/douyin/callback',
  scope: 'user_info',
  state: 'douyin_login',
};

// Apple 登录配置
export const APPLE_CONFIG = {
  clientId: process.env.EXPO_PUBLIC_APPLE_CLIENT_ID || 'com.yourapp.apple',
  redirectUri: process.env.EXPO_PUBLIC_APPLE_REDIRECT_URI || 'https://your-app.com/auth/apple/callback',
  scope: 'name email',
  state: 'apple_login',
};

// 授权 URL 生成函数
export const getAuthUrls = {
  // 微信授权 URL
  getWechatAuthUrl: () => {
    const { appId, redirectUri, scope, state } = WECHAT_CONFIG;
    return `https://open.weixin.qq.com/connect/qrconnect?appid=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&state=${state}#wechat_redirect`;
  },

  // QQ 授权 URL
  getQQAuthUrl: () => {
    const { appId, redirectUri, scope, state } = QQ_CONFIG;
    return `https://graph.qq.com/oauth2.0/authorize?response_type=code&client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&state=${state}`;
  },

  // 抖音授权 URL
  getDouyinAuthUrl: () => {
    const { clientKey, redirectUri, scope, state } = DOUYIN_CONFIG;
    return `https://open.douyin.com/oauth/authorize?client_key=${clientKey}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&response_type=code&state=${state}`;
  },

  // Apple 授权 URL (使用 Sign in with Apple JS SDK)
  getAppleAuthUrl: () => {
    const { clientId, redirectUri, scope, state } = APPLE_CONFIG;
    return `https://appleid.apple.com/auth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&response_type=code&state=${state}`;
  },
};
