# 第三方登录配置指南

## 📋 概述

本项目支持微信、QQ、抖音、Apple 四种第三方账号登录。点击登录按钮后，会自动跳转到对应的第三方授权页面进行授权。

## 🚀 快速配置

### 1. 配置环境变量

在 `client/.env` 文件中填写你的应用配置：

```env
# 微信登录配置
EXPO_PUBLIC_WECHAT_APP_ID=你的微信AppID
EXPO_PUBLIC_WECHAT_APP_SECRET=你的微信AppSecret
EXPO_PUBLIC_WECHAT_REDIRECT_URI=你的回调地址

# QQ登录配置
EXPO_PUBLIC_QQ_APP_ID=你的QQ AppID
EXPO_PUBLIC_QQ_APP_SECRET=你的QQ AppSecret
EXPO_PUBLIC_QQ_REDIRECT_URI=你的回调地址

# 抖音登录配置
EXPO_PUBLIC_DOUYIN_CLIENT_KEY=你的抖音Client Key
EXPO_PUBLIC_DOUYIN_CLIENT_SECRET=你的抖音Client Secret
EXPO_PUBLIC_DOUYIN_REDIRECT_URI=你的回调地址

# Apple登录配置
EXPO_PUBLIC_APPLE_CLIENT_ID=com.yourapp.apple
EXPO_PUBLIC_APPLE_REDIRECT_URI=你的回调地址
```

## 📱 各平台申请流程

### 微信登录

1. **申请开发者资质**
   - 访问 [微信开放平台](https://open.weixin.qq.com/)
   - 注册并完成开发者资质认证

2. **创建移动应用**
   - 在管理中心创建移动应用
   - 填写应用信息（应用名称、包名、签名等）
   - 提交审核

3. **获取配置信息**
   - AppID: 应用唯一标识
   - AppSecret: 应用密钥（请妥善保管）

4. **配置授权回调域**
   - 在应用设置中添加授权回调域
   - 域名需ICP备案

### QQ登录

1. **申请开发者资质**
   - 访问 [QQ开放平台](https://connect.qq.com/)
   - 注册并完成开发者认证

2. **创建应用**
   - 选择"移动应用"
   - 填写应用信息
   - 提交审核

3. **获取配置信息**
   - APP ID: 应用唯一标识
   - APP Key: 应用密钥

### 抖音登录

1. **申请开发者资质**
   - 访问 [抖音开放平台](https://open.douyin.com/)
   - 注册并完成开发者认证

2. **创建应用**
   - 选择应用类型（移动应用）
   - 填写应用信息
   - 提交审核

3. **获取配置信息**
   - Client Key: 客户端标识
   - Client Secret: 客户端密钥

### Apple登录

1. **启用Apple登录**
   - 登录 [Apple Developer Console](https://developer.apple.com/)
   - 进入 Certificates, Identifiers & Profiles
   - 启用 Sign in with Apple

2. **配置应用**
   - 创建 App ID 并启用 Sign in with Apple
   - 创建 Services ID 作为 Client ID
   - 配置 Return URLs

3. **获取配置信息**
   - Client ID: Services ID

## 🔧 配置回调地址

### 回调地址要求

1. 必须使用 HTTPS 协议
2. 域名需要与申请时填写的一致
3. 建议配置多个回调地址（开发、测试、生产环境）

### 推荐配置示例

```
开发环境: https://dev.yourapp.com/auth/{provider}/callback
测试环境: https://test.yourapp.com/auth/{provider}/callback
生产环境: https://yourapp.com/auth/{provider}/callback
```

## 💻 后端接口对接

### 授权回调处理

后端需要实现以下接口来处理第三方登录回调：

#### 1. 微信回调接口
```
POST /api/v1/auth/social/wechat
Body: { code: string, state: string }
Response: { success: boolean, token: string, user: User }
```

#### 2. QQ回调接口
```
POST /api/v1/auth/social/qq
Body: { code: string, state: string }
Response: { success: boolean, token: string, user: User }
```

#### 3. 抖音回调接口
```
POST /api/v1/auth/social/douyin
Body: { code: string, state: string }
Response: { success: boolean, token: string, user: User }
```

#### 4. Apple回调接口
```
POST /api/v1/auth/social/apple
Body: { code: string, state: string, id_token?: string }
Response: { success: boolean, token: string, user: User }
```

### 后端处理流程

1. **接收授权码**
   - 从回调 URL 中解析出授权码

2. **交换访问令牌**
   - 使用授权码向第三方平台换取 access_token

3. **获取用户信息**
   - 使用 access_token 获取用户基本信息

4. **创建/更新用户**
   - 在本地数据库中创建或更新用户记录

5. **生成应用令牌**
   - 生成 JWT token 返回给前端

## ⚠️ 注意事项

### 安全问题

1. **AppSecret 安全存储**
   - 不要将 AppSecret 硬编码在前端代码中
   - 建议使用后端服务器存储敏感信息

2. **回调 URL 校验**
   - 严格校验回调 URL，防止被恶意利用
   - 校验 state 参数防止 CSRF 攻击

3. **HTTPS 强制使用**
   - 所有网络请求必须使用 HTTPS
   - 启用证书校验

### 平台限制

1. **微信登录**
   - 需要完成开发者资质认证
   - 应用需要审核通过
   - 需配置应用签名

2. **QQ登录**
   - 需要完成开发者认证
   - 应用需要审核通过

3. **抖音登录**
   - 需要完成开发者认证
   - 应用需要审核通过

4. **Apple登录**
   - 如果应用支持第三方登录，则必须同时支持Apple登录
   - 仅在Apple设备上可用

### 用户体验优化

1. **加载提示**
   - 跳转前显示加载状态
   - 授权失败时提供友好的错误提示

2. **错误处理**
   - 网络错误重试机制
   - 授权取消的用户友好提示

3. **备用登录**
   - 第三方登录失败时提供备用登录方式
   - 如邮箱/手机号登录

## 📖 调试技巧

### 本地调试

1. **配置本地回调**
   - 使用 ngrok 将本地服务暴露到公网
   - 配置 ngrok 提供的临时域名

2. **查看日志**
   - 前端控制台日志
   - 后端服务器日志

### 常见问题排查

| 问题 | 可能原因 | 解决方案 |
|------|---------|---------|
| 无法跳转 | AppID/Client Key 配置错误 | 检查环境变量配置 |
| 授权失败 | 回调地址不匹配 | 确认回调地址配置正确 |
| 获取用户信息失败 | access_token 过期 | 重新进行授权流程 |
| 签名不匹配 | Android 签名配置错误 | 检查打包签名配置 |

## 📞 技术支持

如遇到问题，请检查：

1. 环境变量是否正确配置
2. 各平台应用是否审核通过
3. 回调地址是否正确配置
4. 应用签名是否正确配置
5. 网络连接是否正常

## 🔗 相关资源

- [微信开放平台文档](https://developers.weixin.qq.com/doc/oplatform/Mobile_App/Access_Guide/Mobile.html)
- [QQ开放平台文档](https://wiki.connect.qq.com/)
- [抖音开放平台文档](https://open.douyin.com/platform)
- [Apple登录文档](https://developer.apple.com/documentation/sign_in_with_apple)

## 📝 更新日志

### v1.0.0 (2024-01-01)
- 实现微信、QQ、抖音、Apple 第三方登录
- 支持直接跳转到第三方授权页面
- 添加完整的配置说明文档
