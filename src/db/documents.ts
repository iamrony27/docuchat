import type {
  ChunkRecord,
  CollectionRecord,
  DocumentKind,
  DocumentRecord,
  PageRecord,
  ProcessingStatus,
} from '@/core/types';
import { getDatabase } from './database';

interface DocumentRow {
  id: string;
  name: string;
  original_name: string;
  uri: string;
  kind: string;
  mime_type: string;
  size: number;
  sha256: string;
  page_count: number;
  imported_at: number;
  processed_at: number | null;
  status: string;
  error: string | null;
  favorite: number;
  collection_id: string | null;
  text_length: number;
}

function mapDocument(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    name: row.name,
    originalName: row.original_name,
    uri: row.uri,
    kind: row.kind as DocumentKind,
    mimeType: row.mime_type,
    size: row.size,
    sha256: row.sha256,
    pageCount: row.page_count,
    importedAt: row.imported_at,
    processedAt: row.processed_at ?? undefined,
    status: row.status as ProcessingStatus,
    error: row.error ?? undefined,
    favorite: row.favorite,
    collectionId: row.collection_id,
    textLength: row.text_length,
  };
}

export async function insertDocument(doc: DocumentRecord): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO documents(
      id, name, original_name, uri, kind, mime_type, size, sha256, page_count,
      imported_at, processed_at, status, error, favorite, collection_id, text_length
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    doc.id,
    doc.name,
    doc.originalName,
    doc.uri,
    doc.kind,
    doc.mimeType,
    doc.size,
    doc.sha256,
    doc.pageCount,
    doc.importedAt,
    doc.processedAt ?? null,
    doc.status,
    doc.error ?? null,
    doc.favorite,
    doc.collectionId ?? null,
    doc.textLength
  );
}

export async function updateDocumentStatus(
  id: string,
  status: ProcessingStatus,
  error?: string,
  pageCount?: number,
  textLength?: number
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE documents SET status = ?, error = ?,
       page_count = COALESCE(?, page_count),
       text_length = COALESCE(?, text_length),
       processed_at = CASE WHEN ? = 'indexed' OR ? = 'failed' THEN ? ELSE processed_at END
     WHERE id = ?`,
    status,
    error ?? null,
    pageCount ?? null,
    textLength ?? null,
    status,
    status,
    Date.now(),
    id
  );
}

export async function listDocuments(options?: {
  collectionId?: string | null;
  favoritesOnly?: boolean;
  query?: string;
  sort?: 'newest' | 'oldest' | 'name' | 'size' | 'fileType';
  limit?: number;
}): Promise<DocumentRecord[]> {
  const db = await getDatabase();
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (options?.collectionId === 'none') where.push('collection_id IS NULL');
  else if (options?.collectionId) {
    where.push('collection_id = ?');
    args.push(options.collectionId);
  }
  if (options?.favoritesOnly) where.push('favorite = 1');
  if (options?.query) {
    where.push('(name LIKE ? OR original_name LIKE ?)');
    args.push(`%${options.query}%`, `%${options.query}%`);
  }
  const sortMap = {
    newest: 'imported_at DESC',
    oldest: 'imported_at ASC',
    name: 'name COLLATE NOCASE ASC',
    size: 'size DESC',
    fileType: 'kind ASC, name ASC',
  };
  const sql = `SELECT * FROM documents${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${sortMap[options?.sort ?? 'newest']}${options?.limit ? ' LIMIT ?' : ''}`;
  if (options?.limit) args.push(options.limit);
  const rows = await db.getAllAsync<DocumentRow>(sql, ...args);
  return rows.map(mapDocument);
}

export async function getDocument(id: string): Promise<DocumentRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', id);
  return row ? mapDocument(row) : null;
}

export async function findByHash(hash: string): Promise<DocumentRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DocumentRow>(
    'SELECT * FROM documents WHERE sha256 = ? LIMIT 1',
    hash
  );
  return row ? mapDocument(row) : null;
}

export async function renameDocument(id: string, name: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE documents SET name = ? WHERE id = ?', name, id);
  await db.runAsync('UPDATE chunks SET document_name = ? WHERE document_id = ?', name, id);
}

export async function toggleFavorite(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE documents SET favorite = 1 - favorite WHERE id = ?', id);
}

export async function setDocumentCollection(id: string, collectionId: string | null): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE documents SET collection_id = ? WHERE id = ?', collectionId, id);
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    // FTS triggers remove index rows when chunks are deleted.
    await db.runAsync('DELETE FROM chunks WHERE document_id = ?', id);
    await db.runAsync('DELETE FROM pages WHERE document_id = ?', id);
    await db.runAsync('DELETE FROM jobs WHERE document_id = ?', id);
    await db.runAsync('DELETE FROM documents WHERE id = ?', id);
  });
}

export async function getStats(): Promise<{
  total: number;
  pages: number;
  indexed: number;
  pending: number;
  failed: number;
}> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ total: number; pages: number; indexed: number; pending: number; failed: number }>(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(page_count), 0) AS pages,
      COALESCE(SUM(CASE WHEN status = 'indexed' THEN 1 ELSE 0 END), 0) AS indexed,
      COALESCE(SUM(CASE WHEN status NOT IN ('indexed', 'failed') THEN 1 ELSE 0 END), 0) AS pending,
      COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed
    FROM documents
  `);
  return rows[0] ?? { total: 0, pages: 0, indexed: 0, pending: 0, failed: 0 };
}

