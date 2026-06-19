# Expo Client 启动问题解决方案

## 问题描述
启动 Expo 时遇到 "fetch failed" 错误，无法从 npm registry 获取依赖版本信息。

## 已创建解决方案

### 1. **offline-start.bat** - 离线模式启动
使用 `--offline` 参数，依赖本地缓存。

### 2. **disable-network-check.bat** - 禁用网络检查（当前运行）
使用环境变量禁用 Expo 的网络依赖功能。

### 3. **quick-start.bat** - 快速启动
标准启动脚本，清理缓存后启动。

## 如果以上都不行，请尝试：

### 方法 A：使用 yarn 代替 pnpm
```bash
cd client
yarn install
yarn start
```

### 方法 B：使用 npm
```bash
cd client
npm install
npm start
```

### 方法 C：手动清理后重新安装
```bash
cd client
rmdir /s /q node_modules
rmdir /s /q .expo
npm cache clean --force
npm install
```

### 方法 D：使用国内镜像
修改 package.json 的启动脚本：
```json
"start": "set EXPO_NPM_REGISTRY=https://registry.npmmirror.com && expo start"
```

## 网络问题诊断

如果网络有问题，请检查：
1. 代理设置（系统代理、VPN 等）
2. 防火墙设置
3. npm registry 访问
4. DNS 配置

测试网络连接：
```bash
npm ping
curl -I https://registry.npmjs.org
```

## 推荐使用

建议使用 `yarn` 或 `npm` 代替 `pnpm`，因为 Expo 对 pnpm 的支持还不够完善。
