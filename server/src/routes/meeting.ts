import express from 'express';
import multer from 'multer';
import * as recordingManager from '../managers/recordingManager';
import * as path from 'path';
import * as fs from 'fs';
import * as https from 'https';
import * as http from 'http';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// MIME 类型到扩展名的映射
const mimeToExt: Record<string, string> = {
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'audio/x-m4a': 'm4a',
  'audio/mp3': 'mp3',
};

// 根据 MIME 类型获取扩展名，默认 m4a
function getExtensionFromMime(mimeType?: string): string {
  if (mimeType && mimeToExt[mimeType]) {
    return mimeToExt[mimeType];
  }
  return 'm4a';
}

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

// 使用阿里云百炼 API 进行语音转文字 (Qwen3.5-Omni)
async function speechToText(filePath: string): Promise<string> {
  const config = readConfig();
  const apiKey = config.dashscope_api_key;
  
  if (!apiKey) {
    throw new Error('API Key未配置');
  }

  console.log('[ASR] 读取音频文件:', filePath);
  const audioBuffer = fs.readFileSync(filePath);
  const base64Audio = audioBuffer.toString('base64');

  // 获取文件扩展名
  const ext = path.extname(filePath).toLowerCase();
  const formatMap: Record<string, string> = {
    '.mp3': 'mp3',
    '.m4a': 'm4a',
    '.wav': 'wav',
    '.aac': 'aac',
    '.ogg': 'ogg',
    '.flac': 'flac',
  };
  const audioFormat = formatMap[ext] || 'm4a';

  console.log('[ASR] 发送语音转文字请求，模型: qwen3.5-omni-plus');

  // 使用 Qwen3.5-Omni API（OpenAI 兼容格式）
  const requestBody = JSON.stringify({
    model: 'qwen3.5-omni-plus',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'input_audio',
            input_audio: {
              data: `data:;base64,${base64Audio}`,
              format: audioFormat,
            },
          },
          {
            type: 'text',
            text: '请将这段音频完整转写为文字，不需要回复其他内容，直接输出转写文本。',
          },
        ],
      },
    ],
    stream: true,
    stream_options: { include_usage: true },
    modalities: ['text'],
  });

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'dashscope.aliyuncs.com',
      port: 443,
      path: '/compatible-mode/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log('[ASR] 响应状态:', res.statusCode);
        
        // 解析流式响应
        const lines = data.split('\n');
        let fullText = '';
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const jsonStr = line.slice(6);
            if (jsonStr === '[DONE]') continue;
            try {
              const chunk = JSON.parse(jsonStr);
              if (chunk.choices?.[0]?.delta?.content) {
                fullText += chunk.choices[0].delta.content;
              }
            } catch (e) {
              // 忽略解析错误
            }
          }
        }
        
        console.log('[ASR] 转写结果:', fullText.substring(0, 100));
        
        if (fullText) {
          resolve(fullText);
        } else {
          console.log('[ASR] 原始响应:', data.substring(0, 500));
          reject(new Error('未能从响应中提取文本'));
        }
      });
    });

    req.on('error', (e) => {
      console.error('[ASR] 请求错误:', e);
      reject(e);
    });

    req.write(requestBody);
    req.end();
  });
}

