const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// 安全地获取 Expo 的默认排除列表
const existingBlockList = [].concat(config.resolver.blockList || []);

config.resolver.blockList = [
  ...existingBlockList,
  /.*\/\.expo\/.*/,

  // 排除原生代码
  /.*\/react-native\/ReactAndroid\/.*/,
  /.*\/react-native\/ReactCommon\/.*/,

  // 排除开发工具
  /.*\/@typescript-eslint\/eslint-plugin\/.*/,

  // 排除构建数据
  /.*\/caniuse-lite\/data\/.*/,

  // 排除测试和 Git
  /.*\/__tests__\/.*/,
  /.*\.git\/.*/,

  // 排除服务端目录
  /.*\/server\/.*/,
  /.*\/logs\/.*/,
  /.*\/\.cozeproj\/.*/,
  /.*\.db$/,
  /.*\.log$/,
];

// 修复 react-native 0.81.5 缺失的 ReactDevToolsSettingsManager 模块
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === '../../src/private/devsupport/rndevtools/ReactDevToolsSettingsManager'
  ) {
    return {
      filePath: path.resolve(__dirname, 'patches/react-native/src/private/devsupport/rndevtools/ReactDevToolsSettingsManager.js'),
      type: 'sourceFile',
    };
  }
  return originalResolveRequest
    ? originalResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

// 配置项目路径
config.projectRoot = __dirname;

// 确保正确解析 pnpm 的虚拟模块
config.watchFolders = [
  __dirname,
  path.resolve(__dirname, '../'),
];

// 优化 bundler 配置
config.bundler = {
  ...config.bundler,
  maxWorkers: 2,
};

// 增加服务器超时时间
config.server = {
  ...config.server,
  port: 8085,
  timing: {
    track: false,
  },
};

module.exports = config;
