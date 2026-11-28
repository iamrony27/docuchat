import type { JobRecord, ProcessingStatus } from '@/core/types';
import { getDatabase } from './database';

export async function upsertJob(
  documentId: string,
  stage: ProcessingStatus,
  progress: number,
  error?: string
): Promise<void> {
  const db = await getDatabase();
  const id = `job_${documentId}`;
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO jobs(id, document_id, kind, stage, progress, created_at, updated_at, error)
     VALUES (?, ?, 'index', ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET stage = excluded.stage, progress = excluded.progress,
       updated_at = excluded.updated_at, error = excluded.error`,
    id,
    documentId,
    stage,
    progress,
    now,
    now,
    error ?? null
  );
}

export async function listJobs(): Promise<JobRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string; document_id: string; kind: string; stage: string; progress: number;
    created_at: number; updated_at: number; error: string | null;
  }>('SELECT * FROM jobs ORDER BY updated_at DESC');
  return rows.map((r) => ({
    id: r.id,
    documentId: r.document_id,
    kind: r.kind,
    stage: r.stage as ProcessingStatus,
    progress: r.progress,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    error: r.error ?? undefined,
  }));
}

export async function clearFinishedJobs(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM jobs WHERE stage IN ('indexed', 'failed')");
}