// 阿里云百炼 API 流式调用
async function* streamDashScope(messages: any[], model?: string, temperature: number = 0.7): AsyncGenerator<string> {
  const config = readConfig();
  const apiKey = config.dashscope_api_key;
  const modelName = model || config.dashscope_model || 'qwen-plus';
  
  console.log('[DashScope] 开始调用 API，模型:', modelName);
  
  if (!apiKey) {
    console.error('[DashScope] API Key 未配置!');
    throw new Error('API Key未配置，请在设置页面配置阿里云百炼 API Key');
  }

  console.log('[DashScope] 发送请求到阿里云...');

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
      stream: true,
    }),
  });

  console.log('[DashScope] 响应状态:', response.status);

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[DashScope] API 调用失败:', errorText);
    throw new Error(`API调用失败: ${response.status} ${errorText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('无法读取响应流');

  const decoder = new TextDecoder();
  let buffer = '';
  let chunkCount = 0;

  console.log('[DashScope] 开始读取流...');

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') {
          console.log('[DashScope] 流结束，总 chunk 数:', chunkCount);
          return;
        }
        try {
          const parsed = JSON.parse(data);
          console.log('[DashScope] 收到 chunk:', JSON.stringify(parsed).substring(0, 100));
          if (parsed.choices?.[0]?.delta?.content) {
            chunkCount++;
            yield parsed.choices[0].delta.content;
          }
        } catch (e) {
          // 忽略解析错误
        }
      }
    }
  }
}

// 创建上传目录
const uploadDir = path.join(process.cwd(), 'uploads');
const segmentsDir = path.join(uploadDir, 'segments');
if (!fs.existsSync(segmentsDir)) {
  fs.mkdirSync(segmentsDir, { recursive: true });
}

// 保存文件到本地
const saveFileToLocal = (buffer: Buffer, filename: string): string => {
  const filePath = path.join(uploadDir, filename);
  fs.writeFileSync(filePath, buffer);
  return filePath;
};

// 实时音频片段识别端点
router.post('/segment', upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: '请上传音频文件' });
    return;
  }

  try {
    const { buffer, mimetype } = req.file;
    const ext = getExtensionFromMime(mimetype);

    // 保存音频片段到本地
    const filename = `segment_${Date.now()}.${ext}`;
    const filePath = saveFileToLocal(buffer, filename);

    // 使用阿里云百炼进行语音转文字
    const text = await speechToText(filePath);

    // 返回识别结果
    res.json({
      success: true,
      text: text,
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
    let savedFileKey = '';

    // 如果有预识别的文本（Web Speech API 实时转写），直接使用
    if (fullText && fullText.trim().length > 0) {
      text = fullText;
      console.log('[Process] 使用实时转写文本:', text.substring(0, 50));
      // 实时转写模式下也需要保存录音文件
      if (req.file) {
        const { buffer, mimetype } = req.file;
        const ext = getExtensionFromMime(mimetype);
        savedFileKey = `meeting_${Date.now()}.${ext}`;
        saveFileToLocal(buffer, savedFileKey);
        console.log('[Process] 录音文件已保存 (实时转写模式):', savedFileKey);
      }
    } else {
      // 使用 Qwen3.5-Omni 进行语音转文字
      const { buffer, mimetype } = req.file!;
      const ext = getExtensionFromMime(mimetype);
      savedFileKey = `meeting_${Date.now()}.${ext}`;
      const filePath = saveFileToLocal(buffer, savedFileKey);

      console.log('[Process] 开始语音转文字...');
      try {
        text = await speechToText(filePath);
        console.log('[Process] 语音转文字完成:', text.substring(0, 100));
      } catch (asrError) {
        console.error('[Process] ASR失败:', asrError);
        text = '';
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'text', content: text })}\n\n`);

    // 提取关键词 - 只发送最终结果
    const keywordsMessages = [
      {
        role: 'system',
        content: '你是一个关键词提取助手。请从以下会议记录中提取5-8个最重要的关键词，用JSON数组格式返回，格式如["关键词1", "关键词2", "关键词3"]',
      },
      { role: 'user', content: text },
    ];

    let keywords: string[] = [];
    let keywordsText = '';
    try {
      for await (const chunk of streamDashScope(keywordsMessages, undefined, 0.3)) {
        keywordsText += chunk;
      }
      try {
        const parsed = JSON.parse(keywordsText);
        if (Array.isArray(parsed)) {
          keywords = parsed;
        } else {
          keywords = ['会议', '记录'];
        }
      } catch (e) {
        console.error('解析关键词失败:', e, '原始文本:', keywordsText);
        keywords = ['会议', '记录'];
      }
    } catch (err) {
      console.error('关键词提取失败:', err);
      keywords = ['会议', '记录'];
    }
    res.write(`data: ${JSON.stringify({ type: 'keywords', content: keywords })}\n\n`);

    // 生成思维导图 - 优化提示词，去除无效话术
    const mindmapMessages = [
      {
        role: 'system',
        content: `你是一个思维导图生成助手。请直接将以下会议记录整理成思维导图。

要求：
1. 只输出思维导图内容，不要任何开场白（如"以下"、"下面是"等）
2. 不要任何总结性语句（如"以上就是"、"总之"等）
3. 不要说"请看"或"如上所示"等指代词
4. 使用Markdown的缩进列表表示层级关系
5. 一级标题作为中心主题，后续层级递进展开
6. 直接输出内容，不要有任何前缀说明

格式示例：
会议主题
  主要方面1
    要点1.1
    要点1.2
  主要方面2
    要点2.1
    要点2.2`,
      },
      { role: 'user', content: text },
    ];

    let mindmapText = '';
    try {
      for await (const chunk of streamDashScope(mindmapMessages, undefined, 0.5)) {
        mindmapText += chunk;
        res.write(`data: ${JSON.stringify({ type: 'mindmap', content: chunk })}\n\n`);
      }
    } catch (err) {
      console.error('思维导图生成失败:', err);
      res.write(`data: ${JSON.stringify({ type: 'error', message: `思维导图生成失败: ${err}` })}\n\n`);
    }

    // 翻译
    const targetLangName = languageNames[targetLanguage] || '英文';
    const translationMessages = [
      {
        role: 'system',
        content: `你是一个翻译助手。请将以下会议记录翻译成${targetLangName}。系统会自动识别源语言。`,
      },
      { role: 'user', content: text },
    ];

    let translationText = '';
    try {
      for await (const chunk of streamDashScope(translationMessages, undefined, 0.3)) {
        translationText += chunk;
        res.write(`data: ${JSON.stringify({ type: 'translation', content: chunk })}\n\n`);
      }
    } catch (err) {
      console.error('翻译失败:', err);
      res.write(`data: ${JSON.stringify({ type: 'error', message: `翻译失败: ${err}` })}\n\n`);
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
        audioUrl: savedFileKey ? `/uploads/${savedFileKey}` : '',
        fileKey: savedFileKey,
      });
      console.log('录音记录已保存到数据库, fileKey:', savedFileKey);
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

    const targetLangName = languageNames[targetLanguage] || '英文';
    const messages = [
      {
        role: 'system',
        content: `你是一个翻译助手。请将以下文本翻译成${targetLangName}。系统会自动识别源语言。`,
      },
      { role: 'user', content: text },
    ];

    for await (const chunk of streamDashScope(messages, undefined, 0.3)) {
      res.write(`data: ${JSON.stringify({ type: 'translation', content: chunk })}\n\n`);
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
  if (!req.body.text) {
    res.status(400).json({ error: '请提供文本' });
    return;
  }

  try {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');

    const { text } = req.body;

    const messages = [
      {
        role: 'system',
        content: '你是一个关键词提取助手。请从以下文本中提取5-8个最重要的关键词，用JSON数组格式返回，格式如["关键词1", "关键词2", "关键词3"]',
      },
      { role: 'user', content: text },
    ];

    let keywordsText = '';
    for await (const chunk of streamDashScope(messages, undefined, 0.3)) {
      keywordsText += chunk;
      res.write(`data: ${JSON.stringify({ type: 'keywords', content: chunk })}\n\n`);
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

// 对话接口 - 基于录音内容进行问答
router.post('/chat/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { question, history } = req.body;

    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: '请提供问题' });
      return;
    }

    // 获取录音记录
    const record = await recordingManager.getRecordingRecordById(Number(id));
    if (!record) {
      res.status(404).json({ error: '录音记录不存在' });
      return;
    }

    const config = readConfig();
    const apiKey = config.dashscope_api_key;
    const model = config.dashscope_model || 'qwen-plus';

    if (!apiKey) {
      res.status(500).json({ error: 'API Key未配置' });
      return;
    }

    // 构建对话上下文
    const recordText = record.text || '（暂无录音文本）';
    const systemPrompt = `你是一个智能助手，基于以下录音文稿回答用户的问题。

录音文稿：
${recordText}

请根据录音内容回答用户的问题。如果录音中没有相关信息，请明确告知用户。
只回答与录音内容相关的问题，不要编造信息。`;

    // 构建消息历史
    const messages: { role: string; content: string }[] = [
      { role: 'system', content: systemPrompt },
    ];

    // 添加对话历史（如果有）
    if (history && Array.isArray(history) && history.length > 0) {
      history.forEach((h: { role: string; content: string }) => {
        if (h.role === 'user' || h.role === 'assistant') {
          messages.push(h);
        }
      });
    }

    // 添加当前问题
    messages.push({ role: 'user', content: question });

    // 调用百炼 API
    const response = await fetch(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
      console.error('百炼 API 调用失败:', errorText);
      res.status(500).json({ error: `API调用失败: ${response.status}` });
      return;
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content || '';

    res.json({
      success: true,
      answer: answer,
    });
  } catch (error) {
    console.error('对话失败:', error);
    res.status(500).json({ error: '对话失败，请重试' });
  }
});

