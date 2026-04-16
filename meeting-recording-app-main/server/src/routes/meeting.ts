import express from 'express';
import multer from 'multer';
import {
  ASRClient,
  LLMClient,
  Config,
  HeaderUtils,
} from 'coze-coding-dev-sdk';
import * as recordingManager from '../managers/recordingManager';
import * as path from 'path';
import * as fs from 'fs';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const config = new Config();
const asrClient = new ASRClient(config);

// 创建上传目录
const uploadDir = path.join(process.cwd(), 'uploads');
const segmentsDir = path.join(uploadDir, 'segments');
if (!fs.existsSync(segmentsDir)) {
  fs.mkdirSync(segmentsDir, { recursive: true });
}

// 保存文件到本地并返回访问 URL
const saveFileToLocal = (buffer: Buffer, filename: string): string => {
  const filePath = path.join(uploadDir, filename);
  fs.writeFileSync(filePath, buffer);
  // 返回可访问的 URL
  return `${process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091'}/uploads/${filename}`;
};

// 实时音频片段识别端点
router.post('/segment', upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: '请上传音频文件' });
    return;
  }

  try {
    const { buffer, originalname } = req.file;

    // 保存音频片段到本地
    const filename = `segment_${Date.now()}_${originalname}`;
    const audioUrl = saveFileToLocal(buffer, filename);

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

// 完整处理接口：转文字、提取关键词、翻译（SSE 流式响应）
router.post('/process', upload.single('file'), async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

  if (!req.file) {
    res.status(400).json({ error: '请上传音频文件' });
    return;
  }

  const targetLanguage = req.body.targetLanguage || 'en-US';
  const fullText = req.body.fullText || '';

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
      const { buffer, originalname } = req.file!;
      const filename = `meeting_${Date.now()}_${originalname}`;
      const audioUrl = saveFileToLocal(buffer, filename);

      const asrResult = await asrClient.recognize({
        uid: 'user123',
        url: audioUrl,
      });

      text = asrResult.text;
    }

    res.write(`data: ${JSON.stringify({ type: 'text', content: text })}\n\n`);

    const llmClient = new LLMClient(config, customHeaders);

    // 提取关键词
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
    } catch (e) {
      keywords = ['会议', '记录'];
    }
    res.write(`data: ${JSON.stringify({ type: 'keywords', content: keywords })}\n\n`);

    // 生成思维导图
    const mindmapMessages = [
      {
        role: 'system' as const,
        content: '你是一个思维导图生成助手。请将以下会议记录整理成思维导图格式，使用Markdown的缩进列表表示层级关系。',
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

    // 翻译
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
        keywords: keywords ? JSON.stringify(keywords) : '',
        mindmap: mindmapText,
        translation: translationText,
        targetLanguage,
        duration: undefined,
        audioUrl: '',
        fileKey: '',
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

// 转文字接口
router.post('/transcribe', async (req, res) => {
  if (!req.body.audioUrl) {
    res.status(400).json({ error: '请提供音频URL' });
    return;
  }

  try {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');

    const { audioUrl } = req.body;

    // 进行 ASR 识别
    const asrResult = await asrClient.recognize({
      uid: 'user123',
      url: audioUrl,
    });

    res.write(`data: ${JSON.stringify({ type: 'text', content: asrResult.text })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('转文字失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: '转文字失败' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// 翻译接口
router.post('/translate', async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

  if (!req.body.text || !req.body.targetLanguage) {
    res.status(400).json({ error: '请提供文本和目标语言' });
    return;
  }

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

    const { text, targetLanguage } = req.body;
    const llmClient = new LLMClient(config, customHeaders);

    const targetLangName = languageNames[targetLanguage] || '英文';
    const messages = [
      {
        role: 'system' as const,
        content: `你是一个翻译助手。请将以下文本翻译成${targetLangName}。系统会自动识别源语言。`,
      },
      { role: 'user' as const, content: text },
    ];

    const stream = llmClient.stream(messages, {
      model: 'doubao-seed-1-8-251228',
      temperature: 0.3,
    });

    for await (const chunk of stream) {
      if (chunk.content) {
        const content = chunk.content.toString();
        res.write(`data: ${JSON.stringify({ type: 'translation', content })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('翻译失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: '翻译失败' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// 提取关键词接口
router.post('/keywords', async (req, res) => {
  const customHeaders = HeaderUtils.extractForwardHeaders(
    req.headers as Record<string, string>
  );

  if (!req.body.text) {
    res.status(400).json({ error: '请提供文本' });
    return;
  }

  try {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');

    const { text } = req.body;
    const llmClient = new LLMClient(config, customHeaders);

    const messages = [
      {
        role: 'system' as const,
        content: '你是一个关键词提取助手。请从以下文本中提取5-8个最重要的关键词，用JSON数组格式返回，格式如["关键词1", "关键词2", "关键词3"]',
      },
      { role: 'user' as const, content: text },
    ];

    const stream = llmClient.stream(messages, {
      model: 'doubao-seed-1-8-251228',
      temperature: 0.3,
    });

    let keywordsText = '';
    for await (const chunk of stream) {
      if (chunk.content) {
        keywordsText += chunk.content.toString();
      }
    }

    let keywords: string[] = [];
    try {
      keywords = JSON.parse(keywordsText);
    } catch (e) {
      keywords = ['记录', '要点'];
    }

    res.write(`data: ${JSON.stringify({ type: 'keywords', content: keywords })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('提取关键词失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: '提取关键词失败' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

// 更新录音记录接口
router.put('/update/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      text,
      keywords,
      mindmap,
      translation,
      targetLanguage,
    } = req.body;

    // 更新录音记录
    await recordingManager.updateRecordingRecord(Number(id), {
      text,
      keywords,
      mindmap,
      translation,
      targetLanguage,
    });

    res.json({
      success: true,
      message: '录音记录已更新',
    });
  } catch (error) {
    console.error('更新录音记录失败:', error);
    res.status(500).json({
      error: '更新录音记录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

export default router;
