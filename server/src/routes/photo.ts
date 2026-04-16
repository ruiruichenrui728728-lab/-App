import express from 'express';
import multer from 'multer';
import {
  LLMClient,
  Config,
  HeaderUtils,
} from 'coze-coding-dev-sdk';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const config = new Config();

router.post('/recognize', upload.single('file'), async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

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
    const dataUri = `data:${mimetype};base64,${base64Image}`;

    const llmClient = new LLMClient(config, customHeaders);

    const ocrMessages = [
      {
        role: 'system' as const,
        content: '你是一个OCR识别助手。请识别图片中的文字内容，只返回文字，不要添加任何解释。',
      },
      {
        role: 'user' as const,
        content: [
          { type: 'text' as const, text: '请识别这张图片中的文字' },
          {
            type: 'image_url' as const,
            image_url: { url: dataUri, detail: 'high' as const },
          },
        ],
      },
    ];

    const ocrResult = await llmClient.invoke(ocrMessages, {
      model: 'doubao-seed-1-6-vision-250815',
      temperature: 0.3,
    });

    const ocrText = ocrResult.content;

    let searchAnswer: string | undefined;
    let translation: string | undefined;

    if (mode === 'search') {
      const searchMessages = [
        {
          role: 'system' as const,
          content: '你是一个搜题助手。请根据图片中的题目内容，给出详细的解答步骤和答案。',
        },
        {
          role: 'user' as const,
          content: ocrText,
        },
      ];

      const searchResult = await llmClient.invoke(searchMessages, {
        model: 'doubao-seed-1-8-251228',
        temperature: 0.3,
      });

      searchAnswer = searchResult.content;
    } else if (mode === 'translate') {
      const targetLangName = languageNames[targetLanguage] || '英文';
      const translateMessages = [
        {
          role: 'system' as const,
          content: `你是一个翻译助手。请将图片中的文字翻译成${targetLangName}。`,
        },
        {
          role: 'user' as const,
          content: ocrText,
        },
      ];

      const translateResult = await llmClient.invoke(translateMessages, {
        model: 'doubao-seed-1-8-251228',
        temperature: 0.3,
      });

      translation = translateResult.content;
    }

    res.json({
      ocrText,
      searchAnswer,
      translation,
    });
  } catch (error) {
    console.error('图片识别失败:', error);
    res.status(500).json({ error: '识别失败' });
  }
});

export default router;
