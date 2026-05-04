import { Router } from "express";
import type { Request, Response } from "express";
import * as path from "path";
import * as fs from "fs";

// 读取配置文件
const configPath = path.join(process.cwd(), "config.json");
function readConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, "utf-8"));
    }
  } catch (e) {
    console.error("读取配置失败:", e);
  }
  return { dashscope_api_key: "", dashscope_model: "qwen-plus" };
}

const router = Router();

// 内存存储 - 实际项目中应使用数据库
interface CustomFeature {
  id: number;
  name: string;
  description: string;
  prompt: string;
  feature_type: string;
  status: string;
  usage_count: number;
  generated_config: any;
  created_at: string;
  updated_at: string;
}

let features: CustomFeature[] = [
  {
    id: 1,
    name: "每日早起打卡",
    description: "帮助养成早起习惯的提醒和记录功能",
    prompt: "创建一个每日早起打卡功能，早上 6-9 点之间打卡算成功",
    feature_type: "check_in",
    status: "active",
    usage_count: 15,
    generated_config: {
      timeRange: { start: "06:00", end: "09:00" },
      rewardDays: 7,
    },
    created_at: "2024-01-15T08:00:00Z",
    updated_at: "2024-01-20T10:30:00Z",
  },
  {
    id: 2,
    name: "番茄钟专注",
    description: "25分钟专注 + 5分钟休息的番茄工作法",
    prompt: "创建一个番茄钟功能，25 分钟专注工作，5 分钟休息",
    feature_type: "habit",
    status: "active",
    usage_count: 28,
    generated_config: {
      focusDuration: 25,
      breakDuration: 5,
      longBreakDuration: 15,
    },
    created_at: "2024-01-10T12:00:00Z",
    updated_at: "2024-01-18T16:45:00Z",
  },
];

let nextId = 3;

// ============ AI Builder 功能模块生成 ============

// 学习模块图标列表
const MODULE_ICONS = ['📚', '📖', '📝', '📕', '📗', '📘', '📙', '🎯', '🧠', '💡', '🔬', '🔢', '🌍', '🎨', '🎵', '⚽', '🏃', '💪', '🍎', '🌱', '💻', '📱', '🎮', '🎬', '📷'];

// 学习模块颜色列表
const MODULE_COLORS = ['#74b9ff', '#a29bfe', '#ffeaa7', '#81ecec', '#fab1a0', '#55efc4', '#fd79a8', '#fdcb6e', '#6c5ce7', '#ff7675', '#00b894', '#b2bec3'];

// System prompt for custom feature generation
const CUSTOM_FEATURE_GENERATION_PROMPT = `你是一个专业的功能设计专家。用户会描述他们想要的功能需求，你需要为他们创建一个完整的自定义功能模块。

请分析用户需求，生成一个完整的功能模块，包括：
1. 功能名称和详细描述
2. 功能类型（check_in: 打卡类, habit: 习惯类, reminder: 提醒类, goal: 目标类, analytics: 统计类, custom: 自定义类）
3. 具体的配置项
4. 使用说明

请遵循以下规则：
1. 功能名称要简洁、有吸引力，能够一眼看出用途
2. 描述要说明这个功能能帮用户达成什么目标
3. 配置项要实用，能够满足用户的核心需求
4. 功能类型必须从以下选择：check_in, habit, reminder, goal, analytics, custom

请以JSON格式返回，格式如下：
{
  "name": "功能名称",
  "description": "功能详细描述，说明功能作用和目标效果",
  "feature_type": "功能类型 (check_in/habit/reminder/goal/analytics/custom)",
  "generated_config": {
    // 根据功能类型生成相应的配置项
  }
}

只返回JSON，不要有其他文字。`;

// ============ API 路由 ============

// 获取所有功能列表
router.get("/features", async (req: Request, res: Response) => {
  try {
    // 按创建时间倒序排列
    const sortedFeatures = [...features].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    res.json(sortedFeatures);
  } catch (error) {
    console.error("Get features error:", error);
    res.status(500).json({ error: "获取功能列表失败" });
  }
});

