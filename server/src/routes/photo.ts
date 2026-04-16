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

// 阿里云百炼 API 调用（非流式）
async function callDashScope(messages: any[], model?: string, temperature: number = 0.7): Promise<string> {
  const config = readConfig();
  const apiKey = config.dashscope_api_key;
  const modelName = model || config.dashscope_model || 'qwen-plus';
  
  if (!apiKey) {
    throw new Error('API Key未配置，请在设置页面配置阿里云百炼 API Key');
  }

  const response = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      messages,
      temperature,
      stream: false,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API调用失败: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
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

export default router;
