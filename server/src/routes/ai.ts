import { Router } from "express";
import type { Request, Response } from "express";
import { LLMClient, Config } from "coze-coding-dev-sdk";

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

    const config = new Config();
    const client = new LLMClient(config);

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userInput },
    ];

    const response = await client.invoke(messages, {
      model: "doubao-seed-2-0-lite-260215",
      temperature: 0.7,
    });

    // Parse the JSON response
    let tasks: TaskItem[] = [];
    let summary = "";

    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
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

export default router;
