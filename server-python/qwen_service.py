"""
阿里云千问(Qwen) AI 服务
支持文本对话、语音识别、图像识别等功能
"""
import os
import json
from typing import AsyncGenerator, Optional, List, Union, Dict, Any
import httpx
from config import get_settings

settings = get_settings()


def _get_dynamic_api_config() -> dict:
    """获取动态 API 配置（用户保存的优先，回退到 .env）"""
    try:
        from routes.config import get_dynamic_api_config
        return get_dynamic_api_config()
    except ImportError:
        return {
            "dashscope_api_key": settings.DASHSCOPE_API_KEY,
            "dashscope_model": settings.QWEN_TEXT_MODEL or "qwen-plus",
        }


class QwenService:
    """千问 AI 服务封装"""
    
    def __init__(self):
        self.base_url = "https://dashscope.aliyuncs.com/api/v1"
        self.vision_model = settings.QWEN_VISION_MODEL
    
    @property
    def api_key(self) -> str:
        """动态获取 API Key（支持运行时配置更改）"""
        return _get_dynamic_api_config().get("dashscope_api_key", "")
    
    @property
    def text_model(self) -> str:
        """动态获取文本模型名"""
        return _get_dynamic_api_config().get("dashscope_model", "qwen-plus")
    
    def _get_headers(self) -> dict:
        """获取请求头"""
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
    
    async def chat(
        self, 
        messages: Union[str, List[Dict[str, str]]], 
        temperature: float = 0.3,
        stream: bool = False
    ) -> Union[str, AsyncGenerator[str, None]]:
        """
        通用对话接口
        
        Args:
            messages: 消息列表 [{"role": "user", "content": "..."}] 或直接传入字符串（自动转为 user 消息）
            temperature: 温度参数 (0-1)
            stream: 是否流式返回
        
        Returns:
            非流式: 返回完整响应字符串
            流式: 返回异步生成器
        """
        # 兼容字符串参数：自动转为 user 消息
        if isinstance(messages, str):
            messages = [{"role": "user", "content": messages}]
        
        if not self.api_key:
            if stream:
                async def error_gen():
                    yield "AI功能需要配置DashScope API Key"
                return error_gen()
            return "AI功能需要配置DashScope API Key"
        
        url = f"{self.base_url}/services/aigc/text-generation/generation"
        
        payload = {
            "model": self.text_model,
            "input": {"messages": messages},
            "parameters": {
                "temperature": temperature,
                "stream": stream,
                "result_format": "message",
            }
        }
        
        if stream:
            return self._stream_chat(url, payload)
        else:
            return await self._non_stream_chat(url, payload)
    
    async def _non_stream_chat(self, url: str, payload: dict) -> str:
        """非流式对话"""
        try:
            async with httpx.AsyncClient(timeout=180.0) as client:
                response = await client.post(url, headers=self._get_headers(), json=payload)
                result = response.json()
                
                if response.status_code == 200:
                    # 千问API v1 响应格式
                    output = result.get("output", {})
                    if isinstance(output, dict):
                        # 尝试从 choices 获取内容
                        choices = output.get("choices")
                        if choices and isinstance(choices, list) and len(choices) > 0:
                            return choices[0].get("message", {}).get("content", str(output))
                        # 尝试直接获取 text
                        return output.get("text", str(output))
                    return str(output)
                else:
                    error_msg = result.get("error", {}).get("message", "未知错误")
                    return f"请求失败: {error_msg}"
        except Exception as e:
            return f"对话错误: {str(e)}"
    
    async def _stream_chat(self, url: str, payload: dict) -> AsyncGenerator[str, None]:
        """流式对话"""
        try:
            async with httpx.AsyncClient(timeout=180.0) as client:
                async with client.stream("POST", url, headers=self._get_headers(), json=payload) as response:
                    async for line in response.aiter_lines():
                        if line.strip():
                            if line.startswith("data:"):
                                data_str = line[5:].strip()
                                if data_str:
                                    try:
                                        data = json.loads(data_str)
                                        output = data.get("output", {})
                                        if isinstance(output, dict):
                                            choices = output.get("choices")
                                            if choices and isinstance(choices, list) and len(choices) > 0:
                                                content = choices[0].get("message", {}).get("content", "")
                                                if content:
                                                    yield content
                                            else:
                                                content = output.get("text", "")
                                                if content:
                                                    yield content
                                    except json.JSONDecodeError:
                                        continue
                            elif line.startswith("event:"):
                                event_type = line[6:].strip()
                                if event_type == "done":
                                    break
        except Exception as e:
            yield f"流式对话错误: {str(e)}"
    
    async def recognize_audio(self, audio_url: str) -> str:
        """
        语音识别 (ASR)
        使用通义听悟API或语音识别服务
        
        注意: 千问本身不支持音频识别，需要使用阿里云语音服务
        这里提供一个占位实现
        """
        if not self.api_key:
            return "语音识别功能需要配置DashScope API Key"
        
        # 阿里云语音识别需要使用独立服务
        # 这里可以集成阿里云语音识别服务
        # 推荐使用: 智能语音交互服务 (speech.aliyun.com)
        
        return "语音识别功能需要集成阿里云语音服务，请配置语音识别API"
    
    async def extract_keywords(self, text: str) -> list:
        """提取关键词"""
        if not self.api_key:
            return ["关键词提取需要配置DashScope API Key"]
        
        messages = [
            {
                "role": "system",
                "content": '你是一个关键词提取助手。请从以下会议记录中提取5-8个最重要的关键词，用JSON数组格式返回，只返回JSON数组，不要其他内容。格式如：["关键词1", "关键词2", "关键词3"]'
            },
            {
                "role": "user",
                "content": text
            }
        ]
        
        result = await self.chat(messages, temperature=0.3)
        
        # 尝试解析JSON
        try:
            start = result.find('[')
            end = result.rfind(']') + 1
            if start != -1 and end != 0:
                keywords = json.loads(result[start:end])
                if isinstance(keywords, list):
                    return keywords
        except (json.JSONDecodeError, ValueError):
            pass
        
        return ["会议", "记录"]
    
    async def generate_mindmap(self, text: str) -> AsyncGenerator[str, None]:
        """生成思维导图"""
        if not self.api_key:
            yield "思维导图生成需要配置DashScope API Key"
            return
        
        messages = [
            {
                "role": "system",
                "content": "你是一个思维导图生成助手。请将以下会议记录整理成思维导图格式，使用Markdown的缩进列表表示层级关系。只输出思维导图内容，不要其他解释。"
            },
            {
                "role": "user",
                "content": text
            }
        ]
        
        async for chunk in self.chat(messages, temperature=0.5, stream=True):
            yield chunk
    
    async def translate(self, text: str, target_lang: str) -> AsyncGenerator[str, None]:
        """翻译"""
        if not self.api_key:
            yield "翻译功能需要配置DashScope API Key"
            return
        
        messages = [
            {
                "role": "system",
                "content": f"你是一个翻译助手。请将以下文本翻译成{target_lang}。系统会自动识别源语言。只输出翻译结果，不要其他解释。"
            },
            {
                "role": "user",
                "content": text
            }
        ]
        
        async for chunk in self.chat(messages, temperature=0.3, stream=True):
            yield chunk
    
    async def image_recognize(
        self, 
        image_data: str, 
        mode: str = "search", 
        target_lang: str = "英文"
    ) -> dict:
        """图像识别 (OCR + 搜题/翻译)"""
        if not self.api_key:
            return {
                "ocr_text": "请先配置 DASHSCOPE_API_KEY 才能使用图像识别功能",
                "search_answer": None,
                "translation": None
            }
        
        # 使用千问视觉模型进行OCR
        ocr_messages = [
            {
                "role": "user",
                "content": [
                    {
                        "text": "请识别图片中的所有文字内容，只返回文字，不要任何解释或格式。"
                    },
                    {
                        "image": image_data
                    }
                ]
            }
        ]
        
        url = f"{self.base_url}/services/aigc/multimodal-generation/generation"
        payload = {
            "model": self.vision_model,
            "input": {"messages": ocr_messages},
            "parameters": {"result_format": "message"}
        }
        
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(url, headers=self._get_headers(), json=payload)
                result = response.json()
                
                if response.status_code == 200:
                    output = result.get("output", {})
                    if isinstance(output, dict):
                        ocr_text = output.get("text", "")
                    else:
                        ocr_text = str(output)
                else:
                    ocr_text = f"OCR识别失败: {result.get('error', {}).get('message', '未知错误')}"
        except Exception as e:
            ocr_text = f"OCR识别错误: {str(e)}"
        
        search_answer = None
        translation = None
        
        if mode == "search" and ocr_text:
            # 搜题模式
            search_messages = [
                {
                    "role": "system",
                    "content": "你是一个搜题助手。请根据图片中的题目内容，给出详细的解答步骤和最终答案。"
                },
                {
                    "role": "user",
                    "content": f"题目内容：{ocr_text}"
                }
            ]
            search_answer = await self.chat(search_messages, temperature=0.3)
        
        elif mode == "translate" and ocr_text:
            # 翻译模式
            translate_messages = [
                {
                    "role": "system",
                    "content": f"你是一个翻译助手。请将以下文本翻译成{target_lang}。"
                },
                {
                    "role": "user",
                    "content": ocr_text
                }
            ]
            translation = await self.chat(translate_messages, temperature=0.3)

        elif mode == "generate" and ocr_text:
            # 生成题目模式 - 只输出题目，不含答案
            generate_system_prompt = """你是一个出题助手。请根据以下学习材料，生成5道练习题。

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
[题目内容]"""

            generate_messages = [
                {
                    "role": "system",
                    "content": generate_system_prompt
                },
                {
                    "role": "user",
                    "content": ocr_text
                }
            ]
            search_answer = await self.chat(generate_messages, temperature=0.7)
        
        return {
            "ocr_text": ocr_text,
            "search_answer": search_answer,
            "translation": translation
        }

    async def generate_answer(self, question: str, question_type: str, material: str) -> str:
        """生成题目答案"""
        if not self.api_key:
            return "生成答案需要配置DashScope API Key"
        
        answer_system_prompt = """你是一个答题助手。根据给定的学习材料和题目类型，给出准确的答案和详细的解析。

要求：
1. 答案要准确、简洁
2. 解析要详细，帮助理解
3. 直接输出答案和解析，不要任何前缀
4. 使用 Markdown 格式"""
        
        messages = [
            {
                "role": "system",
                "content": answer_system_prompt
            },
            {
                "role": "user",
                "content": f"学习材料：\n{material}\n\n题目类型：{question_type}\n题目：{question}"
            }
        ]
        
        return await self.chat(messages, temperature=0.3)

    async def generate_questions(self, material: str) -> str:
        """生成练习题"""
        if not self.api_key:
            return "生成题目需要配置DashScope API Key"
        
        generate_system_prompt = """你是一个出题助手。请根据以下学习材料，生成5道练习题。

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
[题目内容]"""
        
        messages = [
            {
                "role": "system",
                "content": generate_system_prompt
            },
            {
                "role": "user",
                "content": material
            }
        ]
        
        return await self.chat(messages, temperature=0.7)
