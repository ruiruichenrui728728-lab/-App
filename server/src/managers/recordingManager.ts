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
      updatedAt: new Date(),
    })
    .returning();
  return record;
}

/**
 * 获取所有录音记录
 */
export async function getAllRecordingRecords(): Promise<RecordingRecord[]> {
  const records = await db
    .select()
    .from(recordingRecords)
    .orderBy(recordingRecords.createdAt);
  return records;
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
  return record || null;
}

/**
 * 更新录音记录
 */
export async function updateRecordingRecord(
  id: number,
  data: Partial<NewRecordingRecord>
): Promise<RecordingRecord | null> {
  const [record] = await db
    .update(recordingRecords)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(recordingRecords.id, id))
    .returning();
  return record || null;
}

/**
 * 删除录音记录
 */
export async function deleteRecordingRecord(id: number): Promise<boolean> {
  const result = await db
    .delete(recordingRecords)
    .where(eq(recordingRecords.id, id));
  return true;
}
