import { eq } from 'drizzle-orm';
import { db } from '../db';
import { recordingRecords, type RecordingRecord, type NewRecordingRecord } from '../db/schema';

/**
 * 创建录音记录
 */
export async function createRecordingRecord(
  data: NewRecordingRecord
): Promise<RecordingRecord> {
  const [record] = await db
    .insert(recordingRecords)
    .values({
      ...data,
      keywords: data.keywords ? JSON.stringify(data.keywords) : null,
      updatedAt: new Date(),
    })
    .returning();
  return record as RecordingRecord;
}

/**
 * 获取所有录音记录
 */
export async function getAllRecordingRecords(): Promise<RecordingRecord[]> {
  const records = await db
    .select()
    .from(recordingRecords)
    .orderBy(recordingRecords.createdAt);
  
  // 反序列化 keywords
  return records.map((record: any) => ({
    ...record,
    keywords: record.keywords ? JSON.parse(record.keywords) : [],
  })) as RecordingRecord[];
}

/**
 * 根据ID获取录音记录
 */
export async function getRecordingRecordById(
  id: number
): Promise<RecordingRecord | null> {
  const [record] = await db
    .select()
    .from(recordingRecords)
    .where(eq(recordingRecords.id, id));
  
  if (!record) return null;
  
  return {
    ...record,
    keywords: record.keywords ? JSON.parse(record.keywords) : [],
  } as RecordingRecord;
}

/**
 * 更新录音记录
 */
export async function updateRecordingRecord(
  id: number,
  data: Partial<NewRecordingRecord>
): Promise<RecordingRecord | null> {
  const updateData: any = {
    ...data,
    updatedAt: new Date(),
  };
  
  // 序列化 keywords
  if (data.keywords) {
    updateData.keywords = JSON.stringify(data.keywords);
  }
  
  const [record] = await db
    .update(recordingRecords)
    .set(updateData)
    .where(eq(recordingRecords.id, id))
    .returning();
  
  if (!record) return null;
  
  return {
    ...record,
    keywords: record.keywords ? JSON.parse(record.keywords) : [],
  } as RecordingRecord;
}

/**
 * 删除录音记录
 */
export async function deleteRecordingRecord(id: number): Promise<boolean> {
  await db
    .delete(recordingRecords)
    .where(eq(recordingRecords.id, id));
  return true;
}
