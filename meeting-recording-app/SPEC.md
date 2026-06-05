# 全链路学习流自动化 - 技术方案

## 1. 项目概述

### 1.1 目标
打造一个**全自动化**的 AI 驱动学习流：用户只需输入课堂笔记，系统自动完成：
- 知识提取与分析
- 复习计划生成（基于艾宾浩斯遗忘曲线）
- 错题记录与巩固
- 习惯打卡与提醒

### 1.2 核心流程
```
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐
│ 笔记输入 │ → │ AI 分析 │ → │ 生成计划 │ → │ 定时推送 │
│         │    │ 提取知识 │    │ 复习任务 │    │ 提醒复习 │
│         │    │ 关键点   │    │ 错题标记 │    │ 自动打卡 │
└─────────┘    └─────────┘    └─────────┘    └─────────┘
     ↑                                               │
     └──────── 打卡完成 → 解锁错题 → 进入下一轮循环 ──┘
```

---

## 2. 功能模块

### 2.1 模块列表

| 模块 | 功能 | 自动化程度 |
|-----|------|-----------|
| 笔记中心 | 语音/拍照/手动输入笔记 | 半自动 |
| AI 分析引擎 | 提取知识点、生成摘要、标记重点 | 全自动 |
| 复习计划器 | 基于遗忘曲线生成复习时间表 | 全自动 |
| 错题本 | 记录错题、智能归类、定期复习 | 半自动 |
| 习惯打卡 | 每日学习目标、自动打卡、连续激励 | 全自动 |
| 智能提醒 | 定时推送复习通知、学习统计 | 全自动 |

### 2.2 艾宾浩斯遗忘曲线复习节点
```
记忆保持率

100% ─ ● ─ ─ ─ ─ ─ ● ─ ─ ● ─ ─ ●
 │    │         │       │       │
 │    │         │       │       └── 30天后
 │    │         │       └── 15天后
 │    │         └── 7天后
 │    └── 1天后
 │
 └── 学习时刻 (第0天)
```

复习节点：1天 → 3天 → 7天 → 15天 → 30天

---

## 3. 数据模型

### 3.1 核心实体

#### 3.1.1 笔记 (Note)
```python
class Note:
    id: int              # 主键
    user_id: int         # 用户ID
    title: str           # 标题
    content: str         # 笔记内容（原始）
    source_type: str     # 来源：voice/photo/manual
    source_url: str      # 资源URL（如果有）
    created_at: datetime # 创建时间
    updated_at: datetime # 更新时间
    is_processed: bool   # 是否已AI分析
```

#### 3.1.2 知识卡片 (KnowledgeCard)
```python
class KnowledgeCard:
    id: int              # 主键
    note_id: int          # 关联笔记ID
    user_id: int          # 用户ID
    title: str            # 知识标题
    content: str          # 核心内容
    keywords: List[str]   # 关键词标签
    difficulty: int       # 难度等级 1-5
    review_count: int     # 复习次数
    next_review_at: datetime  # 下次复习时间
    created_at: datetime  # 创建时间
```

#### 3.1.3 复习记录 (ReviewRecord)
```python
class ReviewRecord:
    id: int              # 主键
    card_id: int         # 知识卡片ID
    user_id: int          # 用户ID
    review_at: datetime  # 复习时间
    result: str          # 复习结果：again/hard/good/easy
    time_spent: int      # 用时（秒）
```

#### 3.1.4 错题本 (WrongQuestion)
```python
class WrongQuestion:
    id: int              # 主键
    user_id: int          # 用户ID
    card_id: int         # 关联知识卡片（可选）
    question: str        # 错题内容
    answer: str          # 正确答案
    wrong_answer: str    # 错误答案
    reason: str          # 错误原因
    category: str        # 分类标签
    times_reviewed: int   # 复习次数
    mastered: bool       # 是否已掌握
    created_at: datetime
```

