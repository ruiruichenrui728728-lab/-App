import express from "express";
import cors from "cors";
import path from "path";
import * as fs from "fs";
import meetingRouter from "./routes/meeting";
import photoRouter from "./routes/photo";
import configRouter from "./routes/config";
import recordsRouter from "./routes/records";
import authRouter from "./routes/auth";
import aiRouter from "./routes/ai";
import aiBuilderRouter from "./routes/ai-builder";

const app = express();
const port = process.env.PORT || 9091;

// 创建上传目录
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// 静态文件服务 - 提供音频文件访问
app.use('/uploads', express.static(uploadDir));

// Health check
app.get('/api/v1/health', (req, res) => {
  console.log('Health check success');
  res.status(200).json({ status: 'ok' });
});

// Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/config', configRouter);
app.use('/api/v1/meeting', meetingRouter);
app.use('/api/v1/photo', photoRouter);
app.use('/api/v1/records', recordsRouter);
app.use('/api/v1/ai', aiRouter);
app.use('/api/v1/ai-builder', aiBuilderRouter);

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}/`);
});
