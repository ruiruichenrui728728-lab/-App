import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DATABASE_PATH || './data/meeting.db';
const dbDir = path.dirname(dbPath);

// 确保数据目录存在
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// 连接数据库
const db = new Database(dbPath);

// 读取迁移文件
const migrationPath = path.join(__dirname, '../../drizzle/0000_shocking_scrambler.sql');
const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

// 执行迁移
db.exec(migrationSQL);

console.log('Database initialized successfully!');
db.close();