#### 3.1.5 打卡记录 (CheckIn)
```python
class CheckIn:
    id: int              # 主键
    user_id: int          # 用户ID
    date: date           # 打卡日期
    cards_reviewed: int   # 复习卡片数
    questions_solved: int # 答题数
    streak_days: int      # 连续天数
    created_at: datetime
```

#### 3.1.6 复习计划 (ReviewPlan)
```python
class ReviewPlan:
    id: int              # 主键
    user_id: int          # 用户ID
    date: date           # 计划日期
    cards_to_review: List[int]  # 待复习卡片ID列表
    questions_to_review: List[int]  # 待复习错题ID列表
    status: str          # 状态：pending/completed/missed
    completed_at: datetime
```

### 3.2 数据库表结构 (SQLAlchemy)

```sql
-- 笔记表
CREATE TABLE notes (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    title VARCHAR(200),
    content TEXT,
    source_type VARCHAR(20) DEFAULT 'manual',
    source_url VARCHAR(500),
    is_processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 知识卡片表
CREATE TABLE knowledge_cards (
    id SERIAL PRIMARY KEY,
    note_id INTEGER REFERENCES notes(id),
    user_id INTEGER REFERENCES users(id),
    title VARCHAR(200),
    content TEXT,
    keywords TEXT[], -- PostgreSQL 数组
    difficulty INTEGER DEFAULT 3,
    review_count INTEGER DEFAULT 0,
    next_review_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 复习记录表
CREATE TABLE review_records (
    id SERIAL PRIMARY KEY,
    card_id INTEGER REFERENCES knowledge_cards(id),
    user_id INTEGER REFERENCES users(id),
    review_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    result VARCHAR(20),
    time_spent INTEGER
);

-- 错题本表
CREATE TABLE wrong_questions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    card_id INTEGER REFERENCES knowledge_cards(id),
    question TEXT,
    answer TEXT,
    wrong_answer TEXT,
    reason TEXT,
    category VARCHAR(100),
    times_reviewed INTEGER DEFAULT 0,
    mastered BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 打卡记录表
CREATE TABLE check_ins (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    date DATE UNIQUE,
    cards_reviewed INTEGER DEFAULT 0,
    questions_solved INTEGER DEFAULT 0,
    streak_days INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 复习计划表
CREATE TABLE review_plans (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    date DATE,
    cards_to_review INTEGER[],
    questions_to_review INTEGER[],
    status VARCHAR(20) DEFAULT 'pending',
    completed_at TIMESTAMP,
    UNIQUE(user_id, date)
);
```

---

## 4. API 接口设计

### 4.1 笔记模块

| 方法 | 路径 | 描述 |
|-----|------|------|
| POST | `/api/notes` | 创建笔记 |
| GET | `/api/notes` | 获取笔记列表 |
| GET | `/api/notes/{id}` | 获取笔记详情 |
| DELETE | `/api/notes/{id}` | 删除笔记 |
| POST | `/api/notes/{id}/analyze` | 触发AI分析 |

### 4.2 知识卡片模块

| 方法 | 路径 | 描述 |
|-----|------|------|
| GET | `/api/cards` | 获取我的知识卡片 |
| GET | `/api/cards/{id}` | 获取卡片详情 |
| POST | `/api/cards/{id}/review` | 提交复习结果 |
| GET | `/api/cards/today` | 获取今日待复习卡片 |
| DELETE | `/api/cards/{id}` | 删除卡片 |

### 4.3 错题本模块

| 方法 | 路径 | 描述 |
|-----|------|------|
| POST | `/api/wrong-questions` | 添加错题 |
| GET | `/api/wrong-questions` | 获取错题列表 |
| PUT | `/api/wrong-questions/{id}` | 更新错题 |
| DELETE | `/api/wrong-questions/{id}` | 删除错题 |
| POST | `/api/wrong-questions/{id}/review` | 复习错题 |

### 4.4 打卡模块

| 方法 | 路径 | 描述 |
|-----|------|------|
| POST | `/api/check-in` | 今日打卡 |
| GET | `/api/check-in/today` | 获取今日打卡状态 |
| GET | `/api/check-in/stats` | 获取打卡统计 |

