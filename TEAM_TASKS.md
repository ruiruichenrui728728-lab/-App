# 小组分工（4人版）— 可运行版本交付冲刺

> 目标：交付 APP / 智能体 / 快应用或 demo 的可运行版本，覆盖策划文档 SPEC.md 中所设计的核心功能。

---

## 📋 当前项目状态总览

### ✅ 已较完善的功能
- 邮箱登录（前后端完整）
- 首页 & Tab 导航结构
- Profile 个人中心（信息展示、头像、菜单）
- 笔记 CRUD（创建、列表、AI 分析、删除）
- 知识卡片列表
- 错题本（列表、筛选、复习标记）
- 复习计划（API 对接 ok）
- 智能搜题/翻译（OCR + API）
- 游客模式 & 登录拦截
- 学习任务 & 复习提醒

### ❌ 核心缺陷
- AI 建构功能仅有展示框架，**不能实际使用**
- 拍照功能未在真机测试，`expo-camera` 已安装但未直接用 `CameraView`
- 多处增删改按钮无响应或为空函数
- 打卡页面全部用 Mock 数据，未对接后端
- 手机号登录是占位代码，第三方登录只做完了一半
- 忘记密码按钮无响应

---

## 👥 分工方案

---

### 👤 组员一：拍照与多媒体功能 + 设备兼容性测试

| 优先级 | 任务 | 详情 |
|--------|------|------|
| 🔴 P0 | 真机拍照功能测试 | 在 iOS/Android 真机上测试 `expo-image-picker` 拍照流程，确保权限正常、图片获取正常 |
| 🔴 P0 | `expo-camera` 直接集成 | 目前仅用 `ImagePicker.launchCameraAsync`，需评估是否需改用 `CameraView` 获得更好的拍照体验和预览 |
| 🟡 P1 | 拍照后 OCR 识别流程测试 | 确保拍照 → 上传 → OCR → 搜题/翻译整条链路在真机上可用 |
| 🟡 P1 | 图片压缩与上传优化 | 大图上传超时处理、压缩策略 |
| 🟢 P2 | 相册多选支持 | 当前仅支持单张，如需可扩展 |
| 🟢 P2 | 横竖屏适配 | 拍照页面的横竖屏布局适配 |

**涉及文件：**
- `client/screens/photo/index.tsx`
- `client/app/photo.tsx`
- `client/utils/index.ts`
- `client/app.config.ts`（相机权限配置）

---

### 👤 组员二：AI 建构功能完整实现

| 优先级 | 任务 | 详情 |
|--------|------|------|
| 🔴 P0 | 自定义功能模块实际可用化 | `CustomFeaturesScreen.tsx` 当前仅展示已有模块，需要实现：用户自定义输入 → AI 生成 → 可交互使用的完整闭环 |
| 🔴 P0 | AI 生成的任务具可操作交互 | AI 返回的 tasks 目前只是展示，需要让用户真正能：点击完成任务 → 记录进度 → 查看统计 |
| 🔴 P0 | AI Agent 对接 | `AIAgent.tsx` 需要完善与后端的对话式交互，支持用户提需求 → AI 制定学习方案 |
| 🟡 P1 | 模块模板库 | 预设几种常用学习模块模板（背单词、刷题、笔记复习等），供用户快速创建 |
| 🟡 P1 | 配置项联动 | 模块 configs 的保存、读取、在不同设备间的同步 |
| 🟢 P2 | AI 生成结果中的结构化数据解析 | 增强对后端返回的 `generated_config` 的容错和 UI 渲染 |

**涉及文件：**
- `client/components/ai-builder/AIBuilderScreen.tsx`
- `client/components/ai-builder/CustomFeaturesScreen.tsx`
- `client/components/study/AIAgent.tsx`
- `client/utils/moduleStorage.ts`

---

### 👤 组员三：增删改按钮修复 + 学习流程数据对接

