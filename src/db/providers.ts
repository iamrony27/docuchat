import type { AIProviderRecord, ProviderProtocol } from '@/core/types';
import { deleteProviderKey, loadProviderKey, saveProviderKey } from '@/core/security/credentials';
import { getDatabase } from './database';

interface ProviderRow {
  id: string;
  name: string;
  protocol: string;
  base_url: string;
  model_id: string;
  api_key: string;
  enabled: number;
  is_default: number;
  headers_json: string | null;
  params_json: string | null;
  created_at: number;
}

async function map(row: ProviderRow): Promise<AIProviderRecord> {
  // The DB only stores a marker; the real key lives in Android Keystore.
  const apiKey = row.api_key.startsWith('secure:')
    ? await loadProviderKey(row.id)
    : row.api_key;
  return {
    id: row.id,
    name: row.name,
    protocol: row.protocol as ProviderProtocol,
    baseUrl: row.base_url,
    modelId: row.model_id,
    apiKey,
    enabled: row.enabled,
    isDefault: row.is_default,
    headersJson: row.headers_json ?? undefined,
    paramsJson: row.params_json ?? undefined,
    createdAt: row.created_at,
  };
}

export async function listProviders(): Promise<AIProviderRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ProviderRow>('SELECT * FROM providers ORDER BY created_at ASC');
  return Promise.all(rows.map(map));
}

export async function getProvider(id: string): Promise<AIProviderRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ProviderRow>('SELECT * FROM providers WHERE id = ?', id);
  return row ? map(row) : null;
}

export async function getDefaultProvider(): Promise<AIProviderRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ProviderRow>(
    'SELECT * FROM providers WHERE is_default = 1 AND enabled = 1 LIMIT 1'
  );
  return row ? map(row) : null;
}

export async function saveProvider(provider: AIProviderRecord): Promise<void> {
  const db = await getDatabase();
  const hasRealKey = provider.apiKey && !provider.apiKey.startsWith('secure:');
  if (hasRealKey) await saveProviderKey(provider.id, provider.apiKey);
  const storedKey = hasRealKey ? `secure:${provider.id}` : provider.apiKey || '';
  await db.withTransactionAsync(async () => {
    if (provider.isDefault) {
      await db.runAsync('UPDATE providers SET is_default = 0');
    }
    await db.runAsync(
      `INSERT INTO providers(
        id, name, protocol, base_url, model_id, api_key, enabled, is_default,
        headers_json, params_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, protocol = excluded.protocol, base_url = excluded.base_url,
        model_id = excluded.model_id, api_key = excluded.api_key, enabled = excluded.enabled,
        is_default = excluded.is_default, headers_json = excluded.headers_json,
        params_json = excluded.params_json`,
      provider.id,
      provider.name,
      provider.protocol,
      provider.baseUrl,
      provider.modelId,
      storedKey,
      provider.enabled,
      provider.isDefault,
      provider.headersJson ?? null,
      provider.paramsJson ?? null,
      provider.createdAt
    );
  });
}

export async function deleteProvider(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM providers WHERE id = ?', id);
  await deleteProviderKey(id);
}

export async function setDefaultProvider(id: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE providers SET is_default = 0');
    await db.runAsync('UPDATE providers SET is_default = 1, enabled = 1 WHERE id = ?', id);
  });
}

export async function toggleProviderEnabled(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE providers SET enabled = 1 - enabled WHERE id = ?', id);
}