### 4.5 复习计划模块

| 方法 | 路径 | 描述 |
|-----|------|------|
| GET | `/api/plans/today` | 获取今日复习计划 |
| GET | `/api/plans/week` | 获取本周复习计划 |
| PUT | `/api/plans/{id}/complete` | 完成复习计划 |

---

## 5. AI 服务设计

### 5.1 通义千问 API 调用

```python
# 笔记分析 Prompt
NOTE_ANALYZE_PROMPT = """
你是一个学习助手，请分析以下笔记，提取关键知识点：

笔记内容：
{content}

请以 JSON 格式返回：
{{
    "summary": "笔记摘要（50字内）",
    "knowledge_points": [
        {{"title": "知识点1", "content": "核心内容", "difficulty": 1-5}},
        {{"title": "知识点2", "content": "核心内容", "difficulty": 1-5}}
    ],
    "keywords": ["关键词1", "关键词2"],
    "questions": [
        {{"question": "可能出的考题", "answer": "答案"}}
    ]
}}
"""

# 复习结果评估 Prompt
REVIEW_EVALUATE_PROMPT = """
根据用户复习结果，预测下次最佳复习时间：

当前复习次数：{count}
本次复习结果：{result}  # again=完全忘记, hard=困难, good=一般, easy=简单

返回下次复习天数：
- again: 1天
- hard: 2天
- good: 7天
- easy: 15天
"""
```

### 5.2 艾宾浩斯间隔计算

```python
# 复习间隔表（天数）
REVIEW_INTERVALS = {
    0: 0,    # 学习当天
    1: 1,    # 第1次复习
    2: 3,    # 第2次复习
    3: 7,    # 第3次复习
    4: 15,   # 第4次复习
    5: 30,   # 第5次复习
}

def calculate_next_review(review_count: int, result: str) -> datetime:
    """根据复习次数和结果计算下次复习时间"""
    base_interval = REVIEW_INTERVALS.get(review_count + 1, 30)
    
    # 根据结果调整间隔
    multipliers = {
        'again': 0.5,   # 忘记：缩短间隔
        'hard': 0.7,    # 困难：略微缩短
        'good': 1.0,    # 一般：正常间隔
        'easy': 1.5,    # 简单：延长间隔
    }
    
    days = int(base_interval * multipliers.get(result, 1.0))
    return datetime.now() + timedelta(days=days)
```

---

## 6. 定时任务设计

### 6.1 任务列表

| 任务名 | 执行时间 | 功能 |
|-------|---------|------|
| generate_daily_plan | 每天 08:00 | 生成当日复习计划 |
| send_reminder | 每天 09:00, 14:00, 19:00 | 推送复习提醒 |
| update_streaks | 每天 23:59 | 更新连续打卡天数 |
| cleanup_old_records | 每周一 03:00 | 清理过期数据 |
| sync_review_progress | 每小时 | 同步复习进度 |

### 6.2 Celery Beat 配置

```python
from celery import Celery
from celery.schedules import crontab

app = Celery('learning_flow')

# 定时任务配置
app.conf.beat_schedule = {
    'generate-daily-plan': {
        'task': 'tasks.generate_daily_plan',
        'schedule': crontab(hour=8, minute=0),
    },
    'send-morning-reminder': {
        'task': 'tasks.send_reminder',
        'schedule': crontab(hour=9, minute=0),
    },
    'send-afternoon-reminder': {
        'task': 'tasks.send_reminder',
        'schedule': crontab(hour=14, minute=0),
    },
    'send-evening-reminder': {
        'task': 'tasks.send_reminder',
        'schedule': crontab(hour=19, minute=0),
    },
    'update-streaks': {
        'task': 'tasks.update_streaks',
        'schedule': crontab(hour=23, minute=59),
    },
}
```

---

## 7. 前端页面结构

### 7.1 页面列表

