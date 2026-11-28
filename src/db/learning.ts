import { localEmbed, cosineSimilarity } from '@/core/embeddings/hash';
import { getDatabase } from './database';

export interface LearnedFact {
  id: string;
  question: string;
  answer: string;
  documentId?: string;
  documentName?: string;
  pageNumber?: number;
  chunkId?: string;
  uses: number;
  createdAt: number;
}

interface Row {
  id: string; question: string; answer: string; document_id: string | null;
  document_name: string | null; page_number: number | null; chunk_id: string | null;
  uses: number; created_at: number;
}

function map(r: Row): LearnedFact {
  return {
    id: r.id, question: r.question, answer: r.answer,
    documentId: r.document_id ?? undefined,
    documentName: r.document_name ?? undefined,
    pageNumber: r.page_number ?? undefined,
    chunkId: r.chunk_id ?? undefined,
    uses: r.uses, createdAt: r.created_at,
  };
}

export async function saveLearnedFact(fact: Omit<LearnedFact, 'id' | 'uses' | 'createdAt'>): Promise<string> {
  const db = await getDatabase();
  const id = `learn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await db.runAsync(
    `INSERT INTO learned_facts(
      id, question, answer, document_id, document_name, page_number, chunk_id, uses, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    id, fact.question, fact.answer, fact.documentId ?? null, fact.documentName ?? null,
    fact.pageNumber ?? null, fact.chunkId ?? null, Date.now()
  );
  return id;
}

export async function listLearnedFacts(): Promise<LearnedFact[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Row>('SELECT * FROM learned_facts ORDER BY uses DESC, created_at DESC');
  return rows.map(map);
}

/** Finds a previously corrected answer for a semantically similar question. */
export async function findSimilarLearned(question: string, threshold = 0.34): Promise<LearnedFact | null> {
  const facts = await listLearnedFacts();
  if (!facts.length) return null;
  const queryVector = localEmbed(question);
  let best: LearnedFact | null = null;
  let bestScore = threshold;
  for (const fact of facts) {
    const score = cosineSimilarity(queryVector, localEmbed(`${fact.question} ${fact.answer}`));
    if (score > bestScore) { bestScore = score; best = fact; }
  }
  return best;
}

export async function markLearnedUsed(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE learned_facts SET uses = uses + 1 WHERE id = ?', id);
}

export async function saveFeedback(messageId: string, rating: 1 | -1): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO answer_feedback(message_id, rating, created_at) VALUES (?, ?, ?)
     ON CONFLICT(message_id) DO UPDATE SET rating = excluded.rating, created_at = excluded.created_at`,
    messageId, rating, Date.now()
  );
}

export async function clearLearnedKnowledge(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM learned_facts');
    await db.runAsync('DELETE FROM answer_feedback');
  });
}
