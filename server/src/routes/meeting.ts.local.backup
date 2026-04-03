import express from 'express';
import multer from 'multer';
import {
  ASRClient,
  LLMClient,
  Config,
  HeaderUtils,
  S3Storage,
} from 'coze-coding-dev-sdk';
import * as recordingManager from '../managers/recordingManager';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const config = new Config();
const asrClient = new ASRClient(config);
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 实时音频片段识别端点
router.post('/segment', upload.single('file'), async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

  if (!req.file) {
    res.status(400).json({ error: '请上传音频文件' });
    return;
  }

  try {
    const { buffer, originalname, mimetype } = req.file;

    // 上传音频片段到对象存储
    const fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName: `meeting/segments/${Date.now()}_${originalname}`,
      contentType: mimetype,
    });

    const audioUrl = await storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 3600,
    });

    // 进行 ASR 识别
    const asrResult = await asrClient.recognize({
      uid: 'user123',
      url: audioUrl,
    });

    // 返回识别结果
    res.json({
      success: true,
      text: asrResult.text,
    });
  } catch (error) {
    console.error('处理音频片段失败:', error);
    res.status(500).json({
      error: '处理音频片段失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

router.post('/process', upload.single('file'), async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

  if (!req.file) {
    res.status(400).json({ error: '请上传音频文件' });
    return;
  }

  const targetLanguage = req.body.targetLanguage || 'en-US';
  const fullText = req.body.fullText || ''; // 预识别的完整文本（来自实时识别片段）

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
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');

    let text = '';

    // 如果有预识别的文本，直接使用；否则进行完整识别
    if (fullText && fullText.trim().length > 0) {
      text = fullText;
    } else {
      const { buffer, originalname, mimetype } = req.file!;

      const fileKey = await storage.uploadFile({
        fileContent: buffer,
        fileName: `meeting/${Date.now()}_${originalname}`,
        contentType: mimetype,
      });

      const audioUrl = await storage.generatePresignedUrl({
        key: fileKey,
        expireTime: 3600,
      });

      const asrResult = await asrClient.recognize({
        uid: 'user123',
        url: audioUrl,
      });

      text = asrResult.text;
    }

    res.write(`data: ${JSON.stringify({ type: 'text', content: text })}\n\n`);

    const llmClient = new LLMClient(config, customHeaders);

    const keywordsMessages = [
      {
        role: 'system' as const,
        content: '你是一个关键词提取助手。请从以下会议记录中提取5-8个最重要的关键词，用JSON数组格式返回，格式如["关键词1", "关键词2", "关键词3"]',
      },
      { role: 'user' as const, content: text },
    ];

    const keywordsStream = llmClient.stream(keywordsMessages, {
      model: 'doubao-seed-1-8-251228',
      temperature: 0.3,
    });

    let keywords: string[] = [];
    let keywordsText = '';
    for await (const chunk of keywordsStream) {
      if (chunk.content) {
        keywordsText += chunk.content.toString();
      }
    }

    try {
      keywords = JSON.parse(keywordsText);
      res.write(`data: ${JSON.stringify({ type: 'keywords', content: keywords })}\n\n`);
    } catch (e) {
      keywords = ['会议', '记录'];
      res.write(
        `data: ${JSON.stringify({ type: 'keywords', content: keywords })}\n\n`
      );
    }

    const mindmapMessages = [
      {
        role: 'system' as const,
        content:
          '你是一个思维导图生成助手。请将以下会议记录整理成思维导图格式，使用Markdown的缩进列表表示层级关系。',
      },
      { role: 'user' as const, content: text },
    ];

    const mindmapStream = llmClient.stream(mindmapMessages, {
      model: 'doubao-seed-1-8-251228',
      temperature: 0.5,
    });

    let mindmapText = '';
    for await (const chunk of mindmapStream) {
      if (chunk.content) {
        const content = chunk.content.toString();
        mindmapText += content;
        res.write(`data: ${JSON.stringify({ type: 'mindmap', content })}\n\n`);
      }
    }

    const targetLangName = languageNames[targetLanguage] || '英文';
    const translationMessages = [
      {
        role: 'system' as const,
        content: `你是一个翻译助手。请将以下会议记录翻译成${targetLangName}。系统会自动识别源语言。`,
      },
      { role: 'user' as const, content: text },
    ];

    const translationStream = llmClient.stream(translationMessages, {
      model: 'doubao-seed-1-8-251228',
      temperature: 0.3,
    });

    let translationText = '';
    for await (const chunk of translationStream) {
      if (chunk.content) {
        const content = chunk.content.toString();
        translationText += content;
        res.write(`data: ${JSON.stringify({ type: 'translation', content })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');

    // 保存录音记录到数据库
    try {
      await recordingManager.createRecordingRecord({
        text,
        keywords,
        mindmap: mindmapText,
        translation: translationText,
        targetLanguage,
        duration: undefined, // 可以从前端传入录音时长
      });
      console.log('录音记录已保存到数据库');
    } catch (dbError) {
      console.error('保存录音记录失败:', dbError);
    }

    res.end();
  } catch (error) {
    console.error('处理会议记录失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: '处理失败' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

export default router;