```
src/app/
├── (tabs)/                    # 底部标签页
│   ├── index.tsx             # 首页（今日任务概览）
│   ├── notes.tsx             # 笔记中心
│   ├── study.tsx             # 学习中心（复习+错题）
│   └── profile.tsx           # 我的（统计+设置）
│
├── learning-flow/             # 学习流相关
│   ├── index.tsx             # 学习流主页
│   ├── notes/                # 笔记子页面
│   │   ├── index.tsx         # 笔记列表
│   │   ├── [id].tsx          # 笔记详情
│   │   └── analyze.tsx       # AI分析页
│   ├── cards/                # 知识卡片
│   │   ├── index.tsx         # 卡片列表
│   │   └── review.tsx        # 复习页
│   ├── wrong-questions/       # 错题本
│   │   ├── index.tsx         # 错题列表
│   │   └── review.tsx        # 错题复习
│   └── check-in/             # 打卡
│       └── index.tsx         # 打卡页
│
└── settings/
    └── index.tsx             # 设置页
```

### 7.2 核心组件

```
src/components/
├── learning-flow/
│   ├── NoteCard.tsx          # 笔记卡片
│   ├── KnowledgeCard.tsx      # 知识卡片
│   ├── ReviewCard.tsx        # 复习卡片
│   ├── WrongQuestionCard.tsx # 错题卡片
│   ├── CheckInButton.tsx     # 打卡按钮
│   ├── ProgressRing.tsx      # 进度环
│   └── StreakBadge.tsx       # 连续打卡徽章
│
├── ai/
│   ├── AIAnalyzer.tsx        # AI分析组件
│   ├── AIChat.tsx            # AI问答
│   └── AIGenerator.tsx       # AI内容生成
│
└── common/
    ├── Button.tsx
    ├── Card.tsx
    └── Loading.tsx
```

---

## 8. 技术栈

### 8.1 后端
- **框架**: FastAPI
- **数据库**: PostgreSQL + SQLAlchemy
- **任务队列**: Celery + Redis
- **AI**: 通义千问 (DashScope)
- **认证**: JWT

### 8.2 前端
- **框架**: React Native + Expo
- **路由**: Expo Router
- **状态管理**: React Context + AsyncStorage
- **UI**: React Native Paper

### 8.3 部署
- **后端**: Docker + Docker Compose
- **数据库**: PostgreSQL (云服务)
- **缓存**: Redis (云服务)

---

## 9. 开发计划

### Phase 1: 基础框架（本周）
- [x] 技术方案设计
- [ ] 数据库模型创建
- [ ] API 接口实现
- [ ] 前端页面骨架

### Phase 2: 核心功能（第2周）
- [ ] 笔记上传与 AI 分析
- [ ] 知识卡片生成
- [ ] 复习计划生成

### Phase 3: 自动化增强（第3周）
- [ ] 定时任务实现
- [ ] 推送通知集成
- [ ] 错题本功能

### Phase 4: 优化与上线（第4周）
- [ ] 性能优化
- [ ] 用户体验优化
- [ ] 测试与部署

---

## 10. 预期效果

```
┌─────────────────────────────────────────────────────────┐
│                    全链路学习流                          │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  📝 早上上课                                            │
│     └→ 拍照/录音/手动输入笔记                           │
│                                                         │
│  🤖 AI 自动处理（后台）                                 │
│     └→ 提取知识 → 生成卡片 → 安排复习                    │
│                                                         │
│  📋 收到提醒                                            │
│     └→ "今日有 5 张卡片待复习，2 道错题要巩固"           │
│                                                         │
│  ✅ 复习打卡                                            │
│     └→ 完成复习 → 自动打卡 → 解锁成就                    │
│                                                         │
│  🔄 循环复习                                            │
│     └→ 遗忘曲线提醒 → 再次复习 → 长期记忆                │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

用户**零负担**，只需：
1. 上课记笔记
2. 收到提醒后复习
3. 完成打卡

其余全部 AI 自动化完成！
