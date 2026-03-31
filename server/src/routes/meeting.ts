import express from 'express';
import multer from 'multer';
import {
  ASRClient,
  LLMClient,
  Config,
  HeaderUtils,
  S3Storage,
} from 'coze-coding-dev-sdk';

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

router.post('/process', upload.single('file'), async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

  if (!req.file) {
    res.status(400).json({ error: '请上传音频文件' });
    return;
  }

  try {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');

    const { buffer, originalname, mimetype } = req.file;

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

    const text = asrResult.text;

    res.write(`data: ${JSON.stringify({ type: 'text', content: text })}\n\n`);

    const llmClient = new LLMClient(config, customHeaders);

    const keywordsMessages = [
      {
        role: 'system' as const,
        content:
          '你是一个关键词提取助手。请从以下会议记录中提取5-8个最重要的关键词，用JSON数组格式返回，格式如["关键词1", "关键词2", "关键词3"]',
      },
      { role: 'user' as const, content: text },
    ];

    const keywordsStream = llmClient.stream(keywordsMessages, {
      model: 'doubao-seed-1-8-251228',
      temperature: 0.3,
    });

    let keywordsText = '';
    for await (const chunk of keywordsStream) {
      if (chunk.content) {
        keywordsText += chunk.content.toString();
      }
    }

    try {
      const keywords = JSON.parse(keywordsText);
      res.write(`data: ${JSON.stringify({ type: 'keywords', content: keywords })}\n\n`);
    } catch (e) {
      res.write(
        `data: ${JSON.stringify({ type: 'keywords', content: ['会议', '记录'] })}\n\n`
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

    const translationMessages = [
      {
        role: 'system' as const,
        content: '你是一个翻译助手。请将以下中文会议记录翻译成英文。',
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
    res.end();
  } catch (error) {
    console.error('处理会议记录失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: '处理失败' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

export default router;