// 通用对话接口 - 传入文本进行问答
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { text, question, history } = req.body;

    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: '请提供问题' });
      return;
    }

    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: '请提供文本内容' });
      return;
    }

    const config = readConfig();
    const apiKey = config.dashscope_api_key;
    const model = config.dashscope_model || 'qwen-plus';

    if (!apiKey) {
      res.status(500).json({ error: 'API Key未配置' });
      return;
    }

    // 构建对话上下文
    const systemPrompt = `你是一个智能助手，基于以下内容回答用户的问题。

内容：
${text}

请根据内容回答用户的问题。如果内容中没有相关信息，请明确告知用户。
只回答与内容相关的问题，不要编造信息。`;

    // 构建消息历史
    const messages: { role: string; content: string }[] = [
      { role: 'system', content: systemPrompt },
    ];

    // 添加对话历史（如果有）
    if (history && Array.isArray(history) && history.length > 0) {
      history.forEach((h: { role: string; content: string }) => {
        if (h.role === 'user' || h.role === 'assistant') {
          messages.push(h);
        }
      });
    }

    // 添加当前问题
    messages.push({ role: 'user', content: question });

    // 调用百炼 API
    const response = await fetch(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
      console.error('百炼 API 调用失败:', errorText);
      res.status(500).json({ error: `API调用失败: ${response.status}` });
      return;
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content || '';

    res.json({
      success: true,
      answer: answer,
    });
  } catch (error) {
    console.error('对话失败:', error);
    res.status(500).json({ error: '对话失败，请重试' });
  }
});

export default router;
