# Meeting Recording App - Python Backend

基于 FastAPI 的会议录音应用后端服务

## 技术栈

- **Web框架**: FastAPI
- **数据库**: SQLite (SQLAlchemy ORM)
- **AI服务**: 阿里云千问 (Qwen/DashScope)
- **认证**: JWT (PyJWT)
- **密码加密**: bcrypt

## 安装

```bash
# 创建虚拟环境
python -m venv venv

# 激活虚拟环境
# Windows
venv\Scripts\activate
# Linux/Mac
source venv/bin/activate

# 安装依赖
pip install -r requirements.txt
```

## 配置

创建 `.env` 文件（或复制 `.env.example`）：

```env
PORT=9091
DATABASE_PATH=./data/meeting.db
JWT_SECRET=your-secret-key-change-in-production

# 阿里云千问API (必需)
DASHSCOPE_API_KEY=sk-your-api-key

# 模型配置 (可选)
QWEN_TEXT_MODEL=qwen-plus
QWEN_VISION_MODEL=qwen-vl-plus

EXPO_PUBLIC_BACKEND_BASE_URL=http://localhost:9091
```

### 获取阿里云API Key

1. 访问 [阿里云DashScope控制台](https://dashscope.console.aliyun.com/)
2. 开通服务并获取API Key
3. 将API Key填入 `DASHSCOPE_API_KEY`

## 运行

```bash
# 开发模式
uvicorn main:app --reload --port 9091

# 或
python main.py
```

## API文档

启动服务后访问：
- Swagger UI: http://localhost:9091/docs
- ReDoc: http://localhost:9091/redoc

## 主要功能

1. **用户认证** - 注册/登录 (JWT)
2. **录音功能** - 录制音频并识别
3. **关键词提取** - AI分析提取关键词
4. **思维导图** - AI生成Markdown格式导图
5. **翻译** - 支持12种语言翻译
6. **图像识别** - OCR + 搜题/翻译
7. **记录管理** - 查看/删除历史记录

## 支持的语言

| 语言代码 | 语言名称 |
|---------|---------|
| zh-CN | 中文 |
| en-US | 英语 |
| ja-JP | 日语 |
| ko-KR | 韩语 |
| es-ES | 西班牙语 |
| fr-FR | 法语 |
| de-DE | 德语 |
| it-IT | 意大利语 |
| ru-RU | 俄语 |
| pt-BR | 葡萄牙语 |
| ar-SA | 阿拉伯语 |
| hi-IN | 印地语 |