// 生成新功能
router.post("/generate", async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string") {
      res.status(400).json({ 
        success: false,
        error: "请提供功能描述" 
      });
      return;
    }

    // 读取配置
    const config = readConfig();
    const apiKey = config.dashscope_api_key;
    const model = config.dashscope_model || "qwen-plus";

    if (!apiKey) {
      res.status(500).json({ 
        success: false,
        error: "API Key未配置，请在设置页面配置阿里云百炼 API Key" 
      });
      return;
    }

    const messages = [
      { role: "system", content: CUSTOM_FEATURE_GENERATION_PROMPT },
      { role: "user", content: prompt },
    ];

    // 设置超时
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    // 调用阿里云百炼 API
    const response = await fetch(
      "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.7,
        }),
        signal: controller.signal,
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("百炼 API 调用失败:", errorText);
      res.status(500).json({ 
        success: false,
        error: `API调用失败: ${response.status}` 
      });
      return;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    // 解析 JSON 响应
    let featureData: any = null;

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        featureData = JSON.parse(jsonMatch[0]);
        
        // 生成唯一ID和基础字段
        const newFeature: CustomFeature = {
          id: nextId++,
          name: featureData.name || "自定义功能",
          description: featureData.description || prompt,
          prompt: prompt,
          feature_type: ["check_in", "habit", "reminder", "goal", "analytics", "custom"].includes(featureData.feature_type) 
            ? featureData.feature_type 
            : "custom",
          status: "active",
          usage_count: 0,
          generated_config: featureData.generated_config || {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        // 添加到列表
        features.push(newFeature);

        res.json({
          success: true,
          feature: newFeature,
        });
      } else {
        throw new Error("无法解析AI响应");
      }
    } catch (parseError: any) {
      console.error("Failed to parse AI response:", parseError, "Content:", content);
      res.status(500).json({ 
        success: false,
        error: "AI响应格式解析失败，请重试" 
      });
      return;
    }
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.error("Request timeout");
      res.status(500).json({ 
        success: false,
        error: "请求超时，请重试" 
      });
    } else {
      console.error("AI feature generation error:", error);
      res.status(500).json({ 
        success: false,
        error: "生成功能失败，请重试" 
      });
    }
  }
});

// 删除功能
router.delete("/features/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const featureId = parseInt(id, 10);

    const index = features.findIndex(f => f.id === featureId);
    if (index === -1) {
      res.status(404).json({ error: "功能不存在" });
      return;
    }

    features.splice(index, 1);
    res.json({ success: true, message: "功能已删除" });
  } catch (error) {
    console.error("Delete feature error:", error);
    res.status(500).json({ error: "删除功能失败" });
  }
});

// 使用功能
router.post("/features/:id/use", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const featureId = parseInt(id, 10);

    const feature = features.find(f => f.id === featureId);
    if (!feature) {
      res.status(404).json({ error: "功能不存在" });
      return;
    }

    // 增加使用次数
    feature.usage_count++;
    feature.updated_at = new Date().toISOString();

    res.json({
      success: true,
      usage_count: feature.usage_count,
      config: feature.generated_config,
    });
  } catch (error) {
    console.error("Use feature error:", error);
    res.status(500).json({ error: "使用功能失败" });
  }
});

// 更新功能
router.put("/features/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const featureId = parseInt(id, 10);
    const { name, description, status, generated_config } = req.body;

    const feature = features.find(f => f.id === featureId);
    if (!feature) {
      res.status(404).json({ error: "功能不存在" });
      return;
    }

    // 更新字段
    if (name) feature.name = name;
    if (description) feature.description = description;
    if (status) feature.status = status;
    if (generated_config) feature.generated_config = generated_config;
    feature.updated_at = new Date().toISOString();

    res.json({
      success: true,
      feature,
    });
  } catch (error) {
    console.error("Update feature error:", error);
    res.status(500).json({ error: "更新功能失败" });
  }
});

export default router;