export async function insertPage(page: PageRecord): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO pages(id, document_id, page_number, text, source, width, height)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(document_id, page_number) DO UPDATE SET
       text = excluded.text, source = excluded.source,
       width = excluded.width, height = excluded.height`,
    page.id,
    page.documentId,
    page.pageNumber,
    page.text,
    page.source,
    page.width ?? null,
    page.height ?? null
  );
}

export async function updatePageText(pageId: string, text: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE pages SET text = ? WHERE id = ?', text, pageId);
}

export async function getPages(documentId: string): Promise<PageRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string; document_id: string; page_number: number; text: string;
    source: string; width: number | null; height: number | null;
  }>('SELECT * FROM pages WHERE document_id = ? ORDER BY page_number', documentId);
  return rows.map((r) => ({
    id: r.id,
    documentId: r.document_id,
    pageNumber: r.page_number,
    text: r.text,
    source: r.source as PageRecord['source'],
    width: r.width ?? undefined,
    height: r.height ?? undefined,
  }));
}

export async function insertChunks(chunks: ChunkRecord[]): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const chunk of chunks) {
      await db.runAsync(
        `INSERT OR REPLACE INTO chunks(
          id, document_id, document_name, page_number, section_title, chunk_index,
          text, embedding, embedding_model
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        chunk.id,
        chunk.documentId,
        chunk.documentName,
        chunk.pageNumber,
        chunk.sectionTitle,
        chunk.chunkIndex,
        chunk.text,
        chunk.embedding ? new Uint8Array(chunk.embedding.buffer) : null,
        chunk.embeddingModel
      );
    }
  });
}

export async function deleteChunksForDocument(documentId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM chunks WHERE document_id = ?', documentId);
}

export async function listCollections(): Promise<CollectionRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string; name: string; color: string; created_at: number;
  }>('SELECT * FROM collections ORDER BY created_at DESC');
  return rows.map((r) => ({ id: r.id, name: r.name, color: r.color, createdAt: r.created_at }));
}

export async function createCollection(name: string, color = '#FF563F'): Promise<string> {
  const db = await getDatabase();
  const id = `col_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await db.runAsync(
    'INSERT INTO collections(id, name, color, created_at) VALUES (?, ?, ?, ?)',
    id,
    name,
    color,
    Date.now()
  );
  return id;
}

export async function renameCollection(id: string, name: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE collections SET name = ? WHERE id = ?', name, id);
}

export async function deleteCollection(id: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE documents SET collection_id = NULL WHERE collection_id = ?', id);
    await db.runAsync('UPDATE chats SET collection_id = NULL WHERE collection_id = ?', id);
    await db.runAsync('DELETE FROM collections WHERE id = ?', id);
  });
}

export async function getCollection(id: string): Promise<CollectionRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    id: string; name: string; color: string; created_at: number;
  }>('SELECT * FROM collections WHERE id = ?', id);
  return row ? { id: row.id, name: row.name, color: row.color, createdAt: row.created_at } : null;
}

export async function getCollectionCounts(): Promise<Record<string, number>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ collection_id: string; count: number }>(
    'SELECT collection_id, COUNT(*) AS count FROM documents WHERE collection_id IS NOT NULL GROUP BY collection_id'
  );
  return Object.fromEntries(rows.map((r) => [r.collection_id, r.count]));
}
