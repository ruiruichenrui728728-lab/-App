import express from 'express';
import multer from 'multer';
import * as fs from 'fs';
import * as path from 'path';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// 读取配置
const configPath = path.join(process.cwd(), 'config.json');
function readConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch (e) {
    console.error('读取配置失败:', e);
  }
  return { dashscope_api_key: '', dashscope_model: 'qwen-plus' };
}

// 判断是否为视觉模型
function isVisionModel(model?: string): boolean {
  const visionModels = ['qwen-vl-plus', 'qwen-vl-max', 'qwen-vl'];
  return visionModels.some(m => model?.includes(m));
}

// 阿里云百炼 API 调用（非流式）
async function callDashScope(messages: any[], model?: string, temperature: number = 0.7, timeout: number = 45000): Promise<string> {
  const config = readConfig();
  const apiKey = config.dashscope_api_key;
  const modelName = model || config.dashscope_model || 'qwen-plus';
  
  if (!apiKey) {
    throw new Error('API Key未配置，请在设置页面配置阿里云百炼 API Key');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // 视觉模型使用不同的 API 端点
  const isVision = isVisionModel(modelName);
  const apiUrl = isVision 
    ? 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'
    : 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: modelName,
        input: { messages },
        parameters: { temperature, stream: false, result_format: 'message' },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API调用失败: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    
    // 视觉模型返回格式
    if (isVision) {
      const output = data.output || {};
      return output.text || JSON.stringify(output);
    }
    
    // 文本模型返回格式
    return data.choices?.[0]?.message?.content || data.output?.text || JSON.stringify(data);

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`API请求超时(${timeout/1000}秒)，请检查网络连接`);
    }
    throw error;
  }
}

router.post('/recognize', upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: '请上传图片' });
    return;
  }

  const { buffer, mimetype } = req.file;
  const mode = req.body.mode || 'search';
  const targetLanguage = req.body.targetLanguage || 'en-US';

  const languageNames: Record<string, string> = {
    'zh-CN': '中文',
    'en-US': '英语',
    'ja-JP': '日语',
    'ko-KR': '韩语',
    'es-ES': '西班牙语',
    'fr-FR': '法语',
    'de-DE': '德语',
    'it-IT': '意大利语',
    'ru-RU': '俄语',
    'pt-BR': '葡萄牙语',
    'ar-SA': '阿拉伯语',
    'hi-IN': '印地语',
  };

  try {
    const base64Image = buffer.toString('base64');
    const imageUrl = `data:${mimetype};base64,${base64Image}`;

    // 使用阿里云百炼视觉模型进行 OCR 识别
    // qwen-vl-plus 是阿里云百炼的视觉模型
    const ocrMessages = [
      {
        role: 'system',
        content: '你是一个OCR识别助手。请识别图片中的文字内容，只返回文字，不要添加任何解释。',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: '请识别这张图片中的文字' },
          {
            type: 'image_url',
            image_url: { url: imageUrl, detail: 'high' },
          },
        ],
      },
    ];

    const ocrText = await callDashScope(ocrMessages, 'qwen-vl-plus', 0.3);
    console.log('[Photo] OCR 识别结果:', ocrText.substring(0, 100));

    let searchAnswer: string | undefined;
    let translation: string | undefined;

    if (mode === 'search') {
      const searchMessages = [
        {
          role: 'system',
          content: '你是一个搜题助手。请根据图片中的题目内容，给出详细的解答步骤和答案。',
        },
        {
          role: 'user',
          content: ocrText,
        },
      ];

      searchAnswer = await callDashScope(searchMessages, undefined, 0.3);
    } else if (mode === 'translate') {
      const targetLangName = languageNames[targetLanguage] || '英文';
      const translateMessages = [
        {
          role: 'system',
          content: `你是一个翻译助手。请将图片中的文字翻译成${targetLangName}。`,
        },
        {
          role: 'user',
          content: ocrText,
        },
      ];

      translation = await callDashScope(translateMessages, undefined, 0.3);
    } else if (mode === 'generate') {
      // 生成题目模式 - 根据识别内容生成练习题（只输出题目，不含答案）
      const generateMessages = [
        {
          role: 'system',
          content: `你是一个出题助手。请根据以下学习材料，生成5道练习题。

要求：
1. 题型要多样化，包括选择题、填空题、判断题、简答题等
2. 难度要适中，覆盖基础知识到扩展应用
3. 只输出题目，不要输出答案
4. 直接输出题目，不要有任何前缀说明
5. 使用 Markdown 格式，题目之间用空行分隔

格式示例：
**题目1：选择题**
[题目内容]
A. 选项A
B. 选项B
C. 选项C
D. 选项D

**题目2：填空题**
[题目内容]

**题目3：简答题**
[题目内容]`,
        },
        {
          role: 'user',
          content: ocrText,
        },
      ];

      searchAnswer = await callDashScope(generateMessages, undefined, 0.7);
    }

    res.json({
      ocrText,
      searchAnswer,
      translation,
    });
  } catch (error) {
    console.error('图片识别失败:', error);
    res.status(500).json({ error: '识别失败', message: error instanceof Error ? error.message : '未知错误' });
  }
});

// 生成题目答案接口
router.post('/generate-answer', async (req, res) => {
  const { question, questionType, material } = req.body;

  if (!question || !material) {
    res.status(400).json({ error: '缺少必要参数' });
    return;
  }

  try {
    const answerMessages = [
      {
        role: 'system',
        content: `你是一个答题助手。根据给定的学习材料和题目类型，给出准确的答案和详细的解析。

要求：
1. 答案要准确、简洁
2. 解析要详细，帮助理解
3. 直接输出答案和解析，不要任何前缀
4. 使用 Markdown 格式`,
      },
      {
        role: 'user',
        content: `学习材料：\n${material}\n\n题目类型：${questionType}\n题目：${question}`,
      },
    ];

    const answer = await callDashScope(answerMessages, undefined, 0.3);
    res.json({ answer });
  } catch (error) {
    console.error('生成答案失败:', error);
    res.status(500).json({ error: '生成答案失败', message: error instanceof Error ? error.message : '未知错误' });
  }
});

// 生成练习题接口
router.post('/generate-questions', async (req, res) => {
  const { material } = req.body;

  if (!material) {
    res.status(400).json({ error: '缺少学习材料' });
    return;
  }

  try {
    const generateMessages = [
      {
        role: 'system',
        content: `你是一个出题助手。请根据以下学习材料，生成5道练习题。

要求：
1. 题型要多样化，包括选择题、填空题、判断题、简答题等
2. 难度要适中，覆盖基础知识到扩展应用
3. 只输出题目，不要输出答案
4. 直接输出题目，不要有任何前缀说明
5. 使用 Markdown 格式，题目之间用空行分隔

格式示例：
**题目1：选择题**
[题目内容]
A. 选项A
B. 选项B
C. 选项C
D. 选项D

**题目2：填空题**
[题目内容]

**题目3：简答题**
[题目内容]`,
      },
      {
        role: 'user',
        content: material,
      },
    ];

    const questions = await callDashScope(generateMessages, undefined, 0.7);
    res.json({ questions });
  } catch (error) {
    console.error('生成题目失败:', error);
    res.status(500).json({ error: '生成题目失败', message: error instanceof Error ? error.message : '未知错误' });
  }
});

export default router;