| 优先级 | 任务 | 详情 |
|--------|------|------|
| 🔴 P0 | 打卡页面从 Mock 数据改为真实 API 调用 | `learning-flow/check-in.tsx` 当前全部使用 `Math.random()` 和硬编码数据，需要对接后端打卡 API |
| 🔴 P0 | 卡片复习结果提交 API | `cards/review.tsx` 第 140 行有 `// TODO: 调用 API 提交复习结果`，需实现 |
| 🔴 P0 | 修复空按钮事件 | `cards/review.tsx` 第 162、176 行 `onPress={() => {}}` 空函数，需实现关闭/返回逻辑 |
| 🟡 P1 | 排查并修复项目中所有无响应的增删改按钮 | 搜索所有 `onPress` 为空、`Alert.alert('功能演示中')`、`console.log('TODO'` 的按钮 |
| 🟡 P1 | 笔记 → 知识卡片自动生成流程 | 笔记 AI 分析完后自动创建知识卡片（打通前后端） |
| 🟢 P2 | 错题本复习结果持久化 | 确保错题复习结果正确存储并能反映到打卡统计中 |

**涉及文件：**
- `client/screens/learning-flow/check-in.tsx`
- `client/screens/learning-flow/cards/review.tsx`
- `client/screens/learning-flow/cards.tsx`
- `client/screens/learning-flow/notes.tsx`
- `client/screens/learning-flow/wrong-questions.tsx`
- `client/screens/learning-flow/plans.tsx`

---

### 👤 组员四：登录认证完善 + 个人页面优化 + 打包交付

| 优先级 | 任务 | 详情 |
|--------|------|------|
| 🔴 P0 | 手机号登录完整实现 | `login-form.tsx` 第 103 行 `Alert.alert('提示', '手机号登录功能演示中')` → 实现验证码发送 + 登录 API 调用 |
| 🔴 P0 | 第三方登录回调完成 | `login-form.tsx` 第 148-151 行获取到 OAuth code 后仅弹窗提示 → 需将 code 发送后端完成登录并写入 token |
| 🔴 P0 | 忘记密码按钮实现 | `login-form.tsx` 第 249 行 `onPress` 未绑定 → 实现忘记密码流程（发送重置邮件/短信） |
| 🟡 P1 | Profile 页面优化 | 反馈邮箱改为真实邮箱、手机号显示格式、统计数据真实化 |
| 🟡 P1 | 注册页面完善 | 检查注册流程完整性，与登录打通 |
| 🔴 P0 | **APK / IPA / Demo 打包构建** | 运行 `eas build` 生成 Android APK 和 iOS 可安装包；确保 app 在配置完成后可正常启动 |
| 🟡 P1 | 启动页/引导页确认 | 首次启动的 WelcomeScreen 逻辑正常 |
| 🟢 P2 | 错误处理 & 网络异常提示 | 全局网络状态检测、API 超时重试 |

**涉及文件：**
- `client/app/login-form.tsx`
- `client/app/register.tsx`
- `client/screens/profile/index.tsx`
- `client/components/LoginPromptModal.tsx`
- `client/components/AuthSelectScreen.tsx`
- `client/app/_layout.tsx`
- `client/app.config.ts`
- `client/app.json`

---

## 📅 建议时间安排

| 阶段 | 时间 | 里程碑 |
|------|------|--------|
| **Day 1-2** | 各人完成 P0 任务编码 | P0 任务全部完成，功能可测试 |
| **Day 3** | 联调 & 交叉测试 | 所有 P0 功能在真机上跑通 |
| **Day 4** | P1 任务 + Bug 修复 | P1 任务完成，关键 Bug 清零 |
| **Day 5** | 构建打包 & 最终验收 | APK/IPA/demo 产出，交付物齐全 |

---

## 🔗 协作依赖

```
组员 4（登录认证）
    │
    ├──► 所有需要登录态的功能都依赖组员 4 的认证完成
    │
组员 3（学习流程 API）
    │
    ├──► 打卡/复习结果提交依赖后端 API 就绪
    │
组员 2（AI 建构）
    │
    ├──► AI 生成依赖后端 AI API 就绪
    │
组员 1（拍照功能）
    │
    └──► 相对独立，优先完成真机测试即可
```

---

## ✅ 交付物检查清单

- [ ] Android APK 可安装运行
- [ ] iOS IPA（或 Expo Go 测试方式）可运行
- [ ] 核心功能：登录/注册、拍照搜题、AI 建构、打卡、复习、错题本
- [ ] 游客模式体验流程完整
- [ ] 多设备兼容性验证通过
- [ ] 无明显 crash 或白屏 Bug
