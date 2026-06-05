import express from 'express';
import * as fs from 'fs';
import * as path from 'path';
import * as recordingManager from '../managers/recordingManager';

const router = express.Router();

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

// 阿里云百炼 API 流式调用
async function* streamDashScope(messages: any[], model?: string, temperature: number = 0.7): AsyncGenerator<string> {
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
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API调用失败: ${response.status} ${errorText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('无法读取响应流');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') return;
        try {
          const parsed = JSON.parse(data);
          if (parsed.choices?.[0]?.delta?.content) {
            yield parsed.choices[0].delta.content;
          }
        } catch (e) {
          // 忽略解析错误
        }
      }
    }
  }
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

/**
 * 获取所有录音记录
 */
router.get('/', async (req, res) => {
  try {
    const records = await recordingManager.getAllRecordingRecords();
    res.json({ success: true, data: records });
  } catch (error) {
    console.error('获取录音记录失败:', error);
    res.status(500).json({
      success: false,
      error: '获取录音记录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

/**
 * 根据ID获取录音记录
 */
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的记录 ID' });
      return;
    }

    const record = await recordingManager.getRecordingRecordById(id);
    if (!record) {
      res.status(404).json({ success: false, error: '记录不存在' });
      return;
    }

    res.json({ success: true, data: record });
  } catch (error) {
    console.error('获取录音记录失败:', error);
    res.status(500).json({
      success: false,
      error: '获取录音记录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

/**
 * 创建录音记录
 */
router.post('/', async (req, res) => {
  try {
    const { text, keywords, mindmap, translation, targetLanguage, sourceLanguage, duration, audioUrl, fileKey } = req.body;

    if (!audioUrl) {
      res.status(400).json({
        success: false,
        error: '缺少 audioUrl 字段',
      });
      return;
    }

    const record = await recordingManager.createRecordingRecord({
      text: text || '',
      keywords: keywords || [],
      mindmap: mindmap || '',
      translation: translation || '',
      targetLanguage: targetLanguage || 'en-US',
      sourceLanguage,
      duration,
      audioUrl,
      fileKey,
    });

    res.json({ success: true, data: record });
  } catch (error) {
    console.error('创建录音记录失败:', error);
    res.status(500).json({
      success: false,
      error: '创建录音记录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

/**
 * 更新录音记录
 */
router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的记录 ID' });
      return;
    }

    const { text, keywords, mindmap, translation, targetLanguage } = req.body;

    const record = await recordingManager.updateRecordingRecord(id, {
      text,
      keywords,
      mindmap,
      translation,
      targetLanguage,
    });

    if (!record) {
      res.status(404).json({ success: false, error: '记录不存在' });
      return;
    }

    res.json({ success: true, data: record });
  } catch (error) {
    console.error('更新录音记录失败:', error);
    res.status(500).json({
      success: false,
      error: '更新录音记录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

/**
 * 删除录音记录
 */
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的记录 ID' });
      return;
    }

    await recordingManager.deleteRecordingRecord(id);

    res.json({ success: true, message: '记录已删除' });
  } catch (error) {
    console.error('删除录音记录失败:', error);
    res.status(500).json({
      success: false,
      error: '删除录音记录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

/**
 * 重新翻译录音记录
 */
router.post('/:id/translate', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的记录 ID' });
      return;
    }

    const { targetLanguage } = req.body;
    if (!targetLanguage) {
      res.status(400).json({ success: false, error: '缺少目标语言' });
      return;
    }

    // 获取原始记录
    const record = await recordingManager.getRecordingRecordById(id);
    if (!record) {
      res.status(404).json({ success: false, error: '记录不存在' });
      return;
    }

    // 使用阿里云百炼 API 翻译
    const targetLangName = languageNames[targetLanguage] || '英文';

    const translationMessages = [
      {
        role: 'system',
        content: `你是一个翻译助手。请将以下会议记录翻译成${targetLangName}。系统会自动识别源语言。`,
      },
      { role: 'user', content: record.text || '' },
    ];

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform, must-revalidate');
    res.setHeader('Connection', 'keep-alive');

    let translationText = '';
    for await (const chunk of streamDashScope(translationMessages, undefined, 0.3)) {
      translationText += chunk;
      res.write(`data: ${JSON.stringify({ type: 'translation', content: chunk })}\n\n`);
    }

    // 更新记录中的翻译
    await recordingManager.updateRecordingRecord(id, {
      translation: translationText,
      targetLanguage,
    });

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('重新翻译失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: '翻译失败' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

export default router;
