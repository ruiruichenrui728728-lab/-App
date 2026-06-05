"""
阿里云百炼 API 集成
"""
import os
import json
import httpx
from typing import AsyncGenerator
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()

# 读取配置文件
def load_api_config():
    config_path = Path(__file__).parent / "config.json"
    if config_path.exists():
        try:
            with open(config_path, "r", encoding="utf-8") as f:
                return json.load(f)
        except:
            pass
    return {}

config = load_api_config()

# 优先从配置文件读取，否则从环境变量
API_KEY = config.get("dashscope_api_key") or os.getenv("DASHSCOPE_API_KEY", "")
MODEL = config.get("dashscope_model") or os.getenv("DASHSCOPE_MODEL", "qwen-plus")


class DashScopeClient:
    def __init__(self, api_key: str = None):
        self.api_key = api_key or API_KEY
        self.base_url = "https://dashscope.aliyuncs.com/compatible-mode/v1"

    async def chat(self, messages: list, model: str = MODEL, temperature: float = 0.3, stream: bool = True, retry_count: int = 3) -> AsyncGenerator[str, None]:
        if not self.api_key:
            yield "错误: 未配置API Key，请在设置页面配置"
            return
        
        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        payload = {"model": model, "messages": messages, "temperature": temperature, "stream": stream}
        for attempt in range(retry_count):
            try:
                async with httpx.AsyncClient(timeout=120.0) as client:
                    async with client.stream("POST", f"{self.base_url}/chat/completions", headers=headers, json=payload) as response:
                        if response.status_code != 200:
                            if response.status_code == 429 and attempt < retry_count - 1:
                                import asyncio
                                await asyncio.sleep(2 ** attempt)
                                continue
                            raise Exception(f"API error: {response.status_code}")
                        async for line in response.aiter_lines():
                            if line.startswith("data: "):
                                data = line[6:]
                                if data == "[DONE]":
                                    break
                                try:
                                    chunk = json.loads(data)
                                    choices = chunk.get("choices", [])
                                    if choices:
                                        c = choices[0].get("delta", {}).get("content", "")
                                        if c:
                                            yield c
                                except:
                                    continue
                        return
            except Exception as e:
                print(f"API failed (attempt {attempt + 1}): {e}")
                if attempt < retry_count - 1:
                    import asyncio
                    await asyncio.sleep(1)
                    continue
                raise


dashscope = DashScopeClient()


async def extract_keywords(text: str) -> AsyncGenerator[str, None]:
    prompt = "请从以下文本提取5-10个关键词，用逗号分隔，只返回关键词：\n\n" + text
    msg = [{"role": "user", "content": prompt}]
    async for chunk in dashscope.chat(msg):
        yield chunk


async def translate_text(text: str, target_lang: str = "中文") -> AsyncGenerator[str, None]:
    prompt = f"请将以下文本翻译成{target_lang}，只返回翻译结果：\n\n" + text
    msg = [{"role": "user", "content": prompt}]
    async for chunk in dashscope.chat(msg):
        yield chunk


async def generate_mindmap(text: str) -> AsyncGenerator[str, None]:
    prompt = "请为以下内容生成思维导图（Markdown格式）：\n\n" + text
    msg = [{"role": "user", "content": prompt}]
    async for chunk in dashscope.chat(msg):
        yield chunk


async def transcribe_audio(audio_url: str) -> AsyncGenerator[str, None]:
    yield "音频转文字功能需要接入阿里云语音识别API。"
