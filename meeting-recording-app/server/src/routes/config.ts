// API配置管理 - 持久化保存
import { Router } from "express";
import * as fs from "fs";
import * as path from "path";

const router = Router();
const configPath = path.join(process.cwd(), "config.json");

interface ApiConfig {
  dashscope_api_key?: string;
  dashscope_model?: string;
  [key: string]: string | undefined;
}

// 读取配置
function readConfig(): ApiConfig {
  try {
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, "utf-8");
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("读取配置失败:", e);
  }
  return {};
}

// 写入配置
function writeConfig(config: ApiConfig): void {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
  } catch (e) {
    console.error("写入配置失败:", e);
    throw e;
  }
}

// 获取配置（API Key部分隐藏）
router.get("/", (req, res) => {
  const config = readConfig();
  // 隐藏API Key
  if (config.dashscope_api_key) {
    config.dashscope_api_key = config.dashscope_api_key.substring(0, 8) + "****" + config.dashscope_api_key.substring(config.dashscope_api_key.length - 4);
  }
  res.json(config);
});

// 保存API配置
router.post("/api", (req, res) => {
  const { api_key, model } = req.body;
  
  if (!api_key) {
    res.status(400).json({ error: "API Key不能为空" });
    return;
  }
  
  const config = readConfig();
  
  if (api_key) config.dashscope_api_key = api_key;
  if (model) config.dashscope_model = model;
  
  writeConfig(config);
  
  console.log("API配置已保存:", { 
    api_key: api_key.substring(0, 8) + "****",
    model 
  });
  
  res.json({ success: true, message: "配置已保存" });
});

export default router;
