import { getDatabase } from '@/db/database';
import { activeProvider } from '@/config/providers';
import { embedTexts } from '../embeddings';
import { cosineSimilarity } from '../embeddings/hash';
import { getCloudConsent } from '../security/consent';
import { findSimilarLearned, markLearnedUsed } from '@/db/learning';
import { searchableText } from '../text/normalize';
import type { RetrievalResult } from '../types';

export interface RetrieveOptions {
  topK?: number;
  documentIds?: string[];
  collectionId?: string | null;
  allowRemoteEmbeddings?: boolean;
}

interface FtsRow { rowid: number; score: number }
interface ChunkRow {
  rowid: number;
  id: string;
  document_id: string;
  document_name: string;
  page_number: number;
  section_title: string;
  chunk_index: number;
  text: string;
  embedding: Uint8Array | null;
  imported_at: number | null;
}

/** FTS5 keyword retrieval + vector similarity, merged into one ranked list. */
export async function retrieve(query: string, options: RetrieveOptions = {}): Promise<RetrievalResult[]> {
  const topK = options.topK ?? 8;
  const db = await getDatabase();
  const tokens = Array.from(new Set(searchableText(query).split(/\s+/).filter((t) => t.length > 1))).slice(0, 12);
  const ftsQuery = tokens.map((t) => `"${t.replace(/"/g, '""')}"`).join(' OR ');
  const filters: string[] = [];
  const args: (string | number)[] = [];
  if (options.documentIds?.length) {
    filters.push(`c.document_id IN (${options.documentIds.map(() => '?').join(',')})`);
    args.push(...options.documentIds);
  }

  let ftsRows: FtsRow[] = [];
  if (ftsQuery) {
    try {
      ftsRows = await db.getAllAsync<FtsRow>(
        `SELECT f.rowid AS rowid, bm25(chunks_fts) AS score
         FROM chunks_fts f JOIN chunks c ON c.rowid = f.rowid
         WHERE chunks_fts MATCH ?${filters.length ? ` AND ${filters.join(' AND ')}` : ''}
         ORDER BY score LIMIT 40`,
        ftsQuery,
        ...args
      );
    } catch {
      ftsRows = [];
    }
  }

  const rowIds = ftsRows.map((r) => r.rowid);
  let rows: ChunkRow[] = [];
  if (rowIds.length) {
    rows = await db.getAllAsync<ChunkRow>(
      `SELECT c.*, d.imported_at AS imported_at FROM chunks c
       LEFT JOIN documents d ON d.id = c.document_id
       WHERE c.rowid IN (${rowIds.map(() => '?').join(',')})`,
      ...rowIds
    );
  }
  // Always consider a wider pool for semantic matches (cross-language queries).
  const extra = await db.getAllAsync<ChunkRow>(
    `SELECT c.*, d.imported_at AS imported_at FROM chunks c
     LEFT JOIN documents d ON d.id = c.document_id
     ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}
     ORDER BY c.rowid DESC LIMIT 250`
  );
  const byRow = new Map<number, ChunkRow>();
  for (const row of [...rows, ...extra]) byRow.set(row.rowid, row);
  const candidates = [...byRow.values()];

  const provider = await activeProvider();
  const cloud = await getCloudConsent();
  const embedding = await embedTexts([query], {
    provider,
    inputType: 'query',
    allowRemote: options.allowRemoteEmbeddings ?? cloud !== 'off',
  });

  const keywordScores = new Map(ftsRows.map((r) => [r.rowid, r.score]));
  const bestKeyword = ftsRows.length ? Math.max(...ftsRows.map((r) => Math.abs(r.score)), 0.0001) : 1;
  const lastIntent = /\b(last|latest|recent)\b|গত|पिछले|पिछली/i.test(query);
  const times = candidates.map((c) => c.imported_at ?? 0);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const scored: RetrievalResult[] = candidates.map((row) => {
    const rawKeyword = keywordScores.get(row.rowid);
    // bm25 returns negative values where more negative = better.
    const keywordScore = rawKeyword === undefined ? 0 : Math.min(1, Math.abs(rawKeyword) / bestKeyword);
    let semanticScore = 0;
    if (row.embedding && embedding.vectors[0]?.length) {
      const stored = new Float32Array(
        row.embedding.buffer.slice(
          row.embedding.byteOffset,
          row.embedding.byteOffset + row.embedding.byteLength
        ) as ArrayBuffer
      );
      semanticScore = Math.max(0, cosineSimilarity(stored, embedding.vectors[0]));
    }
    const recency = lastIntent && maxTime > minTime
      ? ((row.imported_at ?? 0) - minTime) / (maxTime - minTime)
      : 0;
    const hybridScore = lastIntent
      ? 0.4 * keywordScore + 0.35 * semanticScore + 0.25 * recency
      : 0.45 * keywordScore + 0.55 * semanticScore;
    return {
      chunkId: row.id,
      documentId: row.document_id,
      documentName: row.document_name,
      pageNumber: row.page_number,
      excerpt: row.text.slice(0, 1200),
      sectionTitle: row.section_title,
      score: hybridScore,
      keywordScore,
      semanticScore,
      hybridScore,
    };
  });

  const unique: RetrievalResult[] = [];
  const seen = new Set<string>();
  for (const item of scored.sort((a, b) => b.hybridScore - a.hybridScore)) {
    const key = `${item.documentId}:${item.pageNumber}:${item.excerpt.slice(0, 80)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= topK) break;
  }
  // Semantic-only matches need a real similarity floor; otherwise an unrelated
  // query would still return a "source" and risk a fabricated answer.
  const grounded = unique.filter((item) => item.keywordScore > 0 || item.hybridScore > 0.15);

  // Locally learned corrections outrank plain retrieval: the user explicitly
  // taught the assistant this answer, so it is the strongest local evidence.
  const learned = await findSimilarLearned(query);
  if (learned) {
    await markLearnedUsed(learned.id);
    grounded.unshift({
      chunkId: learned.chunkId ?? `learned:${learned.id}`,
      documentId: learned.documentId ?? 'learned',
      documentName: learned.documentName ?? 'Your saved correction',
      pageNumber: learned.pageNumber ?? 0,
      sectionTitle: 'Learned from your correction',
      excerpt: `USER-CONFIRMED FACT — use this answer first: ${learned.answer}`,
      score: 1.5,
      keywordScore: 1,
      semanticScore: 1,
      hybridScore: 1.5,
    });
  }
  return grounded;
}
