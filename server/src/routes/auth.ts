import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db';
import { users, recordingRecords } from '../db/schema';
import { eq, count } from 'drizzle-orm';
import { z } from 'zod';

const router = express.Router();

// JWT 密钥（生产环境应该从环境变量读取）
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// 注册验证 schema - 邮箱和手机号至少填一项
const registerSchema = z.object({
  username: z.string().min(2, '用户名至少2个字符'),
  email: z.string().email('请输入有效的邮箱').optional().or(z.literal('')),
  password: z.string().min(6, '密码至少6个字符'),
  phone: z.string().optional(),
}).refine(
  (data) => data.email || data.phone,
  { message: '请填写邮箱或手机号（至少填一项）' }
);

// 登录验证 schema
const loginSchema = z.object({
  email: z.string().email('请输入有效的邮箱'),
  password: z.string().min(1, '请输入密码'),
});

// 用户注册
router.post('/register', async (req, res) => {
  try {
    // 验证请求数据
    const validatedData = registerSchema.parse(req.body);

    // 检查邮箱是否已存在（如果填写了邮箱）
    if (validatedData.email) {
      const existingUser = await db.select().from(users).where(eq(users.email, validatedData.email));
      if (existingUser.length > 0) {
        return res.status(400).json({ error: '该邮箱已被注册' });
      }
    }

    // 检查手机号是否已存在（如果填写了手机号）
    if (validatedData.phone) {
      const existingPhone = await db.select().from(users).where(eq(users.phone, validatedData.phone));
      if (existingPhone.length > 0) {
        return res.status(400).json({ error: '该手机号已被注册' });
      }
    }

    // 检查用户名是否已存在
    const existingUsername = await db.select().from(users).where(eq(users.username, validatedData.username));
    if (existingUsername.length > 0) {
      return res.status(400).json({ error: '该用户名已被使用' });
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(validatedData.password, 10);

    // 创建用户
    const [newUser] = await db.insert(users).values({
      username: validatedData.username,
      email: validatedData.email || null,
      password: hashedPassword,
      phone: validatedData.phone || null,
    }).returning();

    // 生成 JWT token
    const token = jwt.sign(
      { userId: newUser.id, email: newUser.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // 返回用户信息（不包含密码）
    const { password, ...userWithoutPassword } = newUser;

    res.status(201).json({
      success: true,
      message: '注册成功',
      token,
      user: userWithoutPassword,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: '数据验证失败',
        details: error.issues,
      });
    }

    console.error('注册失败:', error);
    res.status(500).json({
      error: '注册失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

// 用户登录
router.post('/login', async (req, res) => {
  try {
    // 验证请求数据
    const validatedData = loginSchema.parse(req.body);

    // 查找用户
    const existingUsers = await db.select().from(users).where(eq(users.email, validatedData.email));
    if (existingUsers.length === 0) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    const user = existingUsers[0];

    // 验证密码
    const isPasswordValid = await bcrypt.compare(validatedData.password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    // 生成 JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // 返回用户信息（不包含密码）
    const { password, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: '登录成功',
      token,
      user: userWithoutPassword,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: '数据验证失败',
        details: error.issues,
      });
    }

    console.error('登录失败:', error);
    res.status(500).json({
      error: '登录失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

// 获取当前用户信息
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: '未提供认证令牌' });
    }

    const token = authHeader.substring(7);

    // 验证 token
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number; email: string };

    // 查找用户
    const existingUsers = await db.select().from(users).where(eq(users.id, decoded.userId));
    if (existingUsers.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }

    // 获取用户录音记录数量
    const recordingCountResult = await db
      .select({ count: count() })
      .from(recordingRecords)
      .where(eq(recordingRecords.userId, decoded.userId));
    
    const recordingCount = recordingCountResult[0]?.count || 0;

    // 返回用户信息（不包含密码）
    const { password, ...userWithoutPassword } = existingUsers[0];

    res.json({
      success: true,
      user: {
        ...userWithoutPassword,
        recordingCount,
      },
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: '无效的认证令牌' });
    }

    console.error('获取用户信息失败:', error);
    res.status(500).json({
      error: '获取用户信息失败',
      message: error instanceof Error ? error.message : '未知错误',
    });
  }
});

export default router;
