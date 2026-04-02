import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';

// 创建 SQLite 数据库连接
const dbPath = process.env.DATABASE_PATH || './data/meeting.db';

// 确保数据目录存在
import * as path from 'path';
import * as fs from 'fs';
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlite = new Database(dbPath);

export const db = drizzle(sqlite, { schema });

export default db;
