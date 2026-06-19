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

// System prompt for the AI assistant
const SYSTEM_PROMPT = `你是一个智能学习计划助手。用户会告诉你他们的学习计划或目标，你需要帮他们拆解成具体的待办事项。

请根据用户输入，生成结构化的待办事项列表。遵循以下规则：
1. 将复杂的计划拆解成具体、可执行的小任务
2. 为每个任务估计合理的时间（分钟）
3. 根据任务性质分配合适的学科
4. 识别是否是每日习惯任务

请以JSON格式返回，格式如下：
{
  "tasks": [
    {
      "title": "任务名称",
      "subject": "学科名称（数学、语文、英语、物理、化学、生物、历史、地理、政治等）",
      "difficulty": "easy/medium/hard",
      "estimatedTime": 预估分钟数,
      "isDaily": false
    }
  ],
  "summary": "简短总结"
}

只返回JSON，不要有其他文字。`;

interface TaskItem {
  title: string;
  subject: string;
  difficulty: "easy" | "medium" | "hard";
  estimatedTime: number;
  isDaily: boolean;
}

interface AIModelResponse {
  tasks: TaskItem[];
  summary: string;
}

// Generate todo tasks using AI
router.post("/generate-tasks", async (req: Request, res: Response) => {
  try {
    const { userInput } = req.body;

    if (!userInput || typeof userInput !== "string") {
      res.status(400).json({ error: "请提供学习计划描述" });
      return;
    }

    // 读取配置
    const config = readConfig();
    const apiKey = config.dashscope_api_key;
    const model = config.dashscope_model || "qwen-plus";

    if (!apiKey) {
      res.status(500).json({ error: "API Key未配置，请在设置页面配置阿里云百炼 API Key" });
      return;
    }

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userInput },
    ];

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
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("百炼 API 调用失败:", errorText);
      res.status(500).json({ error: `API调用失败: ${response.status}` });
      return;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    // Parse the JSON response
    let tasks: TaskItem[] = [];
    let summary = "";

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as AIModelResponse;
        tasks = parsed.tasks || [];
        summary = parsed.summary || "";
      }
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError);
      res.status(500).json({ error: "AI响应格式解析失败" });
      return;
    }

    res.json({
      success: true,
      tasks,
      summary,
    });
  } catch (error) {
    console.error("AI task generation error:", error);
    res.status(500).json({ error: "生成待办事项失败，请重试" });
  }
});

// ============ AI 自建构学习模块生成 ============

// 学习模块图标列表
const MODULE_ICONS = ['📚', '📖', '📝', '📕', '📗', '📘', '📙', '🎯', '🧠', '💡', '🔬', '🔢', '🌍', '🎨', '🎵', '⚽', '🏃', '💪', '🍎', '🌱', '💻', '📱', '🎮', '🎬', '📷'];

// 学习模块颜色列表
const MODULE_COLORS = ['#74b9ff', '#a29bfe', '#ffeaa7', '#81ecec', '#fab1a0', '#55efc4', '#fd79a8', '#fdcb6e', '#6c5ce7', '#ff7675', '#00b894', '#b2bec3'];

// System prompt for learning module generation
const MODULE_GENERATION_PROMPT = `你是一个专业的学习规划专家。用户会描述他们的学习需求，你需要为他们创建一个专属的学习模块。

请分析用户需求，生成一个完整的学习模块，包括：
1. 模块名称和描述
2. 模块图标和颜色
3. 具体的学习任务列表
4. 可配置的选项

请遵循以下规则：
1. 模块名称要简洁、有吸引力
2. 描述要说明这个模块能帮用户达成什么目标
3. 任务要循序渐进，难度递增
4. 每个任务要有预估时间
5. 配置项可以是难度级别、学习时长、具体内容偏好等

请以JSON格式返回，格式如下：
{
  "name": "模块名称",
  "description": "模块描述，说明学习目标和预期效果",
  "icon": "图标emoji",
  "color": "颜色hex代码",
  "tasks": [
    {
      "title": "任务名称",
      "description": "任务详细描述",
      "difficulty": "easy/medium/hard",
      "estimatedTime": 预估分钟数
    }
  ],
  "configs": [
    {
      "key": "配置项唯一标识",
      "label": "配置项名称",
      "value": "默认值",
      "type": "text/number/select/toggle",
      "options": ["选项1", "选项2"],
      "description": "配置项说明"
    }
  ]
}

只返回JSON，不要有其他文字。`;

// Generate learning module using AI
router.post("/generate-module", async (req: Request, res: Response) => {
  try {
    const { userRequest, userLevel, learningGoal, timeAvailable } = req.body;

    if (!userRequest || typeof userRequest !== "string") {
      res.status(400).json({ 
        success: false,
        error: "请提供学习需求描述" 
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

    // 构建用户输入，包含额外信息
    let fullInput = userRequest;
    if (userLevel) {
      fullInput += `\n用户水平：${userLevel}`;
    }
    if (learningGoal) {
      fullInput += `\n学习目标：${learningGoal}`;
    }
    if (timeAvailable) {
      fullInput += `\n每天可用时间：${timeAvailable}分钟`;
    }

    const messages = [
      { role: "system", content: MODULE_GENERATION_PROMPT },
      { role: "user", content: fullInput },
    ];

    // 设置超时
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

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
          temperature: 0.8,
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
    let moduleData = null;

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        moduleData = JSON.parse(jsonMatch[0]);
        
        // 确保必要字段存在，设置默认值
        moduleData.name = moduleData.name || "我的学习模块";
        moduleData.description = moduleData.description || userRequest;
        moduleData.icon = MODULE_ICONS.includes(moduleData.icon) ? moduleData.icon : MODULE_ICONS[Math.floor(Math.random() * MODULE_ICONS.length)];
        moduleData.color = MODULE_COLORS.includes(moduleData.color) ? moduleData.color : MODULE_COLORS[Math.floor(Math.random() * MODULE_COLORS.length)];
        moduleData.tasks = Array.isArray(moduleData.tasks) ? moduleData.tasks : [];
        moduleData.configs = Array.isArray(moduleData.configs) ? moduleData.configs : [];
        
        // 确保任务有默认值
        moduleData.tasks = moduleData.tasks.map((task: any, index: number) => ({
          title: task.title || `任务 ${index + 1}`,
          description: task.description || "",
          difficulty: ["easy", "medium", "hard"].includes(task.difficulty) ? task.difficulty : "medium",
          estimatedTime: typeof task.estimatedTime === "number" ? task.estimatedTime : 30,
        }));
        
        // 确保配置项有默认值
        moduleData.configs = moduleData.configs.map((config: any, index: number) => ({
          key: config.key || `config_${index}`,
          label: config.label || `配置项 ${index + 1}`,
          value: config.value || "",
          type: ["text", "number", "select", "toggle"].includes(config.type) ? config.type : "text",
          options: Array.isArray(config.options) ? config.options : undefined,
          description: config.description || "",
        }));
      } else {
        throw new Error("无法解析AI响应");
      }
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError, "Content:", content);
      res.status(500).json({ 
        success: false,
        error: "AI响应格式解析失败，请重试" 
      });
      return;
    }

    res.json({
      success: true,
      module: moduleData,
    });
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.error("Request timeout");
      res.status(500).json({ 
        success: false,
        error: "请求超时，请重试" 
      });
    } else {
      console.error("AI module generation error:", error);
      res.status(500).json({ 
        success: false,
        error: "生成学习模块失败，请重试" 
      });
    }
  }
});

export default router;
