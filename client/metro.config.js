const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 跳过网络相关日志
config.server = {
  ...config.server,
  timing: { track: false },
};

// 减少并行 worker 避免卡死
config.maxWorkers = 1;

module.exports = config;
