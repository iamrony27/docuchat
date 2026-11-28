import { titleFromQuestion } from '@/core/rag/prompt';
import type { ChatMessageRecord, ChatRecord } from '@/core/types';
import { getDatabase } from './database';

interface ChatRow {
  id: string; title: string; created_at: number; updated_at: number;
  collection_id: string | null; last_message: string | null; message_count: number;
}

const CHAT_SELECT = `
  SELECT c.*,
    (SELECT m.content FROM messages m WHERE m.chat_id = c.id
     ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_message,
    (SELECT COUNT(*) FROM messages m WHERE m.chat_id = c.id) AS message_count
  FROM chats c`;

function mapChat(r: ChatRow): ChatRecord {
  return {
    id: r.id,
    title: r.title,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    collectionId: r.collection_id,
    lastMessage: r.last_message ?? undefined,
    messageCount: r.message_count ?? 0,
  };
}

export async function listChats(): Promise<ChatRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ChatRow>(`${CHAT_SELECT} ORDER BY c.updated_at DESC`);
  return rows.map(mapChat);
}

export async function getChat(id: string): Promise<ChatRecord | null> {
  const db = await getDatabase();
  const r = await db.getFirstAsync<ChatRow>(`${CHAT_SELECT} WHERE c.id = ?`, id);
  return r ? mapChat(r) : null;
}

/** One-time cleanup for chats created before automatic titles were added. */
export async function backfillChatTitles(): Promise<void> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string }>("SELECT id FROM chats WHERE title = 'New chat'");
  for (const row of rows) {
    const last = await db.getFirstAsync<{ content: string }>(
      'SELECT content FROM messages WHERE chat_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1',
      row.id
    );
    if (last?.content) {
      await db.runAsync('UPDATE chats SET title = ? WHERE id = ?', titleFromQuestion(last.content), row.id);
    }
  }
}

export async function createChat(title: string, collectionId?: string | null): Promise<string> {
  const db = await getDatabase();
  const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO chats(id, title, created_at, updated_at, collection_id) VALUES (?, ?, ?, ?, ?)',
    id,
    title,
    now,
    now,
    collectionId ?? null
  );
  return id;
}

export async function renameChat(id: string, title: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE chats SET title = ?, updated_at = ? WHERE id = ?', title, Date.now(), id);
}

export async function deleteChat(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM messages WHERE chat_id = ?', id);
  await db.runAsync('DELETE FROM chats WHERE id = ?', id);
}

export async function clearAllChats(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM messages');
    await db.runAsync('DELETE FROM chats');
  });
}

export async function listMessages(chatId: string): Promise<ChatMessageRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string; chat_id: string; role: string; content: string; citations: string;
    grounded: number; provider_id: string | null; created_at: number;
  }>('SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at ASC, rowid ASC', chatId);
  return rows.map((r) => ({
    id: r.id,
    chatId: r.chat_id,
    role: r.role as 'user' | 'assistant',
    content: r.content,
    citations: safeParseCitations(r.citations),
    grounded: Boolean(r.grounded),
    providerId: r.provider_id ?? undefined,
    createdAt: r.created_at,
  }));
}

export async function insertMessage(message: ChatMessageRecord): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO messages(id, chat_id, role, content, citations, grounded, provider_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    message.id,
    message.chatId,
    message.role,
    message.content,
    JSON.stringify(message.citations),
    message.grounded ? 1 : 0,
    message.providerId ?? null,
    message.createdAt
  );
  await db.runAsync('UPDATE chats SET updated_at = ? WHERE id = ?', Date.now(), message.chatId);
}

export async function searchChats(query: string): Promise<ChatRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ChatRow>(
    `${CHAT_SELECT} WHERE c.id IN (
       SELECT c2.id FROM chats c2 LEFT JOIN messages m2 ON m2.chat_id = c2.id
       WHERE c2.title LIKE ? OR m2.content LIKE ?
     ) ORDER BY c.updated_at DESC`,
    `%${query}%`,
    `%${query}%`
  );
  return rows.map(mapChat);
}

function safeParseCitations(raw: string) {
  try {
    return JSON.parse(raw || '[]');
  } catch {
    return [];
  }
}
